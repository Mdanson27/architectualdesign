import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs/promises';
import path from 'node:path';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createCollisionRaycaster,buildCollisionTree} from '../src/phase2/phase18-collision.js';
function equal(a,b){assert.equal(a.length,b.length);for(let i=0;i<a.length;i++){assert.equal(a[i].object,b[i].object);assert.equal(a[i].faceIndex,b[i].faceIndex);assert(Math.abs(a[i].distance-b[i].distance)<1e-7);assert(a[i].point.distanceTo(b[i].point)<1e-7);assert(a[i].face.normal.distanceTo(b[i].face.normal)<1e-7);}}
const cast=(o,d,near=0,far=100)=>new THREE.Raycaster(new THREE.Vector3(...o),new THREE.Vector3(...d).normalize(),near,far);
function mesh(g,side=THREE.DoubleSide){const o=new THREE.Mesh(g,new THREE.MeshStandardMaterial({side}));o.updateMatrixWorld(true);return o;}
test('indexed/nonindexed exact intersection identity with transforms and all material sides',()=>{
 for(const indexed of [true,false])for(const side of [THREE.FrontSide,THREE.BackSide,THREE.DoubleSide]){
  const g=new THREE.SphereGeometry(1,24,16),o=mesh(indexed?g:g.toNonIndexed(),side);
  o.position.set(2,3,-4);o.rotation.set(.2,.7,.3);o.scale.set(1.2,.7,1.8);o.updateMatrixWorld(true);
  const c=createCollisionRaycaster({sourceMeshes:[o],buildCooldownMs:0});for(let i=0;i<40;i++){const r=cast([2+(i%8-4)*.19,3+(Math.floor(i/8)-2)*.21,2],[0,0,-1],i%2?.1:0,i%3?20:5.5);equal(c.query(r,[o]),r.intersectObjects([o],false));}assert(c.status().acceleratedMeshes>0);
 }
});
test('ground stair elevations, gaps and face normals stay exact',()=>{
 const g=new THREE.PlaneGeometry(4,4,20,20);g.rotateX(-Math.PI/2);const o=mesh(g),c=createCollisionRaycaster({sourceMeshes:[o],buildCooldownMs:0});for(const x of [-2.1,-1.3,0,1.1,2.1]){const r=cast([x,1,.37],[0,-1,0]);equal(c.query(r,[o]),r.intersectObjects([o],false));}assert(c.status().triangleTests>0);
});
test('dynamic door and unsupported multi-material meshes use native raycasts',()=>{
 const a=mesh(new THREE.BoxGeometry(1,1,1,8,8,8));const b=mesh(new THREE.BoxGeometry(1,1,1,8,8,8));b.material=[b.material];b.geometry.clearGroups();b.geometry.addGroup(0,b.geometry.index.count,0);
 const c=createCollisionRaycaster({sourceMeshes:[b]});a.position.x=1;a.updateMatrixWorld();const r=cast([1,0,3],[0,0,-1]);equal(c.query(r,[a,b]),r.intersectObjects([a,b],false));assert.equal(c.status().nativeMeshes,2);
});
test('source arrays stay unchanged, changed buffers invalidate tree, index budget fails open',()=>{
 const g=new THREE.SphereGeometry(1,20,12),o=mesh(g),r=cast([.1,0,3],[0,0,-1]),snapshot=g.attributes.position.array.slice();const c=createCollisionRaycaster({sourceMeshes:[o],buildCooldownMs:0});
 equal(c.query(r,[o]),r.intersectObjects([o],false));assert.deepEqual(g.attributes.position.array,snapshot);g.attributes.position.setX(0,.1);g.attributes.position.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();equal(c.query(r,[o]),r.intersectObjects([o],false));assert.equal(c.status().builds,2);c.clear();assert.equal(c.status().indexBytes,0);
 const tiny=createCollisionRaycaster({sourceMeshes:[o],maxIndexBytes:1});equal(tiny.query(r,[o]),r.intersectObjects([o],false));assert.equal(tiny.status().nativeMeshes,1);
});
test('triangle hierarchy does not copy render attributes',()=>{const g=new THREE.BoxGeometry(1,1,1,8,8,8),t=buildCollisionTree(g);assert.equal(t.p,g.attributes.position);assert.equal(t.idx,g.index);assert.equal(t.ids.length,g.index.count/3);assert(t.bytes>0);});
test('real IFC wall/slab/furniture ray parity',{skip:!process.env.SPATIAL_DIST},async()=>{
 globalThis.ProgressEvent??=class ProgressEvent extends Event{constructor(t,o){super(t);Object.assign(this,o);}};
 const base=path.resolve(process.env.SPATIAL_DIST),manifest=JSON.parse(await fs.readFile(path.join(base,'ifc/house/manifest.json'))),loader=new GLTFLoader(),meshes=[];
 for(const l of manifest.layers.filter(l=>['walls','slabs','furniture'].includes(l.category)&&l.glb)){const buf=await fs.readFile(path.join(base,l.glb.replace(/^\//,'')));const g=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});}
 const c=createCollisionRaycaster({sourceMeshes:meshes,buildCooldownMs:0});let rays=0;
 for(const o of meshes.filter(o=>{const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;return n>=128&&n<=8000;}).slice(0,80)){
  const b=new THREE.Box3().setFromObject(o),p=b.getCenter(new THREE.Vector3());for(const d of [[0,-1,0],[1,0,0],[0,0,1]]){const start=p.clone().addScaledVector(new THREE.Vector3(...d),-Math.max(3,b.getSize(new THREE.Vector3()).length()));const r=cast(start.toArray(),d);equal(c.query(r,[o]),r.intersectObjects([o],false));rays++;}
 }
 assert(c.status().acceleratedMeshes>0);console.log('COLLISION_SOURCE_PARITY',JSON.stringify({meshes:meshes.length,rays,...c.status()}));c.clear();
});
