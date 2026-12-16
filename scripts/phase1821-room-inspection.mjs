// Exact source-only local inspection fragments. Deliberately NOT a
// replacement for the integrated house, visibility/collision or design layers.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {parseGLB,subsetGLB,nodeBounds,nodeSignature} from './phase18-spatial-packages.mjs';
import {STAGE1_PLAN_SKETCHES,polygonBounds} from '../src/phase2/stage1-plan-crosswalk.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function inspectionBounds(room,pad=1){const b=polygonBounds(room.vertices),y=room.floor==='first'?3.3:0;return [[b.minX-pad,y-.45,b.minZ-pad],[b.maxX+pad,y+3.65,b.maxZ+pad]];}
export function intersects(a,b){return a[0].every((v,i)=>v<=b[1][i]&&a[1][i]>=b[0][i]);}
function require(ok,msg){if(!ok)throw Error(msg);}
export async function buildRoomInspection(root='dist'){
 const base=path.resolve(root),dir=path.join(base,'ifc','house','phase18-spatial');await fs.mkdir(dir,{recursive:true});
 const raw=await fs.readFile(path.join(base,'ifc','house','manifest.json')),source=JSON.parse(raw);
 const packages=Object.entries(STAGE1_PLAN_SKETCHES).map(([id,room])=>({id:'room-'+id,roomId:id,kind:'source-only-local-inspection',floor:room.floor,bounds:inspectionBounds(room),dependencies:[],assets:[],rawBytes:0,gzipBytes:0,nodeCount:0}));
 const assets=[],allNodes=new Set(),uniqueFiles=new Set();let totalNodes=0;
 for(const layer of source.layers){
  require(/^\/ifc\/house\/[A-Za-z0-9_.-]+\.glb$/.test(layer.glb),'Unsafe source path');
  const original=await fs.readFile(path.join(base,layer.glb.slice(1))),parsed=parseGLB(original),nodes=parsed.json.scenes[0].nodes.map(i=>({i,bounds:nodeBounds(parsed.json,parsed.json.nodes[i])}));totalNodes+=nodes.length;
  for(const room of packages){const selected=nodes.filter(n=>intersects(n.bounds,room.bounds));if(!selected.length)continue;
   const ids=selected.map(n=>n.i),bytes=subsetGLB(parsed,ids),decoded=parseGLB(bytes);require(decoded.json.nodes.length===ids.length,'Subset count mismatch');
   for(let i=0;i<ids.length;i++){require(nodeSignature(parsed,ids[i])===nodeSignature(decoded,i),'Source signature mismatch');allNodes.add(layer.name+':'+ids[i]);}
   const sha256=hash(bytes),name='inspection-'+layer.name+'-'+sha256.slice(0,16)+'.glb',rel='/ifc/house/phase18-spatial/'+name,gzip=gzipSync(bytes,{level:9});require(gunzipSync(gzip).equals(bytes),'Gzip roundtrip');
   if(!uniqueFiles.has(name)){await fs.writeFile(path.join(dir,name),bytes);await fs.writeFile(path.join(dir,name+'.gz'),gzip);uniqueFiles.add(name);}
   let bounds=null;for(const n of selected){bounds=bounds?[bounds[0].map((v,i)=>Math.min(v,n.bounds[0][i])),bounds[1].map((v,i)=>Math.max(v,n.bounds[1][i]))]:n.bounds;}
   const id=layer.name+'--'+room.id;assets.push({id,packageId:room.id,sourceLayer:layer.name,sourceSha256:hash(original),sourceLayerMeta:{name:layer.name,level:layer.level,category:layer.category,part:layer.part},path:rel,sha256,rawBytes:bytes.length,gzip:{path:rel+'.gz',bytes:gzip.length,sha256:hash(gzip)},bounds,nodes:selected.map(n=>({sourceNode:n.i,guid:parsed.json.nodes[n.i].name}))});
   room.assets.push(id);room.rawBytes+=bytes.length;room.gzipBytes+=gzip.length;room.nodeCount+=ids.length;
  }
 }
 const manifest={schema:'autominds.spaces.spatial-packages.v1',sourceManifestSha256:hash(raw),activation:'local-source-inspection-only',geometryPolicy:'exact uncut intersecting source nodes; no integrated design, no verified collisions, no room ownership certification',packages,assets,totals:{sourceNodes:totalNodes,uniqueIncludedNodes:allNodes.size,assets:assets.length,uniqueFiles:uniqueFiles.size}};
 const data=Buffer.from(JSON.stringify(manifest)),digest=hash(data),name='manifest.'+digest.slice(0,16)+'.json';require(data.length<=2*1024*1024,'Manifest too large');await fs.writeFile(path.join(dir,name),data);await fs.writeFile(path.join(dir,'inspection-index.json'),JSON.stringify({schema:manifest.schema,manifest:'/ifc/house/phase18-spatial/'+name,sha256:digest,bytes:data.length})+'\n');
 console.log('PHASE1821_INSPECTION',JSON.stringify({totals:manifest.totals,rooms:packages.map(({roomId,rawBytes,gzipBytes,nodeCount,assets})=>({roomId,rawBytes,gzipBytes,nodeCount,assets:assets.length}))}));return manifest;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildRoomInspection(process.argv[2]||'dist');
