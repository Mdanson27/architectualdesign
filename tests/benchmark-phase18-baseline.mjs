// Phase 18.1: measured browser baseline; read-only, no application changes.
// Node 22+; run with BASELINE_DIST, BASELINE_COMMIT, CHROME_BIN and optional BASELINE_OUT.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const root=path.resolve(process.env.BASELINE_DIST||'dist');
const commit=process.env.BASELINE_COMMIT;
if(!commit||!/^[a-f0-9]{40}$/.test(commit))throw Error('Set BASELINE_COMMIT to the exact built source SHA');
if(!fs.existsSync(path.join(root,'actual-house.html')))throw Error('Build the production assets first');
const chromeBin=process.env.CHROME_BIN||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
const output=path.resolve(process.env.BASELINE_OUT||'phase18-baseline.json');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'spaces-p18-'));
const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.ktx2':'image/ktx2','.wasm':'application/wasm','.gz':'application/gzip','.glb':'model/gltf-binary','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const server=http.createServer((req,res)=>{
 try{const uri=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/architectualdesign\//,'/');
 const f=path.resolve(root,'.'+uri);
 if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size,'Cache-Control':'public, max-age=3600'});fs.createReadStream(f).pipe(res);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/architectualdesign/actual-house.html?preview&qa';
const report={schema:1,commit,startedAt:new Date().toISOString(),url,environment:{platform:process.platform,node:process.version,osTotalRamBytes:os.totalmem(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,mode:'headless Chrome, default GPU selection; localhost QA build',viewport:[1280,800],sampleMs:1500,cache:'fresh browser profile; local HTTP; external fonts may be unavailable'},status:'running',passes:[],errors:[],limitations:['rAF intervals measure browser scheduling, not GPU execution time','renderer counts are last rendered frame, not total memory','QA mode preserves drawing buffer; not identical to public viewer','CPU geometry bytes, texture/GPU bytes, collision time and shader compile time unavailable from this baseline hook','Local transfer is not a measurement of public network speed']};
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
let chrome,ws;let id=0;const pending=new Map();
function cdp(method,params={},ms=90000){
 return new Promise((resolve,reject)=>{const key=++id;const timer=setTimeout(()=>{pending.delete(key);reject(Error('CDP timeout '+method))},ms);pending.set(key,{resolve,reject,timer});ws.send(JSON.stringify({id:key,method,params}));});
}
async function evaluate(expression,ms=90000){const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},ms);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
const snapshot=`(()=>{const q=window.__AutoMindsQA;const p=q.stage9PerformanceStatus();return {performance:p,residency:q.phase11Status(),jsHeapBytes:performance.memory?.usedJSHeapSize??null,visibleTriangles:p.triangles,drawCalls:p.drawCalls,contextLost:!p.webglResponsive}})()`;
const frames=`new Promise(resolve=>{const a=[];let start=performance.now(),last;function tick(t){if(last!==undefined)a.push(t-last);last=t;if(performance.now()-start>=1500){const sorted=a.slice().sort((x,y)=>x-y),p=q=>sorted.length?sorted[Math.ceil(q*sorted.length)-1]:null,sum=a.reduce((x,y)=>x+y,0);resolve({samples:a.length,elapsedMs:performance.now()-start,fps:sum?1000*a.length/sum:null,medianMs:p(.5),p95Ms:p(.95),p99Ms:p(.99),maxMs:p(1),stallsOver50ms:a.filter(x=>x>50).length,stallsOver100ms:a.filter(x=>x>100).length});}else requestAnimationFrame(tick);}requestAnimationFrame(tick);})`;
try{
 save();
 chrome=spawn(chromeBin,['--headless=new','--no-first-run','--disable-extensions','--disable-background-timer-throttling','--window-size=1280,800','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 chrome.on('error',e=>report.errors.push(String(e)));
 let port;for(let n=0;n<100;n++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break;}catch{}await sleep(200);}
 if(!port)throw Error('Chrome debugging port not ready');
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await once(ws,'open');
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');await cdp('Performance.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`performance.setResourceTimingBufferSize(3000);window.__p18={readyAt:null,contextLosses:0,longFrames:[]};document.addEventListener('webglcontextlost',()=>window.__p18.contextLosses++,true);let o=new MutationObserver(()=>{if(document.querySelector('#loading.hidden')&&window.__p18.readyAt===null)window.__p18.readyAt=performance.now()});o.observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']});try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(window.__p18.longFrames.length<10000)window.__p18.longFrames.push({start:e.startTime,duration:e.duration});}).observe({type:'long-animation-frame',buffered:true});window.__p18.longFrameSupported=true}catch{window.__p18.longFrameSupported=false}`});
 await cdp('Network.setCacheDisabled',{cacheDisabled:false});
 await cdp('Page.navigate',{url});
 let ready;for(let i=0;i<240;i++){ready=await evaluate('window.__AutoMindsQA?.sceneStatus()?.loaded===true');if(ready)break;await sleep(500);}
 if(!ready)throw Error('Scene readiness not observed');
 const summary=await evaluate('(()=>{const s=window.__AutoMindsQA.summary();return {loaded:s.loaded,expected:s.expected,meshes:s.meshes,activeDoors:s.activeDoorCount,stage1Audit:s.stage1Audit,balconies:s.balconies}})()');
 report.architecture=summary;
 report.initial=await evaluate(`(()=>{const n=performance.getEntriesByType('navigation')[0],r=performance.getEntriesByType('resource'),same=r.filter(x=>new URL(x.name).origin===location.origin);const gl=document.querySelector('#viewport canvas')?.getContext('webgl2');const dbg=gl?.getExtension('WEBGL_debug_renderer_info');return {readyAtMs:window.__p18.readyAt,domContentLoadedMs:n?.domContentLoadedEventEnd,transferBytesSameOrigin:(n?.transferSize??0)+same.reduce((a,e)=>a+e.transferSize,0),encodedBodyBytesSameOrigin:(n?.encodedBodySize??0)+same.reduce((a,e)=>a+e.encodedBodySize,0),resourceCount:r.length,resources:same.map(e=>({name:new URL(e.name).pathname,transferBytes:e.transferSize,encodedBytes:e.encodedBodySize,decodedBytes:e.decodedBodySize,durationMs:e.duration})),gpu:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,deviceMemoryGiB:navigator.deviceMemory??null,userAgent:navigator.userAgent,contextLosses:window.__p18.contextLosses}})()`);
 save();console.log('INITIAL_READY',JSON.stringify({...report.initial,resources:undefined,architecture:summary}));
 const scenarios=[['exterior-day','all',false],['ground-day','ground',false],['first-day','first',false],['exterior-night','all',true],['ground-night','ground',true],['first-night','first',true],['return-exterior-day','all',false]];
 for(const [name,floor,night] of scenarios){
  await evaluate(`(()=>{document.querySelector('[data-floor="${floor}"]').click();if((document.querySelector('#lightBtn').getAttribute('aria-pressed')==='true')!==${night})document.querySelector('#lightBtn').click();return true})()`);
  await sleep(500);const before=await evaluate(snapshot);const timing=await evaluate(frames);const after=await evaluate(snapshot);
  const row={name,before,after,timing,cdpHeap:(await cdp('Runtime.getHeapUsage')).usedSize};
  report.passes.push(row);save();console.log('SAMPLE',JSON.stringify({name,timing,drawCalls:after.drawCalls,triangles:after.visibleTriangles,heapBytes:row.cdpHeap,contextLost:after.contextLost}));
 }
 report.final=await evaluate('({contextLosses:window.__p18.contextLosses,longFrameSupported:window.__p18.longFrameSupported,longFrames:window.__p18.longFrames})');
 report.status='measured-partial'; // room-level, warm-cache and endurance gates remain separate
}catch(e){report.status='failed-or-partial';report.errors.push(String(e.stack||e));process.exitCode=1;}
finally{report.finishedAt=new Date().toISOString();save();console.log('REPORT',output,report.status,JSON.stringify(report.errors));ws?.close();if(chrome&&!chrome.killed){chrome.kill();await Promise.race([once(chrome,'exit').catch(()=>{}),sleep(2000)]);}server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:250});}catch{}}
