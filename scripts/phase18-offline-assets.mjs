import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {FURNITURE_CATALOG,createFurnitureAsset,createFurnitureMaterials,furnitureStats} from '../src/phase2/phase14-furniture-library.js';
import {encodeFurnitureTemplate,decodeFurnitureTemplate,instantiateFurnitureTemplate} from '../src/phase2/phase18-offline-furniture.js';
import {createHouseLighting} from '../src/phase2/lighting-system.js';
import {STAGE1_PLAN_SKETCHES,polygonBounds,insidePolygon} from '../src/phase2/stage1-plan-crosswalk.js';
import {parseGLB,nodeBounds} from './phase18-spatial-packages.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const check=(v,m)=>{if(!v)throw Error(m);};
function dispose(root){const mats=new Set();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});mats.forEach(m=>m.dispose());}
export function verifyTemplate(original,copy){
 check(original.children.length===copy.children.length,'Mesh count mismatch');
 for(let i=0;i<original.children.length;i++){const a=original.children[i],b=copy.children[i];
  check(a.name===b.name&&JSON.stringify(a.userData)===JSON.stringify(b.userData),'Mesh identity mismatch');
  check(a.material.name===b.material.name&&a.material.side===b.material.side,'Material mismatch');
  check(JSON.stringify(a.geometry.groups)===JSON.stringify(b.geometry.groups),'Group mismatch');
  for(const k of Object.keys(a.geometry.attributes)){const x=a.geometry.attributes[k],y=b.geometry.attributes[k];check(y&&x.itemSize===y.itemSize&&x.normalized===y.normalized&&x.array.constructor===y.array.constructor&&x.array.length===y.array.length&&x.array.every((v,i)=>v===y.array[i]),'Geometry attribute mismatch '+k);}
  if(a.geometry.index)check(b.geometry.index&&a.geometry.index.array.length===b.geometry.index.array.length&&a.geometry.index.array.every((v,i)=>v===b.geometry.index.array[i]),'Index mismatch');
 }
 check(JSON.stringify(furnitureStats(original))===JSON.stringify(furnitureStats(copy)),'Envelope mismatch');
}
// Conservative segment-to-AABB occlusion, used only in offline preview maps.
// This is NOT triangle-accurate global illumination or production UV baking.
export function segmentOccluded(a,b,boxes){
 for(const box of boxes){let lo=.001,hi=.999;
  for(let k=0;k<3;k++){const delta=b[k]-a[k];if(Math.abs(delta)<1e-9){if(a[k]<box[0][k]||a[k]>box[1][k]){lo=1;hi=0;break;}continue;}
   const t1=(box[0][k]-a[k])/delta,t2=(box[1][k]-a[k])/delta;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)break;}
  if(lo<=hi)return true;
 }return false;
}
export function sampleLighting(point,lights,boxes){
 const layers={ambient:0,task:0,accent:0};for(const l of lights){
  const dx=l.point[0]-point[0],dy=l.point[1]-point[1],dz=l.point[2]-point[2],d=Math.hypot(dx,dy,dz);
  if(d<.001||dy<=0||d>=l.radius||segmentOccluded(point,l.point,boxes))continue;
  const cutoff=Math.max(0,1-Math.pow(d/l.radius,4))**2;
  layers[l.layer]+=l.intensity*cutoff*dy/(d*d*d);
 }return layers;
}
function makeLightingStates(){
 const scene=new THREE.Scene(),lighting=createHouseLighting(scene,{x:0,z:0}),states=[];
 for(const night of [false,true])for(const enabled of [false,true])for(let mask=0;mask<8;mask++){
  const layers={ambient:!!(mask&1),task:!!(mask&2),accent:!!(mask&4)};lighting.update({night,enabled,layers});
  const lights=[...lighting.emitters.map(e=>({id:e.zone.id,layer:'ambient',point:e.light.getWorldPosition(new THREE.Vector3()).toArray(),intensity:e.light.intensity,radius:e.light.distance,color:e.light.color.toArray()})),...lighting.briefEmitters.map(e=>({id:e.id,layer:e.layer,point:e.light.getWorldPosition(new THREE.Vector3()).toArray(),intensity:e.light.intensity,radius:e.light.distance,color:e.light.color.toArray()}))];
  states.push({id:(night?'night':'day')+'-'+(enabled?'on':'off')+'-'+mask,night,enabled,layers,lights});
 }
 dispose(scene);return states;
}
export async function buildOfflineAssets(root='dist'){
 const base=path.resolve(root),dir=path.join(base,'phase18-offline');await fs.mkdir(dir,{recursive:true});
 const assets=[];for(const id of Object.keys(FURNITURE_CATALOG)){
  const materials=createFurnitureMaterials(),original=createFurnitureAsset(id,{materials}),bytes=encodeFurnitureTemplate(original,materials);
  const clone=instantiateFurnitureTemplate(decodeFurnitureTemplate(bytes),createFurnitureMaterials());verifyTemplate(original,clone);
  const sha256=hash(bytes),name=id+'.high.'+sha256.slice(0,16)+'.bin';await fs.writeFile(path.join(dir,name),bytes);
  assets.push({id,detail:'high',path:'/phase18-offline/'+name,sha256,bytes:bytes.length,...furnitureStats(original)});dispose(original);dispose(clone);
 }
 const furniture={schema:'autominds.furniture-templates.v1',assets,policy:'Exact original CPU buffers; independent copies for placement and collision; optional QA preload only'};
 await fs.writeFile(path.join(dir,'furniture-index.json'),JSON.stringify(furniture,null,2)+'\n');
 const sourceBytes=await fs.readFile(path.join(base,'ifc/house/manifest.json')),source=JSON.parse(sourceBytes),boxes={ground:[],first:[]};
 for(const l of source.layers.filter(l=>['walls','columns'].includes(l.category)&&boxes[l.level])){
  const glb=parseGLB(await fs.readFile(path.join(base,l.glb.slice(1))));for(const node of glb.json.nodes)boxes[l.level].push(nodeBounds(glb.json,node));
 }
 const states=makeLightingStates(),lightingMaps=[],resolution=16;
 for(const [roomId,room] of Object.entries(STAGE1_PLAN_SKETCHES)){
  const b=polygonBounds(room.vertices),y=(room.floor==='first'?3.3:0)+.08;
  for(const night of [false,true]){
   const state=states.find(s=>s.night===night&&s.enabled&&s.id.endsWith('-7')),values=new Float32Array(resolution*resolution*4);
   for(let z=0;z<resolution;z++)for(let x=0;x<resolution;x++){
    const px=b.minX+(x+.5)/resolution*(b.maxX-b.minX),pz=b.minZ+(z+.5)/resolution*(b.maxZ-b.minZ),i=(z*resolution+x)*4;
    if(!insidePolygon([px,pz],room.vertices))continue;
    const p=[px,y,pz],samples=sampleLighting(p,state.lights,boxes[room.floor]);values[i]=samples.ambient;values[i+1]=samples.task;values[i+2]=samples.accent;values[i+3]=1;
   }
   const bytes=Buffer.alloc(values.length*4);values.forEach((v,i)=>bytes.writeFloatLE(v,i*4));const sha256=hash(bytes),name=roomId+'.'+(night?'night':'day')+'.'+sha256.slice(0,16)+'.f32';
   await fs.writeFile(path.join(dir,name),bytes);lightingMaps.push({roomId,floor:room.floor,night,path:'/phase18-offline/'+name,sha256,bytes:bytes.length,width:resolution,height:resolution,channels:['ambient','task','accent','roomMask'],boundsXZ:b,sampleHeight:y,format:'float32-le',status:'preview-only'});
  }
 }
 const lighting={schema:'autominds.offline-lighting-preview.v1',sourceManifestSha256:hash(sourceBytes),states,lightingMaps,limitations:['Only original createHouseLighting emitters, not all stage-specific lights','AABB occlusion approximation; not triangle-accurate, not ambient occlusion, no indirect bounce, no reflection bake','Floor sample grid in provisional room coordinates, not a UV lightmap','No runtime substitution; cinematic and public lighting remain unchanged']};
 const raw=Buffer.from(JSON.stringify(lighting,null,2)+'\n'),digest=hash(raw),filename='lighting.'+digest.slice(0,16)+'.json';await fs.writeFile(path.join(dir,filename),raw);await fs.writeFile(path.join(dir,'lighting-index.json'),JSON.stringify({schema:lighting.schema,path:'/phase18-offline/'+filename,sha256:digest,bytes:raw.length},null,2)+'\n');
 const report={furnitureTemplates:assets.length,furnitureBytes:assets.reduce((n,a)=>n+a.bytes,0),furnitureTriangles:assets.reduce((n,a)=>n+a.triangles,0),lightingStates:states.length,lightingMaps:lightingMaps.length,lightingMapBytes:lightingMaps.reduce((n,m)=>n+m.bytes,0),structuralBoxes:Object.values(boxes).reduce((n,b)=>n+b.length,0)};
 console.log('PHASE18_OFFLINE_BUILD',JSON.stringify(report));return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildOfflineAssets(process.argv[2]||'dist');
