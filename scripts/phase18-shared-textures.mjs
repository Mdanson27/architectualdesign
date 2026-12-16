import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {mapPng} from './phase14-furniture-maps.mjs';
import {parseGLB} from './phase18-spatial-packages.mjs';
import {textureMipBytes} from '../src/phase2/phase18-texture-policy.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
function check(ok,msg){if(!ok)throw Error(msg);}
export async function buildSharedTextures(root='dist'){
 const base=path.resolve(root),dir=path.join(base,'phase18-textures');await fs.mkdir(dir,{recursive:true});
 const read=p=>{check(/^\/(?:furniture|phase18-textures)\/[A-Za-z0-9_./-]+$/.test(p)&&!p.includes('..'),'Unsafe path');return fs.readFile(path.join(base,p.slice(1)));};
 const index=JSON.parse(await read('/furniture/phase18-lod/index.json')),lodBytes=await read(index.manifest);check(hash(lodBytes)===index.sha256,'LOD manifest hash mismatch');
 const lod=JSON.parse(lodBytes),textures=[],byHash=new Map();
 for(const kind of ['wood','stone','cloth'])for(const width of [128,64,32]){
  const png=mapPng(kind,width),sha256=hash(png),name=kind+'.'+width+'.'+sha256.slice(0,16)+'.png';
  await fs.writeFile(path.join(dir,name),png);
  const entry={id:kind+'-'+width,kind,width,height:width,path:'/phase18-textures/'+name,sha256,bytes:png.length,colorSpace:'srgb',rgba8MipEquivalentBytes:textureMipBytes(width,width)};
  textures.push(entry);byHash.set(sha256,entry);
 }
 const assets=[],unique=new Set();let embeddedBytes=0,references=0;
 for(const a of lod.furniture)for(const [level,v] of Object.entries(a.variants)){
  const bytes=await read(v.path);check(hash(bytes)===v.sha256,'Furniture GLB hash mismatch '+a.id);
  const {json:j,bin}=parseGLB(bytes),images=[];
  for(const [i,image] of (j.images??[]).entries()){
   const view=j.bufferViews[image.bufferView];check(image.mimeType==='image/png'&&view&&view.buffer===0,'Unexpected furniture image');
   const data=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength),sha=hash(data),entry=byHash.get(sha);
   check(entry?.width===128,'Unexpected embedded image '+a.id+' '+image.name);
   images.push({imageIndex:i,textureId:entry.id,sha256:sha});embeddedBytes+=data.length;references++;unique.add(sha);
  }
  assets.push({id:a.id,level,path:v.path,sha256:v.sha256,images});
 }
 const uniqueBytes=textures.filter(t=>unique.has(t.sha256)).reduce((n,t)=>n+t.bytes,0);
 const report={schema:'autominds.spaces.shared-textures.v1',activation:'offline catalog; embedded GLB images remain intact until runtime sharing is implemented',sourceLodSha256:hash(lodBytes),textures,assets,totals:{sharedVariants:textures.length,embeddedImageReferences:references,uniqueEmbeddedImages:unique.size,embeddedBytes,uniqueBytes,potentialDuplicateBytes:embeddedBytes-uniqueBytes}};
 const data=Buffer.from(JSON.stringify(report,null,2)+'\n'),digest=hash(data),name='manifest.'+digest.slice(0,16)+'.json';await fs.writeFile(path.join(dir,name),data);
 await fs.writeFile(path.join(dir,'index.json'),JSON.stringify({schema:report.schema,manifest:'/phase18-textures/'+name,sha256:digest,bytes:data.length},null,2)+'\n');
 console.log('PHASE18_SHARED_TEXTURE_BUILD',JSON.stringify(report.totals));return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildSharedTextures(process.argv[2]||'dist');
