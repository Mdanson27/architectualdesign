import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {parseGLB,encodeGLB,subsetGLB,nodeSignature,nodeBounds,choosePackage} from '../scripts/phase18-spatial-packages.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const bin=Buffer.alloc(48);for(let i=0;i<12;i++)bin.writeFloatLE(i/10,i*4);
 const j={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[{name:'guid-A',mesh:0,matrix:[1,0,0,0,0,1,0,0,0,0,1,0,113,0,-8,1]},{name:'guid-B',mesh:1}],
 meshes:[{name:'a',primitives:[{attributes:{POSITION:0},material:0}]},{name:'b',primitives:[{attributes:{POSITION:1},material:0}]}],
 materials:[{pbrMetallicRoughness:{baseColorFactor:[1,.5,.2,1]}}],
 accessors:[{bufferView:0,componentType:5126,count:2,type:'VEC3',min:[0,0,0],max:[.5,.5,.5]},{bufferView:1,componentType:5126,count:2,type:'VEC3',min:[0,0,0],max:[1,1,1]}],
 bufferViews:[{buffer:0,byteOffset:0,byteLength:24},{buffer:0,byteOffset:24,byteLength:24}],buffers:[{byteLength:48}]};
 return parseGLB(encodeGLB(j,bin));
}
test('GLB split remaps references and preserves exact source node signature',()=>{
 const a=fixture(),b=parseGLB(subsetGLB(a,[1]));assert.equal(b.json.nodes.length,1);assert.equal(b.bin.length,24);assert.equal(b.json.nodes[0].mesh,0);assert.equal(nodeSignature(a,1),nodeSignature(b,0));assert.deepEqual(b.bin,a.bin.subarray(24));
});
test('source world matrix produces expected room bounds',()=>{
 const a=fixture(),b=nodeBounds(a.json,a.json.nodes[0]);assert.deepEqual(b,[[113,0,-8],[113.5,.5,-7.5]]);
 assert.equal(choosePackage({level:'ground',category:'furniture'},b),'room-G-SITTING');
 assert.equal(choosePackage({level:'ground',category:'walls'},b),'shared-ground');
});
test('cross-room and uncertain geometry never assigned exclusively to one room',()=>{
 assert.equal(choosePackage({level:'ground',category:'furniture'},[[111,0,-8],[114,1,-7]]),'furniture-ground-shared');
 assert.equal(choosePackage({level:'ground',category:'proxies'},[[113,0,-8],[114,1,-7]]),'shared-ground');
 assert.equal(choosePackage({level:'first',category:'furniture'},[[113,0,-8],[114,1,-7]]),'furniture-first-shared');
});
test('exterior disjoint geometry remains distinct; spanning geometry shared',()=>{
 assert.equal(choosePackage({level:'ground',category:'walls'},[[90,0,-8],[95,2,-7]]),'shared-exterior');
 assert.equal(choosePackage({level:'ground',category:'walls'},[[90,0,-8],[115,2,-7]]),'shared-ground');
 assert.equal(choosePackage({level:'ground',category:'furniture'},[[90,0,-8],[95,2,-7]]),'exterior-furniture');
});
test('malformed or unsupported source structures fail closed',()=>{
 assert.throws(()=>parseGLB(Buffer.alloc(32)),/Invalid GLB/);
 const a=fixture();a.json.nodes[0].children=[1];assert.throws(()=>subsetGLB(a,[0]),/unsupported field/);
});
test('built manifest: hashes, dependency closure, source node coverage and lossless equivalence',{skip:!process.env.SPATIAL_DIST},async()=>{
 const root=path.resolve(process.env.SPATIAL_DIST),read=rel=>fs.readFile(path.join(root,rel.replace(/^\//,'')));
 const index=JSON.parse(await read('/ifc/house/phase18-spatial/index.json')),raw=await read(index.manifest);
 assert.equal(hash(raw),index.sha256);assert.equal(raw.length,index.bytes);const m=JSON.parse(raw);
 const sourceManifest=await read('/ifc/house/manifest.json'),sourceIndex=await read('/ifc/house/source-elements.json');
 assert.equal(hash(sourceManifest),m.sourceManifestSha256);assert.equal(hash(sourceIndex),m.sourceElementIndexSha256);
 const original=JSON.parse(sourceManifest),elements=JSON.parse(sourceIndex);
 assert.equal(m.totals.sourceLayers,original.layers.length);assert.equal(m.totals.unindexedNodes,0);
 const packages=new Map(m.packages.map(p=>[p.id,p])),assets=new Map(m.assets.map(a=>[a.id,a]));
 assert.equal(packages.size,m.packages.length);assert.equal(assets.size,m.assets.length);
 function visit(id,stack=new Set()){assert(packages.has(id));assert(!stack.has(id),'Dependency cycle');for(const d of packages.get(id).dependencies)visit(d,new Set([...stack,id]));}
 const membership=new Set();for(const p of m.packages){visit(p.id);for(const id of p.assets){assert(!membership.has(id));membership.add(id);assert.equal(assets.get(id).packageId,p.id);}}
 assert.equal(membership.size,assets.size);
 let total=0;for(const l of original.layers){
 const originalBytes=await read(l.glb),source=parseGLB(originalBytes),seen=new Set();
 const fragments=m.assets.filter(a=>a.sourceLayer===l.name);
 for(const a of fragments){const b=await read(a.path),gzip=await read(a.gzip.path);assert.equal(hash(b),a.sha256);assert.equal(hash(gzip),a.gzip.sha256);assert(gunzipSync(gzip).equals(b));assert.equal(hash(originalBytes),a.sourceSha256);const f=parseGLB(b);
 assert.equal(f.json.nodes.length,a.nodes.length);
 for(let k=0;k<a.nodes.length;k++){const n=a.nodes[k];assert(!seen.has(n.sourceNode));seen.add(n.sourceNode);assert(elements[n.guid]);assert.equal(n.guid,source.json.nodes[n.sourceNode].name);assert.equal(nodeSignature(source,n.sourceNode),nodeSignature(f,k));assert.equal(choosePackage(l,nodeBounds(source.json,source.json.nodes[n.sourceNode])),a.packageId);total++;}
 if(a.meshopt){const packed=await read(a.meshopt.path);assert.equal(hash(packed),a.meshopt.encodedSha256);}
 }
 assert.equal(seen.size,source.json.nodes.length,l.name);
 }
 assert.equal(total,m.totals.sourceNodes);
 if(m.furnitureCatalog){const raw=await read(m.furnitureCatalog.path);assert.equal(hash(raw),m.furnitureCatalog.sha256);const f=JSON.parse(raw);let count=0;for(const a of f.assets)for(const v of Object.values(a.variants)){assert.equal(hash(await read(v.path)),v.sha256);count++;}assert.equal(count,m.furnitureCatalog.variants);}
});
