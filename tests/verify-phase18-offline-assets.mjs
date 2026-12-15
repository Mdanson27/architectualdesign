import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {FURNITURE_CATALOG,createFurnitureAsset,createFurnitureMaterials} from '../src/phase2/phase14-furniture-library.js';
import {encodeFurnitureTemplate,decodeFurnitureTemplate,instantiateFurnitureTemplate,preloadOfflineFurniture,offlineFurnitureStatus,clearOfflineFurniture} from '../src/phase2/phase18-offline-furniture.js';
import {verifyTemplate,segmentOccluded,sampleLighting} from '../scripts/phase18-offline-assets.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
test('exact templates round-trip every authored furniture geometry and material identity',()=>{
 for(const id of Object.keys(FURNITURE_CATALOG)){const mats=createFurnitureMaterials(),source=createFurnitureAsset(id,{materials:mats}),data=encodeFurnitureTemplate(source,mats),copy=instantiateFurnitureTemplate(decodeFurnitureTemplate(data),createFurnitureMaterials());verifyTemplate(source,copy);assert.notEqual(copy.children[0].geometry.attributes.position.array,source.children[0].geometry.attributes.position.array);}
});
test('invalid binary is rejected',()=>assert.throws(()=>decodeFurnitureTemplate(new Uint8Array(2))));
test('bounded preload validates hashes, preserves procedural fallback and clones buffers',async()=>{
 clearOfflineFurniture();const id='decorative-vase',mats=createFurnitureMaterials(),source=createFurnitureAsset(id,{materials:mats}),data=encodeFurnitureTemplate(source,mats);
 const entry={id,detail:'high',path:'/phase18-offline/decorative-vase.high.'+hash(data).slice(0,16)+'.bin',sha256:hash(data),bytes:data.length};
 const fetcher=async p=>p.endsWith('index.json')?new Response(JSON.stringify({schema:'autominds.furniture-templates.v1',assets:[entry]})):new Response(data);
 const a=await preloadOfflineFurniture({assetURL:p=>p,ids:[id],fetcher,maxBytes:1});assert.equal(a.skipped,1);
 const b=await preloadOfflineFurniture({assetURL:p=>p,ids:[id],fetcher,maxBytes:1000000});assert.equal(b.loaded,1);
 const c=createFurnitureAsset(id),d=createFurnitureAsset(id);verifyTemplate(source,c);assert.notEqual(c.children[0].geometry.attributes.position.array,d.children[0].geometry.attributes.position.array);
 assert(offlineFurnitureStatus().hits>=2);clearOfflineFurniture();assert.equal(offlineFurnitureStatus().templates,0);
 const bad=await preloadOfflineFurniture({assetURL:p=>p,ids:[id],fetcher:async p=>p.endsWith('index.json')?fetcher(p):new Response(new Uint8Array(data.length)),maxBytes:1000000});assert.equal(bad.failed,1);
});
test('sample grid occlusion and independent lighting layers',()=>{
 const light={layer:'ambient',point:[0,2,0],intensity:10,radius:5};assert(sampleLighting([0,0,0],[light],[]).ambient>0);
 const box=[[ -.1,.8,-.1],[.1,1.2,.1]];assert(segmentOccluded([0,0,0],[0,2,0],[box]));assert.equal(sampleLighting([0,0,0],[light],[box]).ambient,0);
 assert(!segmentOccluded([2,0,0],[2,2,0],[box]));assert.equal(sampleLighting([0,0,0],[{...light,intensity:0}],[]).ambient,0);
});
test('actual offline manifest hashes, 35 templates, 32 control states and 20 finite lighting grids',{skip:!process.env.SPATIAL_DIST},async()=>{
 const root=path.resolve(process.env.SPATIAL_DIST),read=p=>fs.readFile(path.join(root,p.replace(/^\//,'')));
 const f=JSON.parse(await read('/phase18-offline/furniture-index.json'));assert.equal(f.assets.length,35);
 for(const a of f.assets){const b=await read(a.path);assert.equal(hash(b),a.sha256);assert.equal(b.length,a.bytes);const decoded=decodeFurnitureTemplate(b);assert.equal(decoded.meta.userData.assetId,a.id);}
 const i=JSON.parse(await read('/phase18-offline/lighting-index.json')),raw=await read(i.path);assert.equal(hash(raw),i.sha256);
 const m=JSON.parse(raw);assert.equal(m.states.length,32);assert.equal(m.lightingMaps.length,20);
 assert.equal(m.sourceManifestSha256,hash(await read('/ifc/house/manifest.json')));
 for(const s of m.states){assert.equal(s.lights.length,19);for(const l of s.lights)if(!s.enabled||!s.layers[l.layer])assert.equal(l.intensity,0);}
 let positive=0;for(const l of m.lightingMaps){const b=await read(l.path);assert.equal(hash(b),l.sha256);assert.equal(b.length,16*16*4*4);for(let j=0;j<b.length;j+=4){const v=b.readFloatLE(j);assert(Number.isFinite(v)&&v>=0);if(j%16!==12&&v>0)positive++;}}assert(positive>0);
});
