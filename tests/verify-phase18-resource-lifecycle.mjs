import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createResourceLifecycle,collectOwnedResources,createLifecycleAssetAdapter} from '../src/phase2/phase18-resource-lifecycle.js';
import {createSpatialStreamer} from '../src/phase2/phase18-spatial-streamer.js';
const disposals=o=>{let n=0;o.addEventListener('dispose',()=>n++);return ()=>n;};
test('shared geometry, backing arrays, material and texture survive until last owner',()=>{
 const lifecycle=createResourceLifecycle(),g=new THREE.BoxGeometry(),t=new THREE.DataTexture(new Uint8Array(64),4,4),m=new THREE.MeshStandardMaterial({map:t});
 const a=new THREE.Mesh(g,m),b=new THREE.Mesh(g,m),gd=disposals(g),md=disposals(m),td=disposals(t);
 lifecycle.retain(a,collectOwnedResources([a]));lifecycle.retain(b,collectOwnedResources([b]));const before=lifecycle.status();assert(before.sharedResources>=4);assert(before.bufferBytes>0);
 lifecycle.release(a);assert.equal(gd(),0);assert.equal(md(),0);assert.equal(td(),0);assert.equal(lifecycle.status().estimatedBytes,before.estimatedBytes);
 lifecycle.release(b);assert.equal(gd(),1);assert.equal(md(),1);assert.equal(td(),1);assert.equal(lifecycle.status().estimatedBytes,0);assert.equal(lifecycle.status().resources,0);assert(!lifecycle.release(b));
});
test('external authoritative collision geometry remains protected',()=>{
 const l=createResourceLifecycle(),g=new THREE.BoxGeometry(),m=new THREE.MeshBasicMaterial(),a=new THREE.Mesh(g,m),gd=disposals(g);
 l.retain('original',collectOwnedResources([a]),{external:true});l.retain('borrower',collectOwnedResources([a]));l.release('original');l.release('borrower');assert.equal(gd(),0);assert.equal(l.status().resources,0);g.dispose();m.dispose();
});
test('render targets own attachments; shared image closes once after last texture',()=>{
 const l=createResourceLifecycle(),rt=new THREE.WebGLRenderTarget(16,16),rd=disposals(rt),td=disposals(rt.texture),m=new THREE.MeshBasicMaterial({map:rt.texture}),o=new THREE.Mesh(new THREE.BoxGeometry(),m);
 l.retain('target',collectOwnedResources([o],{renderTargets:[rt]}));assert(l.status().renderTargetEquivalentBytes>0);l.release('target');assert.equal(rd(),1);assert.equal(td(),0);
 let closes=0;const img={width:4,height:4,close(){closes++;}},t1=new THREE.Texture(img),t2=new THREE.Texture(img);
 const a=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({map:t1})),b=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({map:t2}));
 l.retain(a,collectOwnedResources([a],{ownedImages:true}));l.retain(b,collectOwnedResources([b],{ownedImages:true}));l.release(a);assert.equal(closes,0);l.release(b);assert.equal(closes,1);
});
test('LRU budget, pressure cancellation and operation cleanup',()=>{
 const l=createResourceLifecycle({maxCacheBytes:10}),evicted=[];l.cachePut('a',1,4,v=>evicted.push(v));l.cachePut('b',2,4,v=>evicted.push(v));assert.equal(l.cacheGet('a'),1);l.cachePut('c',3,4,v=>evicted.push(v));assert.deepEqual(evicted,[2]);
 let cancelled=0;const op=l.beginOperation('test',{cancel:()=>cancelled++});op.setBytes(120);assert.equal(l.status().temporaryBytes,120);l.recover();assert.equal(cancelled,1);assert.equal(l.status().cacheBytes,0);op.finish();assert.equal(l.status().pendingOperations,0);assert.equal(l.status().temporaryBytes,0);
});
test('adapter budget rejection releases resources and pending decode references',async()=>{
 const lifecycle=createResourceLifecycle({maxEstimatedBytes:1}),root=new THREE.Group(),g=new THREE.BoxGeometry(),gd=disposals(g);
 const adapter=createLifecycleAssetAdapter({lifecycle,attachRoot:root,load:async(a,s,track)=>{track(100);const scene=new THREE.Group();scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial()));return {scene};}});
 await assert.rejects(()=>adapter.load({id:'a'},new AbortController().signal),/budget exceeded/);assert.equal(gd(),1);assert.equal(root.children.length,0);assert.equal(lifecycle.status().resources,0);assert.equal(lifecycle.status().pendingOperations,0);
});
test('close drains late non-abortable decoder before resource ownership ends',async()=>{
 const manifest={schema:'autominds.spaces.spatial-packages.v1',assets:[{id:'a',packageId:'room-G-SITTING',path:'/ifc/house/a.glb',sha256:'0'.repeat(64),rawBytes:10}],packages:[{id:'room-G-SITTING',dependencies:[],assets:['a']}]};
 let resolve;const lifecycle=createResourceLifecycle(),root=new THREE.Group(),g=new THREE.BoxGeometry(),gd=disposals(g);
 const adapter=createLifecycleAssetAdapter({lifecycle,attachRoot:root,load:()=>new Promise(r=>resolve=r)});
 const streamer=createSpatialStreamer({manifest,load:adapter.load,attach:adapter.attach,release:adapter.release,policy:{maxNeighbors:0}});streamer.setRoom('G-SITTING');await Promise.resolve();assert(resolve);const drain=streamer.close();assert.equal(lifecycle.status().pendingOperations,1);
 const scene=new THREE.Group();scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial()));resolve({scene});await drain;
 assert.equal(gd(),1);assert.equal(root.children.length,0);assert.equal(lifecycle.status().pendingOperations,0);assert.equal(lifecycle.status().resources,0);
});
