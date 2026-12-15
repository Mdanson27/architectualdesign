import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {inspectionBounds,intersects} from '../scripts/phase1821-room-inspection.mjs';
import {parseGLB,nodeBounds,nodeSignature} from '../scripts/phase18-spatial-packages.mjs';
import {STAGE1_PLAN_SKETCHES} from '../src/phase2/stage1-plan-crosswalk.js';
import {validateSpatialManifest,planSpatialLoad} from '../src/phase2/phase18-spatial-streamer.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
test('room bounds include padding and floor-height band; crossing objects retained uncut',()=>{const b=inspectionBounds({floor:'first',vertices:[[1,2],[4,2],[4,5],[1,5]]});assert.deepEqual([b[0][0],b[0][2],b[1][0],b[1][2]],[0,1,5,6]);assert(Math.abs(b[0][1]-2.85)<1e-9&&Math.abs(b[1][1]-6.95)<1e-9);assert(intersects(b,[[-1,3,0],[1,4,2]]));assert(!intersects(b,[[6,3,0],[7,4,2]]));});
test('exact generated inspection subsets match all intersecting original source nodes',{skip:!process.env.INSPECTION_DIST},async()=>{
 const root=path.resolve(process.env.INSPECTION_DIST),read=async p=>fs.readFile(path.join(root,p.replace(/^\//,''))),index=JSON.parse(await read('/ifc/house/phase18-spatial/inspection-index.json')),data=await read(index.manifest);assert.equal(hash(data),index.sha256);const m=JSON.parse(data),lookup=validateSpatialManifest(m),src=JSON.parse(await read('/ifc/house/manifest.json'));assert.equal(m.activation,'local-source-inspection-only');assert.equal(m.packages.length,10);
 let checked=0,blocked=0;
 for(const l of src.layers){const raw=await read(l.glb),source=parseGLB(raw);for(const p of m.packages){const room=STAGE1_PLAN_SKETCHES[p.roomId],expected=source.json.scenes[0].nodes.filter(i=>intersects(nodeBounds(source.json,source.json.nodes[i]),inspectionBounds(room))),a=m.assets.find(a=>a.packageId===p.id&&a.sourceLayer===l.name);
  if(!expected.length){assert(!a);continue;}assert(a);assert.deepEqual(a.nodes.map(n=>n.sourceNode),expected);assert.equal(a.sourceSha256,hash(raw));const bytes=await read(a.path),gz=await read(a.gzip.path);assert.equal(hash(bytes),a.sha256);assert.equal(hash(gz),a.gzip.sha256);assert(gunzipSync(gz).equals(bytes));const sub=parseGLB(bytes);for(let i=0;i<expected.length;i++){assert.equal(nodeSignature(source,expected[i]),nodeSignature(sub,i));checked++;}
 }}
 for(const p of m.packages){assert.equal(p.dependencies.length,0);const plan=planSpatialLoad(lookup,p.roomId,{maxResidentSourceBytes:8*1024*1024,maxNeighbors:0});assert.equal(plan.requiredBytes,p.rawBytes);assert.equal(plan.optional.length,0);if(plan.blocked)blocked++;}
 console.log('INSPECTION_PARITY',JSON.stringify({checked,rooms:m.packages.length,blocked,assets:m.assets.length}));assert(checked>0);
});
