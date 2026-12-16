import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createVisibilityPass,roomVisibilityContext,occludesProjectedBounds} from '../src/phase2/phase18-visibility.js';
const camera=()=>{const c=new THREE.PerspectiveCamera(60,1,.1,100);c.position.set(0,0,0);c.lookAt(0,0,-1);c.updateMatrixWorld(true);return c;};
function wall(vertices=[-8,-8,-5,8,-8,-5,0,8,-5]){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return new THREE.Mesh(g,new THREE.MeshStandardMaterial({side:THREE.DoubleSide}));
}
function furniture(x=0,z=-8){const o=new THREE.Mesh(new THREE.BoxGeometry(.5,.5,.5),new THREE.MeshStandardMaterial());o.position.set(x,0,z);return o;}
function run(w,objects,opts={}){
 const scene=new THREE.Scene();scene.add(w,...objects);const c=camera(),pass=createVisibilityPass({occluders:[w],candidates:objects,maxWorkMs:Infinity});let observed;
 pass.run({scene,camera:c,renderer:{shadowMap:{enabled:false}},render:()=>{observed=objects.map(o=>o.visible);},...opts});return {observed,status:pass.status(),scene,pass,c};
}
test('exact opaque triangle hides fully covered furniture only during render',()=>{
 const w=wall(),a=furniture(),b=furniture(0,-3),c=furniture(20,-8);
 const r=run(w,[a,b,c]);assert.deepEqual(r.observed,[false,true,false]);assert(a.visible&&b.visible&&c.visible&&w.visible);assert.equal(r.status.occluded,1);assert.equal(r.status.frustumHidden,1);assert.equal(r.status.trianglesOmitted,24);
});
test('opening, partial coverage, transparent and clipped surfaces fail open',()=>{
 const w=wall([-8,-8,-5,-2,-8,-5,-2,8,-5]),a=furniture();assert.equal(run(w,[a]).observed[0],true);
 for(const change of [m=>m.transparent=true,m=>m.alphaTest=.5,m=>m.onBeforeCompile=()=>{},m=>m.clippingPlanes=[new THREE.Plane()],m=>m.depthWrite=false]){const w=wall();change(w.material);assert.equal(run(w,[furniture()]).observed[0],true);}
});
test('hidden walls, wrong camera layer, back faces, near-plane intersections fail open',()=>{
 const a=furniture(),w=wall();w.visible=false;assert.equal(run(w,[a]).observed[0],true);w.visible=true;w.layers.set(2);assert.equal(run(w,[a]).observed[0],true);
 const reverse=wall([0,8,-5,8,-8,-5,-8,-8,-5]);reverse.material.side=THREE.FrontSide;assert.equal(run(reverse,[a]).observed[0],true);
 const near=wall([-8,-8,-5,8,-8,-5,0,8,-.01]);assert.equal(run(near,[a]).observed[0],true);
});
test('restore visibility even on render exception and retain initially hidden objects',()=>{
 const w=wall(),a=furniture(),b=furniture();b.visible=false;const {scene,pass,c}=run(w,[a,b]);
 assert.throws(()=>pass.run({scene,camera:c,renderer:{},render(){assert(!a.visible);throw Error('render');}}),/render/);
 assert(a.visible&&!b.visible&&w.visible);
});
test('shadow and global clipping passes bypass occlusion',()=>{
 assert.equal(run(wall(),[furniture()],{renderer:{shadowMap:{enabled:true}}}).observed[0],true);
 assert.equal(run(wall(),[furniture()],{renderer:{clippingPlanes:[new THREE.Plane()]}}).observed[0],true);
});
test('open plan graph retains sitting, dining, kitchen, stair links and unknown spaces',()=>{
 const c=roomVisibilityContext({x:115,z:-7,floor:'ground'});assert.equal(c.room,'G-SITTING');assert.deepEqual(new Set(c.knownOpenRooms),new Set(['G-SITTING','G-DINING','G-KITCHEN','G-STAIR']));assert.equal(c.graphComplete,false);assert.equal(c.unknownConnectivity,'retain-visible');
 const p=roomVisibilityContext({x:115,z:-7,floor:'first',portals:[{from:'F-MASTER',to:'F-FAMILY',open:true}]});assert(p.knownOpenRooms.includes('F-FAMILY'));assert(!p.knownOpenRooms.includes('G-SITTING'));assert.equal(roomVisibilityContext({x:0,z:0,floor:'ground'}).room,null);
});
test('depth overlap and edge contact never count as fully occluded',()=>{
 const t={a:{x:-1,y:-1},b:{x:1,y:-1},c:{x:0,y:1},area:4,farDepth:5};
 assert(occludesProjectedBounds(t,{minX:-.1,maxX:.1,minY:-.1,maxY:.1,nearDepth:6}));
 assert(!occludesProjectedBounds(t,{minX:-.1,maxX:.1,minY:-.1,maxY:.1,nearDepth:5.01}));
 assert(!occludesProjectedBounds(t,{minX:0,maxX:.5,minY:0,maxY:0,nearDepth:6}));
});

test('bounded work fails open when budget is exhausted',()=>{const scene=new THREE.Scene(),w=wall(),a=furniture();scene.add(w,a);let clock=0;const pass=createVisibilityPass({occluders:[w],candidates:[a],maxWorkMs:1,now:()=>++clock});pass.run({scene,camera:camera(),renderer:{},render:()=>assert(a.visible)});assert(pass.status().budgetReached);assert(a.visible);});
