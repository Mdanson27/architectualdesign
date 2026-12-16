// Opt-in local engineering diagnostics; no work, DOM, or timers unless enabled.
export function summarizeSamples(values){
 const a=values.filter(x=>Number.isFinite(x)&&x>=0).sort((x,y)=>x-y);
 if(!a.length)return {count:0,meanMs:null,medianMs:null,p95Ms:null,p99Ms:null,maxMs:null,over50ms:0,over100ms:0};
 const p=q=>a[Math.ceil(q*a.length)-1];
 return {count:a.length,meanMs:a.reduce((n,x)=>n+x,0)/a.length,medianMs:p(.5),p95Ms:p(.95),p99Ms:p(.99),maxMs:p(1),over50ms:a.filter(x=>x>50).length,over100ms:a.filter(x=>x>100).length};
}
function ring(limit){let a=[];return {add(v){if(a.length===limit)a.shift();a.push(v)},clear(){a=[]},values:()=>a.slice()};}
export function estimateSceneResources(scene,sourceRecords=[]){
 const buffers=new Set(),sourceBuffers=new Set(),geometries=new Set(),textures=new Set(),materials=new Set();
 const addArray=(a,set)=>{const buffer=a?.buffer;if(buffer&&Number.isFinite(buffer.byteLength))set.add(buffer);};
 function geometry(g,set){if(!g)return;for(const a of [g.index,...Object.values(g.attributes??{}),...Object.values(g.morphAttributes??{}).flat()])addArray(a?.array??a?.data?.array,set);}
 function texture(t){if(t?.isTexture)textures.add(t);}
 function object(o){if(o.geometry){geometries.add(o.geometry);geometry(o.geometry,buffers);}
  addArray(o.instanceMatrix?.array,buffers);addArray(o.instanceColor?.array,buffers);
  for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(!m||materials.has(m))continue;materials.add(m);
   for(const v of Object.values(m))texture(v);
   for(const u of Object.values(m.uniforms??{})){texture(u?.value);if(Array.isArray(u?.value))u.value.forEach(texture);}
  }
 }
 scene?.traverse?.(object);texture(scene?.background);texture(scene?.environment);
 for(const r of sourceRecords){geometry(r.mesh?.geometry,sourceBuffers);object(r.mesh??{});}
 const sum=s=>[...s].reduce((n,b)=>n+b.byteLength,0);
 let compressedBytes=0,rgba8EquivalentBytes=0,unknownTextures=0,compressedTextures=0;
 for(const t of textures){
  if(t.isCompressedTexture){const levels=t.mipmaps??[];let n=0;for(const m of levels)n+=m.data?.byteLength??0;
   if(n>0){compressedBytes+=n;compressedTextures++;}else unknownTextures++;continue;}
  const i=t.image??t.source?.data;if(Array.isArray(i)||!i?.width||!i?.height||t.isRenderTargetTexture||t.isData3DTexture||t.isDataArrayTexture){unknownTextures++;continue;}
  // RGBA8 equivalent, not a claim about actual internal format or GPU allocation.
  let w=i.width,h=i.height,n=0;do{n+=w*h*4;if(!t.generateMipmaps||w===1&&h===1)break;w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));}while(true);
  rgba8EquivalentBytes+=n;
 }
 return {geometryCount:geometries.size,materialCount:materials.size,textureCount:textures.size,sourceGeometryBufferBytes:sum(sourceBuffers),referencedGeometryBufferBytes:sum(buffers),compressedTexturePayloadBytes:compressedBytes,rgba8TextureEquivalentBytes:rgba8EquivalentBytes,compressedTextures,unknownTextures,estimatedGeometryAndTextureBytes:sum(buffers)+compressedBytes+rgba8EquivalentBytes,actualGpuBytes:null,limitations:'Referenced CPU backing buffers deduplicated; texture estimates exclude unknown formats, render targets, driver allocations and framebuffer memory. Not total process RAM or actual GPU residency.'};
}
export function createPhase18Diagnostics({enabled=false,now=()=>performance.now(),win=globalThis.window,doc=globalThis.document,logger=console}={}){
 if(!enabled)return null;
 const frames=ring(240),render=ring(240),collision=ring(240),events=ring(200),warnings=ring(50),longFrames=ring(120);
 let lastFrame=null,contextLosses=0,contextRestores=0,firstFrameAt=null,readyAt=null,provider=null,resourceProvider=null,resourceStats=null,resourceMeasuredAt=null,observer=null,timer=null,panel=null,canvas=null,closed=false;
 const pending=new Map();let started=0,finished=0,failed=0;
 function mark(name,details={}){const item={atMs:now(),name,details};events.add(item);logger.info?.('[Phase18 diagnostics]',name,JSON.stringify(details));}
 function warn(message){warnings.add({atMs:now(),message:String(message).slice(0,300)});}
 function startLayer(id){started++;pending.set(id,now());mark('layer-start',{id,pending:pending.size});}
 function finishLayer(id,ok){const t=pending.get(id);pending.delete(id);if(ok)finished++;else failed++;mark(ok?'layer-loaded':'layer-failed',{id,elapsedMs:t===undefined?null:now()-t});}
 function frame(t=now()){if(lastFrame!==null&&t>=lastFrame)frames.add(t-lastFrame);lastFrame=t;if(firstFrameAt===null){firstFrameAt=t;mark('first-rendered-frame');}}
 function suspend(){lastFrame=null;}
 function ready(){if(readyAt===null){readyAt=now();mark('scene-ready');}}
 function sample(kind,ms){if(!Number.isFinite(ms)||ms<0)return;(kind==='collision'?collision:render).add(ms);}
 function refreshResources(){if(!resourceProvider)return;try{resourceStats=resourceProvider();resourceMeasuredAt=now();}catch(e){warn('Resource scan: '+e.message);}}
 function snapshot(){const f=summarizeSamples(frames.values());let runtime=null;try{runtime=provider?.()??null;}catch(e){warn('Runtime snapshot: '+e.message);}
  const perf=win?.performance;
  return {enabled:true,atMs:now(),readyAtMs:readyAt,firstFrameAtMs:firstFrameAt,frames:f,fps:f.meanMs>0?1000/f.meanMs:null,renderCpuSubmission:summarizeSamples(render.values()),collisionCpu:summarizeSamples(collision.values()),shaderCompileMs:null,device:{memoryGiB:win?.navigator?.deviceMemory??null,logicalCpus:win?.navigator?.hardwareConcurrency??null,dpr:win?.devicePixelRatio??null,viewport:[win?.innerWidth??null,win?.innerHeight??null],networkType:win?.navigator?.connection?.effectiveType??null},jsHeapBytes:perf?.memory?.usedJSHeapSize??null,contextLosses,contextRestores,layerLoads:{started,finished,failed,pending:[...pending].map(([id,t])=>({id,elapsedMs:now()-t}))},resources:resourceStats,resourceMeasuredAtMs:resourceMeasuredAt,runtime,events:events.values(),warnings:warnings.values(),longAnimationFrames:longFrames.values(),longAnimationFrameSupported:!!observer};
 }
 function bindRuntime(fn,resources){provider=fn;resourceProvider=resources;}
 const onLost=()=>{contextLosses++;warn('WebGL context lost');mark('context-lost');suspend();};
 const onRestored=()=>{contextRestores++;mark('context-restored');suspend();};
 function bindCanvas(c){canvas=c;c.addEventListener('webglcontextlost',onLost);c.addEventListener('webglcontextrestored',onRestored);}
 function bindPanel(){
  if(!doc?.body)return;
  panel=doc.createElement('details');panel.open=true;panel.id='phase18Diagnostics';panel.style.cssText='position:fixed;right:8px;top:80px;z-index:29;background:#102428;color:#f1f5f4;border:1px solid #6c8b85;border-radius:6px;padding:8px;width:min(360px,calc(100vw - 16px));max-height:65vh;overflow:auto;font:11px/1.45 monospace';
  const title=doc.createElement('summary');title.textContent='Performance diagnostics (local)';
  const pre=doc.createElement('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0';
  const refresh=doc.createElement('button');refresh.type='button';refresh.textContent='Scan resources';refresh.addEventListener('click',()=>{refreshResources();update();});
  const close=doc.createElement('button');close.type='button';close.textContent='Close diagnostics';close.addEventListener('click',dispose);
  panel.append(title,refresh,close,pre);doc.body.append(panel);
  function update(){if(!panel?.open)return;const s=snapshot();pre.textContent=JSON.stringify({fps:s.fps,frames:s.frames,renderCpuSubmission:s.renderCpuSubmission,collisionCpu:s.collisionCpu,readyAtMs:s.readyAtMs,firstFrameAtMs:s.firstFrameAtMs,runtime:s.runtime,layerLoads:s.layerLoads,resources:s.resources,device:s.device,jsHeapBytes:s.jsHeapBytes,contextLosses:s.contextLosses,warnings:s.warnings.slice(-5),lastEvent:s.events.at(-1)},null,1);}
  timer=win.setInterval(update,1500);update();
 }
 function dispose(){if(closed)return;closed=true;if(timer!==null)win.clearInterval(timer);observer?.disconnect();canvas?.removeEventListener('webglcontextlost',onLost);canvas?.removeEventListener('webglcontextrestored',onRestored);panel?.remove();provider=null;resourceProvider=null;win?.removeEventListener('pagehide',dispose);if(win?.__AutoMindsDiagnostics===api)delete win.__AutoMindsDiagnostics;}
 const api={mark,warn,startLayer,finishLayer,frame,suspend,ready,sample,bindCanvas,bindRuntime,snapshot,refreshResources,dispose,get active(){return !closed;}};
 try{if(win?.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')){observer=new win.PerformanceObserver(list=>{for(const e of list.getEntries())longFrames.add({startMs:e.startTime,durationMs:e.duration});});observer.observe({type:'long-animation-frame',buffered:true});}}catch{observer=null;}
 if(win){win.__AutoMindsDiagnostics=api;win.addEventListener('pagehide',dispose,{once:true});}
 bindPanel();mark('diagnostics-enabled');return api;
}
