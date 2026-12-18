import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PHASE19_VANITY_MOUNTS,PHASE19_TOILET_SEATS} from '../src/phase2/phase19-wet-layout.js';

// These tests use original GLB wall extrema rather than trusting a drawn rectangle.
export function boxByGuid(path,guid){
 const bytes=fs.readFileSync(path);
 const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 const node=gltf.nodes.find(n=>n.name===guid);
 assert(node,'missing source node '+guid);
 const matrix=node.matrix;
 const p=[];
 for(const primitive of gltf.meshes[node.mesh].primitives){
  const a=gltf.accessors[primitive.attributes.POSITION];
  for(const x of [a.min[0],a.max[0]])for(const y of [a.min[1],a.max[1]])for(const z of [a.min[2],a.max[2]]){
   p.push([matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],
    matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]]);
  }
 }
 return [Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),
  Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
}
const wallFile='public/ifc/house/first-walls-00.glb';
const [vx,vz,vyaw]=PHASE19_VANITY_MOUNTS['F-MASTER-BATH'];
const [tx,tz,tyaw]=PHASE19_TOILET_SEATS['F-MASTER-BATH'];
const entrance=boxByGuid(wallFile,'2nz4NDAan8Pf8twB0IyzKT');
const oldBay=boxByGuid(wallFile,'1rA7Nr3jX5zeepHKS3njI0');
assert(Math.abs(vx-entrance[1])<.036,'Vanity must mount against entrance return');
assert.equal(vyaw,-Math.PI/2);
assert(vz-.827>=entrance[2]&&vz+.827<=entrance[3],'Both basins fit along entrance return');
assert.equal(tyaw,Math.PI/2);
assert(Math.abs(tx-.325-oldBay[1])<.036,'Toilet cistern aligns with its corner wall');
assert(tz-.192>=oldBay[2]&&tz+.192<=oldBay[3],'WC fits in the former vanity bay');
assert(vz-.827>tz+.192,'Vanity and toilet footprints are separate');
// Tub left edge is x=114.74-.78 and stays clear of the toilet's leading edge.
assert(tx+.292<114.74-.78);
const fitting=fs.readFileSync('src/phase2/phase17-wet-fittings.js','utf8');
const toilet=fs.readFileSync('src/phase2/plan-toilets.js','utf8');
assert(fitting.includes('...PHASE19_VANITY_MOUNTS'));
assert(toilet.includes('...PHASE19_TOILET_SEATS'));
console.log('PHASE19_MASTER_BATH_SOURCE_ALIGNMENT_PASSED',{
 vanity:[vx,vz],toilet:[tx,tz],entranceWall:entrance,oldVanityWall:oldBay
});
