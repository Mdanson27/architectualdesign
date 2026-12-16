import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {exactMaterialKey,createPhase10Renderer} from '../src/phase2/phase10-render-optimizer.js';
test('exact material equality ignores only non-rendering identity; rejects unsupported texture and shader state',()=>{
 const a=new THREE.MeshStandardMaterial({color:0x987654}),b=a.clone();b.name='other';
 assert.notEqual(exactMaterialKey(a),null);assert.equal(exactMaterialKey(a),exactMaterialKey(b));
 b.color.setHex(0x654321);assert.notEqual(exactMaterialKey(a),exactMaterialKey(b));
 b.color.copy(a.color);b.map=new THREE.Texture();assert.equal(exactMaterialKey(b),null);
 b.map=null;b.onBeforeCompile=()=>{};assert.equal(exactMaterialKey(b),null);
});
test('optional equivalent-material merge restores source and fails open on changed appearance',()=>{
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);
 const m=new THREE.MeshStandardMaterial({color:0x885522}),n=m.clone();
 const a=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),m),b=new THREE.Mesh(new THREE.BoxGeometry(.5,1,1),n);b.position.x=2;root.add(a,b);
 const frames=[],fake={render(s){const v=[];s.traverseVisible(o=>{if(o.isMesh)v.push(o);});frames.push(v);}},camera=new THREE.PerspectiveCamera();
 const original=createPhase10Renderer({scene,roots:[root]});assert.equal(original.status().batches,0);original.dispose();
 const sys=createPhase10Renderer({scene,roots:[root],equivalentMaterials:true});assert.equal(sys.status().equivalentMaterialBatches,1);sys.render(fake,camera);assert.equal(frames.at(-1).length,1);assert.equal(a.material,m);assert.equal(b.material,n);assert(a.visible&&b.visible);
 n.color.setHex(0x123456);sys.render(fake,camera);assert.equal(frames.at(-1).length,2);
 n.color.copy(m.color);sys.render(fake,camera);assert.equal(frames.at(-1).length,1);
 assert.throws(()=>sys.render({render(){throw Error('draw');}},camera),/draw/);assert(a.visible&&b.visible);sys.dispose();assert.equal(root.children.length,2);
});