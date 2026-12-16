import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createSpatialStreamer,validateSpatialManifest,planSpatialLoad,nearbyRooms,locateRoom} from '../src/phase2/phase18-spatial-streamer.js';
import {createSpatialAssetLoader,fetchSpatialManifest} from '../src/phase2/phase18-spatial-loader.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const fixture=()=>({schema:'autominds.spaces.spatial-packages.v1',assets:['s','a','b'].map((id,i)=>({id,packageId:['shared','room-G-SITTING','room-F-MASTER'][i],path:'/ifc/house/'+id+'.glb',sha256:'0'.repeat(64),rawBytes:10})),packages:[{id:'shared',dependencies:[],assets:['s']},{id:'room-G-SITTING',dependencies:['shared'],assets:['a']},{id:'room-F-MASTER',dependencies:['shared'],assets:['b']}]});
const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,5));}throw Error('Timed out');};
const policy={maxResidentSourceBytes:20,maxConcurrent:1,maxNeighbors:0};
test('room planning pins dependency, enforces budget, rejects cycles',()=>{
 const index=validateSpatialManifest(fixture());assert.deepEqual(planSpatialLoad(index,'G-SITTING',policy).order,['s','a']);
 assert(planSpatialLoad(index,'G-SITTING',{...policy,maxResidentSourceBytes:19}).blocked);
 const bad=fixture();bad.packages[0].dependencies=['room-G-SITTING'];assert.throws(()=>validateSpatialManifest(bad));
});
test('provisional neighbors stay on floor; locate room in world coordinates',()=>{
 assert.equal(locateRoom(115,-7,'ground'),'G-SITTING');assert.equal(locateRoom(115,-7,'first'),'F-MASTER');
 assert(nearbyRooms('G-SITTING').every(id=>id.startsWith('G-')));assert.equal(locateRoom(0,0,'ground'),null);
});
test('room transition reuses shared dependency, drops old room, respects budget',async()=>{
 const calls=[],disposed=[];const s=createSpatialStreamer({manifest:fixture(),policy,load:async a=>{calls.push(a.id);return a.id;},release:v=>disposed.push(v)});
 s.setRoom('G-SITTING');await wait(()=>s.status().ready);s.setRoom('F-MASTER');await wait(()=>s.status().ready);
 assert.deepEqual(calls,['s','a','b']);assert.deepEqual(disposed,['a']);assert.equal(s.status().peakReservedSourceBytes,20);s.close();assert.equal(s.status().residentSourceBytes,0);
});
test('aborted stale decode is released before new work; no late attachment',async()=>{
 let resolve,signal;const attached=[],released=[];
 const s=createSpatialStreamer({manifest:fixture(),policy,load:(a,sig)=>a.id==='a'?new Promise(r=>{resolve=r;signal=sig;}):Promise.resolve(a.id),attach:v=>attached.push(v),release:v=>released.push(v)});
 s.setRoom('G-SITTING');await wait(()=>!!resolve);s.setRoom('F-MASTER');assert(signal.aborted);resolve('a');await wait(()=>s.status().ready);assert.deepEqual(attached,['s','b']);assert(released.includes('a'));assert.equal(s.status().peakInFlight,1);s.close();
});
test('failure is explicit, retry restores readiness',async()=>{
 let fail=true;const s=createSpatialStreamer({manifest:fixture(),policy,load:async a=>{if(a.id==='a'&&fail)throw Error('broken');return a.id;}});
 s.setRoom('G-SITTING');await wait(()=>s.status().failed.length===1);assert(!s.status().ready);fail=false;s.retry();await wait(()=>s.status().ready);s.close();
});
test('real generated manifest and all room budgets; real GLTFLoader parses representative compressed fragment',{skip:!process.env.SPATIAL_DIST},async()=>{
 const root=path.resolve(process.env.SPATIAL_DIST),fetcher=async p=>{try{return new Response(await fs.readFile(path.join(root,p.replace(/^\//,''))));}catch{return new Response(null,{status:404});}};
 const manifest=await fetchSpatialManifest({assetURL:p=>p,fetcher}),index=validateSpatialManifest(manifest);
 const plans=manifest.packages.filter(p=>p.roomId).map(p=>planSpatialLoad(index,p.roomId,{...policy,maxResidentSourceBytes:60*1024*1024,maxNeighbors:2}));
 assert(plans.every(p=>!p.blocked&&p.requiredBytes>40*1000*1000));
 assert(plans.every(p=>p.plannedBytes<=p.budget));
 globalThis.ProgressEvent??=class ProgressEvent extends Event{constructor(type,options){super(type);Object.assign(this,options);}};
 const loader=createSpatialAssetLoader({loader:new GLTFLoader(),assetURL:p=>p,fetcher});
 const samples=[manifest.assets.find(a=>a.meshopt),manifest.assets.find(a=>!a.reusedOriginal&&a.sourceLayerMeta.category==='furniture')];assert(samples.every(Boolean));
 for(const a of samples){const gltf=await loader.load(a,new AbortController().signal);const meshes=[];gltf.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});assert(meshes.length>=a.nodes.length);for(const o of meshes){o.geometry.dispose();o.material.dispose();}}
 assert.equal(loader.status().verifiedBytes,samples.reduce((n,a)=>n+a.rawBytes,0));
 assert.equal(loader.status().gzip,1);
 const a=samples[1],bad=createSpatialAssetLoader({loader:new GLTFLoader(),assetURL:p=>p,fetcher:async()=>new Response(new Uint8Array(10))});await assert.rejects(()=>bad.load(a,new AbortController().signal));
 console.log('SPATIAL_PLAN_BUDGETS',JSON.stringify(plans.map(p=>({room:p.roomId,requiredBytes:p.requiredBytes,plannedBytes:p.plannedBytes,requiredCount:p.required.length}))));
});
