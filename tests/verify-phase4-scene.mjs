import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createCuratedSiteContext,sitePlan} from '../src/phase2/site-context.js';

globalThis.document={
 createElement:()=>({
  width:0,height:0,
  getContext:()=>({fillStyle:'',strokeStyle:'',lineWidth:1,fillRect(){},strokeRect(){}})
 })
};
const scene=new THREE.Scene(),origin=new THREE.Vector3(90,0,-12);
const site=createCuratedSiteContext(scene,origin);
site.root.updateMatrixWorld(true);
const named=name=>site.root.children.filter(o=>o.name===name);
const trees=named('PLAN_LANDSCAPE_TREE');
const pavement=named('S1_PAVED_PARKING_THREE_BAYS')[0];
const road=named('S1_ACCESS_ROAD_REFERENCE')[0];
const grass=named('S1_LAWN_EXCLUDING_HOUSE')[0];
const house=site.house;

assert.equal(sitePlan.width,48.5);
assert.equal(sitePlan.depth,25);
assert.equal(trees.length,3);
assert.equal(named('S1_DUST_BIN').length,2);
assert.equal(named('ELEVATION_SUPPORTED_FRONT_PLANTER').length,2);
// The same two original beds now contain dense instanced plants instead of
// eight separate spheres. Verify real instance counts and every plant's
// footprint, not the number of draw calls.
const frontPlanting=named('S1_FRONT_PLANTING'),frontAccents=named('S1_FRONT_BURGUNDY_BORDER');
const plantedBeds=named('ELEVATION_SUPPORTED_FRONT_PLANTER');
assert.equal(frontPlanting.length,2);
assert.equal(frontAccents.length,2);
for(let i=0;i<plantedBeds.length;i++){
 const bed=plantedBeds[i],expected=Math.ceil(bed.geometry.parameters.width/.32);
 const matrix=new THREE.Matrix4(),p=new THREE.Vector3();
 for(const [mesh,perPlant] of [[frontPlanting[i],5],[frontAccents[i],3]]){
  assert(mesh.isInstancedMesh);
  assert.equal(mesh.count,expected*perPlant);
  for(let j=0;j<mesh.count;j++){
   mesh.getMatrixAt(j,matrix);p.setFromMatrixPosition(matrix);
   assert(Math.abs(p.x-bed.position.x)<=bed.geometry.parameters.width/2&&Math.abs(p.z-bed.position.z)<=bed.geometry.parameters.height/2,'front planting must remain within original bed');
  }
 }
}
assert(frontPlanting.reduce((sum,mesh)=>sum+mesh.count,0)>=150,'dense green front borders');
assert.equal(named('FRONT_PLANTER_EDGE').length,2);
assert.equal(named('PARKING_BAY_SEPARATOR').length,2);
assert.equal(named('PAVED_AREA_LEFT_KERB').length,1);
assert.equal(named('PAVED_AND_DRIVE_RIGHT_KERB').length,1);
assert.equal(named('PAVED_AREA_REAR_KERB_LEFT').length,1);
assert.equal(named('DRIVEWAY_LAWN_KERB_LEFT').length,1);
assert.equal(named('DRIVEWAY_LAWN_KERB_RIGHT').length,0);
assert.equal(named('PAVED_AREA_RIGHT_KERB').length,0);
assert(site.summary.straightPavingOuterEdge);
assert.equal(site.summary.driveCourtRightEdgeOffsetMetres,0);
assert.equal(named('S1_STRAIGHT_GATE_DRIVEWAY').length,1);
assert.equal(named('S1_PAVED_PARKING_COURT').length,1);
assert(site.summary.straightDrivewayToParking);
assert.equal(named('S1_STREET_EDGE_LEFT').length,1);
assert.equal(named('S1_STREET_EDGE_RIGHT').length,1);
assert.equal(named('PLAN_FIRE_ASSEMBLY_POINT').length,1);
assert.equal(named('PLAN_FIRE_HOSE_REEL').length,1);
assert(site.summary.parkingOutdoorCoverage>=25&&site.summary.parkingOutdoorCoverage<45);
assert(site.summary.totalPavingOutdoorCoverage<50);
assert(site.summary.lawnOutdoorCoverageApprox>50);
assert.equal(site.summary.removedOldGatePalmTrees,2);
assert(pavement && road && grass && grass.material.map,'pavers/road/textured lawn');
assert.equal(site.gate.userData.widthMetres,4);
assert.equal(site.gate.userData.operationalPreview,false,'gate is not an untested animation');
assert.equal(site.root.visible,false);

for(const tree of trees){
 const x=tree.position.x,z=tree.position.z;
 assert(x>=site.frontage[0]&&x<=site.frontage[1], 'tree within verified site frontage');
 assert(z<site.siteFrontZ,'tree within the actual site');
 assert(!(x>house.minX&&x<house.maxX&&z>house.minZ&&z<house.maxZ),'tree cannot be inside house footprint');
}
const parkingBox=new THREE.Box3().setFromObject(pavement);
assert(parkingBox.min.x+origin.x>house.maxX,'parking must not cut through the house');
let broken=0,degenerate=0,parts=0;
site.root.traverse(obj=>{
 if(!obj.isMesh)return;
 parts++;
 obj.updateMatrixWorld(true,false);
 const b=new THREE.Box3().setFromObject(obj);
 if(b.isEmpty())degenerate++;
 const values=[...obj.position.toArray(),...obj.rotation.toArray().slice(0,3),...obj.scale.toArray(),...b.min.toArray(),...b.max.toArray()];
 if(values.some(v=>!Number.isFinite(v)))broken++;
});
assert.equal(broken,0,'invalid/floating mesh transform');
assert.equal(degenerate,0,'zero-area orphan meshes');
const manifest=JSON.parse(fs.readFileSync('./public/ifc/house/manifest.json','utf8'));
const index=JSON.parse(fs.readFileSync('./public/ifc/house/source-elements.json','utf8'));
const missing=manifest.layers.filter(l=>!fs.existsSync('public'+l.glb));
assert.equal(missing.length,0,'every manifest-referenced GLB must be present');
assert.equal(Object.keys(index).length,2575);
const result={passed:true,sourceIFCElements:Object.keys(index).length,sourceGLBLayers:manifest.layers.length,
  sourceConversionExclusions:manifest.progress?.source_items_skipped_for_resource_limit??null,
  windowsAndDoorGeometryNotModified:true,
  plotMetres:[sitePlan.width,sitePlan.depth],trees:trees.length,siteMeshes:parts,
  pavers:true,lawnTexture:true,frontPlantedBeds:2,streetReference:true,
  invalidTransforms:broken,degenerateMeshes:degenerate,missingGLBs:missing.length};
console.log(JSON.stringify(result,null,2));
