// Four-level offline presentation catalog. Source IFC remains authoritative.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {attachFurnitureMaps} from './phase14-furniture-maps.mjs';
import {createFurnitureAsset,furnitureStats} from '../src/phase2/phase14-furniture-library.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const assert=(v,m)=>{if(!v)throw Error(m);};
globalThis.FileReader??=class{
 readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();}).catch(error=>{this.error=error;this.onerror?.(error);});}
 readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:'+blob.type+';base64,'+Buffer.from(result).toString('base64');this.onloadend?.();}).catch(error=>{this.error=error;this.onerror?.(error);});}
};
export async function buildLodCatalog(root='dist'){
 const base=path.resolve(root),dir=path.join(base,'furniture','phase18-lod');await fs.mkdir(dir,{recursive:true});
 const read=rel=>{assert(/^\/(?:furniture|ifc\/house)\/[A-Za-z0-9_./-]+$/.test(rel)&&!rel.includes('..'),'Unsafe asset path');return fs.readFile(path.join(base,rel.slice(1)));};
 const original=await read('/furniture/manifest.json'),catalog=JSON.parse(original);
 const spatialIndex=JSON.parse(await read('/ifc/house/phase18-spatial/index.json')),spatialBytes=await read(spatialIndex.manifest);
 assert(hash(spatialBytes)===spatialIndex.sha256,'Spatial manifest hash mismatch');
 const spatial=JSON.parse(spatialBytes),furniture=[],totals=[0,0,0,0].map(()=>({triangles:0,bytes:0}));
 for(const item of catalog.assets){
  const variants={};
  for(const [level,detail] of [[0,'high'],[1,'medium'],[2,'low'],[3,'ultra']]){
   let entry;
   if(level===0||level===2){entry={...item.variants[detail],reused:true};const bytes=await read(entry.path);assert(bytes.length===entry.bytes&&hash(bytes)===entry.sha256,'Original variant mismatch '+item.id);}
   else{
    const asset=createFurnitureAsset(item.id,{detail});
    try{
     const stats=furnitureStats(asset),glb=attachFurnitureMaps(Buffer.from(await new GLTFExporter().parseAsync(asset,{binary:true,onlyVisible:true})));
     assert(glb.readUInt32LE(0)===0x46546c67&&glb.readUInt32LE(8)===glb.length,'Invalid GLB');
     const sha256=hash(glb),name=item.id+'.lod'+level+'.'+sha256.slice(0,16)+'.glb';await fs.writeFile(path.join(dir,name),glb);
     entry={path:'/furniture/phase18-lod/'+name,bytes:glb.length,sha256,...stats,reused:false};
    }finally{const mats=new Set();asset.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});mats.forEach(m=>m.dispose());}
   }
   assert(entry.dimensions.every((d,i)=>Math.abs(d-item.dimensions[i])<=.0001),'Dimensions changed '+item.id+' LOD'+level);
   assert(entry.min.every((v,i)=>Math.abs(v-item.variants.high.min[i])<=.0001)&&entry.max.every((v,i)=>Math.abs(v-item.variants.high.max[i])<=.0001),'Envelope changed '+item.id+' LOD'+level);
   if(level)assert(entry.triangles<=variants['lod'+(level-1)].triangles,'Triangle count increased '+item.id+' LOD'+level);
   variants['lod'+level]=entry;totals[level].triangles+=entry.triangles;totals[level].bytes+=entry.bytes;
  }
  furniture.push({id:item.id,category:item.category,dimensions:item.dimensions,variants,placement:'render-only; collision uses original authored envelope',clientApproved:false});
 }
 const protectedIfc=spatial.assets.map(a=>({id:a.id,packageId:a.packageId,sourceLayer:a.sourceLayer,path:a.path,sha256:a.sha256,bytes:a.rawBytes,levels:[0,0,0,0],policy:'exact source retained; no decimation until visual/collision acceptance'}));
 const result={schema:'autominds.spaces.geometry-lod.v1',activation:'offline catalog only; no runtime switching yet',sourceFurnitureManifestSha256:hash(original),sourceSpatialManifestSha256:hash(spatialBytes),
  levels:[{id:0,detail:'original high'},{id:1,detail:'medium'},{id:2,detail:'lightweight'},{id:3,detail:'ultra lightweight'}],furniture,protectedIfc,totals:{furnitureAssets:furniture.length,variantCount:furniture.length*4,newVariants:furniture.length*2,protectedIfcAssets:protectedIfc.length,levels:totals.map((t,i)=>({level:i,...t,triangleReductionPercent:100*(1-t.triangles/totals[0].triangles)}))}};
 const data=Buffer.from(JSON.stringify(result,null,2)+'\n'),digest=hash(data),name='manifest.'+digest.slice(0,16)+'.json';await fs.writeFile(path.join(dir,name),data);
 await fs.writeFile(path.join(dir,'index.json'),JSON.stringify({schema:result.schema,manifest:'/furniture/phase18-lod/'+name,sha256:digest,bytes:data.length},null,2)+'\n');
 console.log('PHASE18_LOD_BUILD',JSON.stringify(result.totals));return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildLodCatalog(process.argv[2]||'dist');
