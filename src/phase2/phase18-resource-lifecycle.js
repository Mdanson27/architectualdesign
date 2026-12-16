// Explicit ownership for privately loaded resources. Never adopt legacy IFC
// collision data or externally owned scene objects without a lifetime contract.
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const bytesOf=a=>{const b=(a?.array??a?.data?.array??a)?.buffer;return b&&Number.isFinite(b.byteLength)?b:null;};
function imageBytes(i){if(i?.data?.byteLength!=null)return i.data.byteLength;return i?.width>0&&i?.height>0?i.width*i.height*4:0;}
function textureBytes(t){
 if(t.isCompressedTexture)return (t.mipmaps??[]).reduce((n,m)=>n+(m.data?.byteLength??0),0);
 const imgs=Array.isArray(t.image)?t.image:[t.image];let total=0;
 for(const i of imgs){if(!i?.width||!i?.height)continue;let w=i.width,h=i.height;for(;;){total+=w*h*4;if(!t.generateMipmaps||w===1&&h===1)break;w=Math.max(1,w>>1);h=Math.max(1,h>>1);}}
 return total;
}
export function collectOwnedResources(roots,{ownedImages=false,renderTargets=[]}={}){
 const result=new Map(),targetTextures=new Set();
 const add=(resource,kind,bytes=0,dispose=null)=>{if(resource&&!result.has(resource))result.set(resource,{resource,kind,bytes,dispose});};
 const buffer=a=>{const b=bytesOf(a);if(b)add(b,'geometryBuffer',b.byteLength);};
 function texture(t){
  if(!t?.isTexture||targetTextures.has(t))return;
  add(t,'texture',textureBytes(t),()=>t.dispose());
  for(const img of Array.isArray(t.image)?t.image:[t.image]){
   if(!img)continue;const backing=bytesOf(img.data);if(backing)add(backing,'imageBuffer',backing.byteLength);
   else add(img,'imageBuffer',imageBytes(img),ownedImages&&typeof img.close==='function'?()=>img.close():null);
  }
 }
 for(const rt of renderTargets){if(!rt)continue;for(const t of rt.textures??[rt.texture])targetTextures.add(t);if(rt.depthTexture)targetTextures.add(rt.depthTexture);
  const attachments=rt.textures?.length??1;add(rt,'renderTarget',rt.width*rt.height*4*(attachments+(rt.depthBuffer?1:0)),()=>rt.dispose());}
 for(const root of roots){root?.traverse?.(o=>{
  const g=o.geometry;if(g){add(g,'geometry',0,()=>g.dispose());for(const a of [g.index,...Object.values(g.attributes??{}),...Object.values(g.morphAttributes??{}).flat()])buffer(a);}
  if(o.isInstancedMesh){add(o,'instance',0,()=>o.dispose());buffer(o.instanceMatrix);buffer(o.instanceColor);}
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){add(m,'material',0,()=>m.dispose());for(const v of Object.values(m))texture(v);for(const u of Object.values(m.uniforms??{})){texture(u?.value);if(Array.isArray(u?.value))u.value.forEach(texture);}}
 });}
 return [...result.values()];
}
export function createResourceLifecycle({maxCacheBytes=8*1024*1024,maxEstimatedBytes=96*1024*1024}={}){
 const resources=new Map(),owners=new Map(),operations=new Map(),cache=new Map(),disposed=new WeakSet();let serial=0;
 const stats={acquired:0,released:0,disposed:0,disposalErrors:0,cacheEvictions:0,cacheHits:0,peakEstimatedBytes:0,peakTemporaryBytes:0,pressureEvents:0};
 const sum=(items,fn)=>[...items].reduce((n,x)=>n+fn(x),0);
 function totals(){const kinds={};for(const e of resources.values()){const k=kinds[e.kind]??={count:0,bytes:0};k.count++;k.bytes+=e.bytes;}
  const bufferBytes=kinds.geometryBuffer?.bytes??0,imageBytes=kinds.imageBuffer?.bytes??0,textureEquivalentBytes=kinds.texture?.bytes??0,renderTargetEquivalentBytes=kinds.renderTarget?.bytes??0;
  const cacheBytes=sum(cache.values(),x=>x.bytes),temporaryBytes=sum(operations.values(),x=>x.bytes);
  const estimatedBytes=bufferBytes+imageBytes+textureEquivalentBytes+renderTargetEquivalentBytes+cacheBytes+temporaryBytes;
  return {kinds,bufferBytes,imageBytes,textureEquivalentBytes,renderTargetEquivalentBytes,cacheBytes,temporaryBytes,estimatedBytes};}
 function update(){const t=totals();stats.peakEstimatedBytes=Math.max(stats.peakEstimatedBytes,t.estimatedBytes);stats.peakTemporaryBytes=Math.max(stats.peakTemporaryBytes,t.temporaryBytes);}
 function retain(owner,entries,{external=false}={}){
  check(!owners.has(owner),'Duplicate resource owner');const unique=new Map(entries.map(e=>[e.resource,e]));
  for(const e of unique.values()){check(e.resource&&typeof e.resource==='object'&&Number.isFinite(e.bytes)&&e.bytes>=0,'Invalid resource entry');check(!disposed.has(e.resource),'Cannot retain disposed resource');const previous=resources.get(e.resource);check(!previous||previous.kind===e.kind,'Conflicting resource kind');}
  const owned=new Set();for(const e of unique.values()){
   let rec=resources.get(e.resource);if(!rec){rec={...e,refs:0,external:false};resources.set(e.resource,rec);}
   rec.refs++;rec.external||=external;owned.add(e.resource);
  }
  owners.set(owner,owned);stats.acquired++;update();return owner;
 }
 function release(owner){
  const set=owners.get(owner);if(!set)return false;owners.delete(owner);stats.released++;
  const final=[];for(const resource of set){const e=resources.get(resource);if(--e.refs===0){resources.delete(resource);if(!e.external&&e.dispose)final.push(e);}}
  // GPU handles before backing ImageBitmap.close; underlying buffers are
  // released by dropping references, not by claiming immediate garbage collection.
  final.sort((a,b)=>(a.kind==='imageBuffer'?1:0)-(b.kind==='imageBuffer'?1:0));
  for(const e of final){disposed.add(e.resource);try{e.dispose();stats.disposed++;}catch{stats.disposalErrors++;}}
  return true;
 }
 function evict(key){if(!cache.has(key))return false;const c=cache.get(key);cache.delete(key);stats.cacheEvictions++;try{c.dispose?.(c.value);}catch{stats.disposalErrors++;}return true;}
 function trimCache(limit=maxCacheBytes){while(cache.size&&sum(cache.values(),x=>x.bytes)>limit)evict(cache.keys().next().value);}
 function cachePut(key,value,bytes,dispose=null){check(Number.isSafeInteger(bytes)&&bytes>=0,'Invalid cache size');evict(key);if(bytes>maxCacheBytes){dispose?.(value);return false;}cache.set(key,{value,bytes,dispose});trimCache();update();return cache.has(key);}
 function cacheGet(key){const c=cache.get(key);if(!c)return null;cache.delete(key);cache.set(key,c);stats.cacheHits++;return c.value;}
 function beginOperation(id,{cancel=null}={}){const token=++serial;operations.set(token,{id,bytes:0,cancel});return {setBytes(n){check(Number.isFinite(n)&&n>=0,'Invalid temporary bytes');const o=operations.get(token);if(o){o.bytes=n;update();}},finish(){operations.delete(token);},token};}
 function recover(){stats.pressureEvents++;trimCache(0);for(const o of operations.values())try{o.cancel?.();}catch{}return status();}
 function status(){const t=totals();return {...t,owners:owners.size,resources:resources.size,sharedResources:[...resources.values()].filter(e=>e.refs>1).length,externalResources:[...resources.values()].filter(e=>e.external).length,pendingOperations:operations.size,cacheEntries:cache.size,overBudget:t.estimatedBytes>maxEstimatedBytes,maxEstimatedBytes,actualGpuBytes:null,...stats};}
 return {retain,release,cachePut,cacheGet,evict,trimCache,beginOperation,recover,status};
}

 // Adapter is exclusively for privately parsed GLTF assets. Legacy source
 // objects remain outside this ownership domain.
export function createLifecycleAssetAdapter({lifecycle,load,attachRoot,ownedImages=false}){
 function release(gltf){if(!gltf)return;for(const scene of new Set([gltf.scene,...(gltf.scenes??[])]))scene?.removeFromParent?.();lifecycle.release(gltf);}
 async function loadOwned(asset,signal){
  const controller=new AbortController(),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
  const op=lifecycle.beginOperation(asset.id,{cancel});let gltf=null;
  try{
   gltf=await load(asset,controller.signal,n=>op.setBytes(n));
   lifecycle.retain(gltf,collectOwnedResources([...new Set([gltf.scene,...(gltf.scenes??[])])],{ownedImages}));
   op.finish();lifecycle.trimCache(0);
   if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');
   if(lifecycle.status().overBudget)throw Error('Estimated resource budget exceeded; reduce the load plan before retrying');
   return gltf;
  }catch(e){release(gltf);throw e;}
  finally{op.finish();signal?.removeEventListener('abort',cancel);}
 }
 return {load:loadOwned,attach:gltf=>attachRoot.add(gltf.scene),release};
}
