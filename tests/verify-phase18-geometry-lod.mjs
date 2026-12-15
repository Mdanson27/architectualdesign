import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {FURNITURE_CATALOG,createFurnitureAsset,furnitureStats} from '../src/phase2/phase14-furniture-library.js';
import {selectGeometryLod} from '../src/phase2/phase18-geometry-lod-policy.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
test('four levels retain exact designed envelope and monotonically reduce triangles',()=>{
 for(const [id,spec] of Object.entries(FURNITURE_CATALOG)){
  let previous=Infinity;for(const detail of ['high','medium','low','ultra']){
   const obj=createFurnitureAsset(id,{detail}),s=furnitureStats(obj);
   try{assert(s.triangles<=previous,id+' '+detail);previous=s.triangles;assert(s.dimensions.every((d,i)=>Math.abs(d-spec.dimensions[i])<.0001),id);assert(s.min.every((d,i)=>Math.abs(d-[-spec.dimensions[0]/2,0,-spec.dimensions[2]/2][i])<.0001),id);}
   finally{const materials=new Set();obj.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material);}});materials.forEach(m=>m.dispose());}
  }
 }
});
test('screen size maps to four levels and near/protected objects keep full detail',()=>{
 assert.deepEqual([300,120,60,10].map(projectedPixels=>selectGeometryLod({projectedPixels})),[0,1,2,3]);
 assert.equal(selectGeometryLod({projectedPixels:1,protectedGeometry:true}),0);
 assert.equal(selectGeometryLod({projectedPixels:NaN}),0);
});
test('hysteresis avoids rapid switching near a boundary',()=>{
 assert.equal(selectGeometryLod({projectedPixels:85,previous:1}),1);
 assert.equal(selectGeometryLod({projectedPixels:70,previous:1}),2);
 assert.equal(selectGeometryLod({projectedPixels:95,previous:2}),2);
 assert.equal(selectGeometryLod({projectedPixels:120,previous:2}),1);
});
test('profile and missing variant fallbacks never select a less detailed missing substitute',()=>{
 assert.equal(selectGeometryLod({projectedPixels:50,profile:'lightweight'}),3);
 assert.equal(selectGeometryLod({projectedPixels:50,profile:'high'}),2);
 assert.equal(selectGeometryLod({projectedPixels:5,available:[0,1]}),1);
});
test('actual offline catalog: every asset hash, original reference and protected source verified',{skip:!process.env.SPATIAL_DIST},async()=>{
 const root=path.resolve(process.env.SPATIAL_DIST),read=p=>fs.readFile(path.join(root,p.replace(/^\//,'')));
 const index=JSON.parse(await read('/furniture/phase18-lod/index.json')),raw=await read(index.manifest);
 assert.equal(hash(raw),index.sha256);assert.equal(raw.length,index.bytes);const m=JSON.parse(raw);
 const original=await read('/furniture/manifest.json'),originalCatalog=JSON.parse(original);
 assert.equal(hash(original),m.sourceFurnitureManifestSha256);
 const spatialIndex=JSON.parse(await read('/ifc/house/phase18-spatial/index.json')),spatialRaw=await read(spatialIndex.manifest),spatial=JSON.parse(spatialRaw);
 assert.equal(hash(spatialRaw),m.sourceSpatialManifestSha256);
 assert.equal(m.furniture.length,35);assert.equal(m.protectedIfc.length,spatial.assets.length);
 const totals=[0,0,0,0];for(const a of m.furniture){
 const orig=originalCatalog.assets.find(x=>x.id===a.id);assert(orig);
 assert.equal(a.variants.lod0.sha256,orig.variants.high.sha256);assert.equal(a.variants.lod2.sha256,orig.variants.low.sha256);
 let prev=Infinity;for(let i=0;i<4;i++){const v=a.variants['lod'+i],b=await read(v.path);assert.equal(b.length,v.bytes);assert.equal(hash(b),v.sha256);assert.equal(b.readUInt32LE(0),0x46546c67);assert(v.triangles<=prev);prev=v.triangles;totals[i]+=v.triangles;}
 }
 for(const a of m.protectedIfc){const original=spatial.assets.find(x=>x.id===a.id);assert(original);assert.equal(a.path,original.path);assert.equal(a.sha256,original.sha256);assert.deepEqual(a.levels,[0,0,0,0]);assert.equal(hash(await read(a.path)),a.sha256);}
 assert.deepEqual(totals,m.totals.levels.map(x=>x.triangles));assert(totals[3]<totals[2]);
});
