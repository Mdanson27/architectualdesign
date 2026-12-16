import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {chooseStudioTextureResolution,chooseTextureVariant,textureMipBytes,textureAnisotropy} from '../src/phase2/phase18-texture-policy.js';
import {drawStudioTexture,STUDIO_TEXTURE_NAMES} from '../src/phase2/phase13-studio-textures.js';
import {mapPng} from '../scripts/phase14-furniture-maps.mjs';
import {parseGLB} from '../scripts/phase18-spatial-packages.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
test('constrained sessions use quarter-sized studio maps, reference QA stays full resolution',()=>{
 assert.equal(chooseStudioTextureResolution({device:{tier:'conservative'}}),256);
 assert.equal(chooseStudioTextureResolution({device:{tier:'standard'}}),512);
 assert.equal(chooseStudioTextureResolution({device:{tier:'standard'},gpu:{maxTextureSize:128}}),128);
 assert.equal(chooseStudioTextureResolution({device:{tier:'standard'},hints:{saveData:true}}),256);
 assert.equal(chooseStudioTextureResolution({device:{tier:'conservative'},qaPage:true}),512);
});
test('exact-resolution KTX variants or local fallback; no oversized download',()=>{
 const v=n=>({name:'wood',width:n,height:n,mipLevels:Math.log2(n)+1,colorSpace:'srgb'});
 assert.equal(chooseTextureVariant([v(512)],'wood',256),null);
 assert.equal(chooseTextureVariant([v(512),v(256)],'wood',256).width,256);
 assert.equal(chooseTextureVariant([{...v(128),mipLevels:1}],'wood',128),null);
});
test('mipmap equivalent counts and anisotropy bounds',()=>{
 assert.equal(textureMipBytes(512,512),1398100);assert.equal(textureMipBytes(256,256),349524);assert.equal(textureMipBytes(128,128),87380);
 assert.equal(textureMipBytes(0,0),null);assert.equal(textureAnisotropy(256,16),2);assert.equal(textureAnisotropy(512,1),1);
});
test('studio patterns retain original drawing coordinates at each allocated size',()=>{
 const old=globalThis.document;const commands=[];
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>(...a)=>commands.push([k,...a]),set:()=>true})})};
 try{for(const name of STUDIO_TEXTURE_NAMES){commands.length=0;const a=drawStudioTexture(name,512);const base=commands.slice(1);commands.length=0;const b=drawStudioTexture(name,256);assert.equal(a.width,512);assert.equal(b.width,256);assert.deepEqual(commands[0],['scale',.5,.5]);assert.deepEqual(commands.slice(1),base);}
 assert.throws(()=>drawStudioTexture('wood',100));}finally{globalThis.document=old;}
});
test('shared PNGs have correct dimensions, deterministic hashes and distinct resolutions',()=>{
 for(const kind of ['wood','stone','cloth']){const hashes=new Set();for(const n of [128,64,32]){const b=mapPng(kind,n);assert.equal(b.readUInt32BE(16),n);assert.equal(b.readUInt32BE(20),n);assert.equal(hash(b),hash(mapPng(kind,n)));hashes.add(hash(b));}assert.equal(hashes.size,3);}
});
test('actual shared texture catalog and all original embedded references verified',{skip:!process.env.SPATIAL_DIST},async()=>{
 const root=path.resolve(process.env.SPATIAL_DIST),read=p=>fs.readFile(path.join(root,p.replace(/^\//,'')));
 const index=JSON.parse(await read('/phase18-textures/index.json')),data=await read(index.manifest);assert.equal(hash(data),index.sha256);assert.equal(data.length,index.bytes);
 const m=JSON.parse(data),textures=new Map(m.textures.map(t=>[t.id,t]));assert.equal(textures.size,9);
 for(const t of textures.values()){const b=await read(t.path);assert.equal(hash(b),t.sha256);assert.equal(b.length,t.bytes);assert.equal(b.readUInt32BE(16),t.width);}
 const lodIndex=JSON.parse(await read('/furniture/phase18-lod/index.json'));assert.equal(hash(await read(lodIndex.manifest)),m.sourceLodSha256);
 let bytes=0,count=0;for(const a of m.assets){const b=await read(a.path);assert.equal(hash(b),a.sha256);const {json:j,bin}=parseGLB(b);assert.equal(a.images.length,j.images?.length??0);for(const i of a.images){const view=j.bufferViews[j.images[i.imageIndex].bufferView];const image=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);assert.equal(hash(image),textures.get(i.textureId).sha256);bytes+=image.length;count++;}}
 assert.equal(m.assets.length,140);assert.equal(count,m.totals.embeddedImageReferences);assert.equal(bytes,m.totals.embeddedBytes);assert(m.totals.potentialDuplicateBytes>0);
});
