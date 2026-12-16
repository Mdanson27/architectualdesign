import {STAGE1_PLAN_SKETCHES,polygonBounds,insidePolygon} from './stage1-plan-crosswalk.js';
export const STREAM_POLICY=Object.freeze({maxResidentSourceBytes:60*1024*1024,maxConcurrent:1,maxNeighbors:2,neighborDistance:2.5});
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const hashPattern=/^[a-f0-9]{64}$/;
const safePath=p=>typeof p==='string'&&/^\/ifc\/house\/(?:phase18-spatial\/)?[A-Za-z0-9_.-]+\.glb(?:\.[a-f0-9]{16})?(?:\.meshopt)?(?:\.gz)?$/.test(p);
export function validateSpatialManifest(m){
 check(m?.schema==='autominds.spaces.spatial-packages.v1'&&Array.isArray(m.packages)&&Array.isArray(m.assets),'Invalid spatial manifest');
 const packages=new Map(),assets=new Map(),membership=new Set();
 for(const a of m.assets){check(typeof a.id==='string'&&!assets.has(a.id)&&safePath(a.path)&&hashPattern.test(a.sha256)&&Number.isSafeInteger(a.rawBytes)&&a.rawBytes>0&&a.rawBytes<=20*1024*1024,'Invalid spatial asset');assets.set(a.id,a);}
 for(const p of m.packages){check(typeof p.id==='string'&&!packages.has(p.id)&&Array.isArray(p.dependencies)&&Array.isArray(p.assets),'Invalid package');packages.set(p.id,p);
  for(const id of p.assets){check(assets.get(id)?.packageId===p.id&&!membership.has(id),'Invalid asset ownership');membership.add(id);}}
 check(membership.size===assets.size,'Unowned asset');
 function visit(id,stack=new Set(),done=new Set()){check(packages.has(id)&&!stack.has(id),'Invalid dependency graph');if(done.has(id))return;stack.add(id);for(const dep of packages.get(id).dependencies)visit(dep,stack,done);stack.delete(id);done.add(id);}
 for(const id of packages.keys())visit(id);
 return {packages,assets};
}
export function locateRoom(x,z,floor){return Object.entries(STAGE1_PLAN_SKETCHES).find(([,s])=>s.floor===floor&&insidePolygon([x,z],s.vertices))?.[0]??null;}
function gap(a,b){return Math.hypot(Math.max(0,a.minX-b.maxX,b.minX-a.maxX),Math.max(0,a.minZ-b.maxZ,b.minZ-a.maxZ));}
export function nearbyRooms(id,{maxNeighbors=2,neighborDistance=2.5}={}){
 const room=STAGE1_PLAN_SKETCHES[id];if(!room)return [];
 const b=polygonBounds(room.vertices);
 return Object.entries(STAGE1_PLAN_SKETCHES).filter(([k,s])=>k!==id&&s.floor===room.floor).map(([k,s])=>({id:k,distance:gap(b,polygonBounds(s.vertices))})).filter(x=>x.distance<=neighborDistance).sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id)).slice(0,maxNeighbors).map(x=>x.id);
}
export function planSpatialLoad(index,roomId,policy=STREAM_POLICY){
 const {packages,assets}=index,required=new Set(),optional=new Set(),order=[];
 function add(id,set){const p=packages.get(id);check(p,'Unknown package '+id);for(const d of p.dependencies)add(d,set);for(const a of p.assets)if(!set.has(a)){set.add(a);order.push(a);}}
 add('room-'+roomId,required);
 const requiredBytes=[...required].reduce((n,id)=>n+assets.get(id).rawBytes,0);
 const budget=policy.maxResidentSourceBytes;check(Number.isSafeInteger(budget)&&budget>0,'Invalid streaming budget');
 let plannedBytes=requiredBytes;const blocked=requiredBytes>budget;
 if(!blocked)for(const room of nearbyRooms(roomId,policy)){
  const local=new Set();const start=order.length;add('room-'+room,local);order.splice(start);
  const added=[...local].filter(id=>!required.has(id)&&!optional.has(id)),bytes=added.reduce((n,id)=>n+assets.get(id).rawBytes,0);
  if(plannedBytes+bytes<=budget){for(const id of added){optional.add(id);order.push(id);}plannedBytes+=bytes;}
 }
 return {roomId,required:[...required],optional:[...optional],order:blocked?[]:order,requiredBytes,plannedBytes,blocked,budget,neighborPolicy:'provisional same-floor geometric proximity; not verified doorway connectivity'};
}
// Resident byte accounting is source GLB size only, NOT CPU/GPU allocations.
// In-flight slots count until completion including a late non-abortable decode.
export function createSpatialStreamer({manifest,load,attach=()=>{},release=()=>{},policy={},onChange=()=>{}}){
 const index=validateSpatialManifest(manifest),config={...STREAM_POLICY,...policy};
 const resident=new Map(),inflight=new Map(),failed=new Map();
 let plan=null,wanted=new Set(),closed=false,generation=0,paused=false;
 const drainWaiters=new Set();
 function notifyDrain(){if(!inflight.size){for(const resolve of drainWaiters)resolve();drainWaiters.clear();}}
 function drain(){return inflight.size?new Promise(resolve=>drainWaiters.add(resolve)):Promise.resolve();}
 const stats={loads:0,cancellations:0,evictions:0,peakInFlight:0,peakReservedSourceBytes:0};
 const width=Math.max(1,Math.min(2,Math.floor(config.maxConcurrent)||1));
 const sum=map=>[...map.keys()].reduce((n,id)=>n+index.assets.get(id).rawBytes,0);
 function status(){const loaded=plan?.required.filter(id=>resident.has(id)).length??0;return {roomId:plan?.roomId??null,blocked:plan?.blocked??false,requiredBytes:plan?.requiredBytes??0,plannedBytes:plan?.plannedBytes??0,budget:config.maxResidentSourceBytes,requiredCount:plan?.required.length??0,requiredLoaded:loaded,ready:!!plan&&!plan.blocked&&loaded===plan.required.length,resident:[...resident.keys()],inflight:[...inflight.keys()],failed:[...failed.entries()].map(([id,error])=>({id,error})),residentSourceBytes:sum(resident),reservedSourceBytes:sum(resident)+sum(inflight),paused,closed,...stats};}
 function emit(){try{onChange(status());}catch{}}
 function drop(id){const value=resident.get(id);resident.delete(id);release(value,index.assets.get(id));stats.evictions++;}
 function pump(){
  if(closed||paused||!plan||plan.blocked)return;
  for(const id of plan.order){
   if(inflight.size>=width)break;
   if(resident.has(id)||inflight.has(id)||failed.has(id))continue;
   const asset=index.assets.get(id);if(sum(resident)+sum(inflight)+asset.rawBytes>config.maxResidentSourceBytes)continue;
   const controller=new AbortController(),job={controller,generation};inflight.set(id,job);stats.peakInFlight=Math.max(stats.peakInFlight,inflight.size);stats.peakReservedSourceBytes=Math.max(stats.peakReservedSourceBytes,sum(resident)+sum(inflight));
   Promise.resolve().then(()=>load(asset,controller.signal)).then(value=>{
    if(closed||controller.signal.aborted||!wanted.has(id)){release(value,asset);return;}
    try{attach(value,asset);resident.set(id,value);stats.loads++;}catch(e){release(value,asset);throw e;}
   }).catch(e=>{if(!controller.signal.aborted&&wanted.has(id)&&!closed)failed.set(id,String(e?.message??e));}).finally(()=>{inflight.delete(id);emit();pump();notifyDrain();});
  }
  emit();
 }
 function setRoom(roomId){
  check(!closed,'Streamer closed');const next=planSpatialLoad(index,roomId,config);generation++;plan=next;wanted=new Set(next.order);failed.clear();
  for(const [id,job] of inflight)if(!wanted.has(id)&&!job.controller.signal.aborted){job.controller.abort();stats.cancellations++;}
  for(const id of [...resident.keys()])if(!wanted.has(id))drop(id);
  emit();pump();return next;
 }
 function setPaused(value){paused=!!value;if(paused){for(const job of inflight.values())if(!job.controller.signal.aborted){job.controller.abort();stats.cancellations++;}}else pump();emit();}
 function retry(){failed.clear();pump();}
 function close(){if(closed)return drain();closed=true;wanted.clear();for(const job of inflight.values())if(!job.controller.signal.aborted){job.controller.abort();stats.cancellations++;}for(const id of [...resident.keys()])drop(id);emit();return drain();}
 return {setRoom,setPaused,retry,close,drain,status};
}
