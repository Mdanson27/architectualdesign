import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {STAGE1_PLAN_SKETCHES,insidePolygon,polygonBounds} from '../src/phase2/stage1-plan-crosswalk.js';

const hash=b=>createHash('sha256').update(b).digest('hex');
const clone=v=>structuredClone(v);
const align=n=>(n+3)&~3;
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export const ROOM_IDS=Object.keys(STAGE1_PLAN_SKETCHES);
const floors=['ground','first','second','none'];
const structural=['columns','doors','proxies','railings','slabs','walls','windows'];
const envelope={minX:106.0,maxX:122.8,minZ:-14.8,maxZ:1.9};
function invariant(ok,message){if(!ok)throw Error(message);}
function keysOnly(o,allowed,tag){for(const k of Object.keys(o))invariant(allowed.includes(k),tag+' unsupported field '+k);}
export function parseGLB(bytes){
 invariant(bytes.length>=28&&bytes.readUInt32LE(0)===0x46546c67&&bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length,'Invalid GLB header');
 const n=bytes.readUInt32LE(12),off=20+n;
 invariant(bytes.readUInt32LE(16)===0x4e4f534a&&off+8<=bytes.length,'Invalid JSON chunk');
 const json=JSON.parse(bytes.subarray(20,off).toString('utf8'));
 const binSize=bytes.readUInt32LE(off);invariant(bytes.readUInt32LE(off+4)===0x004e4942&&off+8+binSize===bytes.length,'Unsupported GLB chunks');
 const bin=bytes.subarray(off+8);
 invariant(json.buffers?.length===1&&!json.buffers[0].uri&&json.buffers[0].byteLength<=bin.length,'Unsupported external or multiple buffers');
 return {json,bin};
}
export function encodeGLB(json,bin){
 const text=Buffer.from(JSON.stringify(json));const n=align(text.length),m=align(bin.length);
 const out=Buffer.alloc(28+n+m);out.writeUInt32LE(0x46546c67,0);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
 out.writeUInt32LE(n,12);out.writeUInt32LE(0x4e4f534a,16);out.fill(0x20,20,20+n);text.copy(out,20);
 out.writeUInt32LE(m,20+n);out.writeUInt32LE(0x004e4942,24+n);bin.copy(out,28+n);return out;
}
function validateSource(j){
 keysOnly(j,['accessors','asset','bufferViews','buffers','materials','meshes','nodes','scene','scenes'],'GLB');
 invariant(j.asset?.version==='2.0'&&j.scenes?.length===1&&(!j.scene||j.scene===0),'Unsupported scene layout');
 invariant(j.scenes[0].nodes?.length===j.nodes.length&&new Set(j.scenes[0].nodes).size===j.nodes.length,'Non-flat scene');
 for(const n of j.nodes){keysOnly(n,['name','mesh','matrix'],'node');invariant(typeof n.name==='string'&&j.meshes[n.mesh]&&(!n.matrix||n.matrix.length===16&&n.matrix.every(Number.isFinite)),'Unsupported node');}
 for(const m of j.meshes){keysOnly(m,['name','primitives'],'mesh');for(const p of m.primitives){keysOnly(p,['attributes','indices','material','mode'],'primitive');invariant(p.attributes?.POSITION!==undefined,'Position missing');}}
 for(const a of j.accessors){keysOnly(a,['bufferView','byteOffset','componentType','count','max','min','type','normalized','name'],'accessor');invariant(j.bufferViews[a.bufferView],'Accessor view missing');}
 for(const v of j.bufferViews){keysOnly(v,['buffer','byteOffset','byteLength','byteStride','target','name'],'bufferView');invariant(v.buffer===0,'Invalid view buffer');}
 for(const m of j.materials??[]){keysOnly(m,['name','pbrMetallicRoughness','doubleSided','alphaMode','alphaCutoff','emissiveFactor'],'material');keysOnly(m.pbrMetallicRoughness??{},['baseColorFactor','metallicFactor','roughnessFactor'],'material PBR');}
}
function union(a,b){if(!a)return clone(b);return [a[0].map((v,i)=>Math.min(v,b[0][i])),a[1].map((v,i)=>Math.max(v,b[1][i]))];}
export function nodeBounds(j,n){
 const matrix=n.matrix??identity;let bounds=null;
 for(const p of j.meshes[n.mesh].primitives){
  const a=j.accessors[p.attributes.POSITION];invariant(a?.min?.length===3&&a?.max?.length===3&&[...a.min,...a.max].every(Number.isFinite),'POSITION bounds missing');
  for(const x of [a.min[0],a.max[0]])for(const y of [a.min[1],a.max[1]])for(const z of [a.min[2],a.max[2]]){
   const v=[matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13],matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]];
   bounds=union(bounds,[v,v]);
  }
 }
 return bounds;
}
function insideRoom(bounds,sketch){
 // Only rectangles can be certified by corner containment alone. For concave
 // polygons, require the entire rectangle to fit a single polygon grid cell.
 const [lo,hi]=bounds,p=sketch.vertices,b=polygonBounds(p),pad=.025;
 if(lo[0]<b.minX+pad||hi[0]>b.maxX-pad||lo[2]<b.minZ+pad||hi[2]>b.maxZ-pad)return false;
 const xs=[lo[0],hi[0],...p.map(v=>v[0]).filter(x=>x>lo[0]&&x<hi[0])].sort((a,b)=>a-b);
 const zs=[lo[2],hi[2],...p.map(v=>v[1]).filter(z=>z>lo[2]&&z<hi[2])].sort((a,b)=>a-b);
 for(let x=0;x<xs.length-1;x++)for(let z=0;z<zs.length-1;z++)if(!insidePolygon([(xs[x]+xs[x+1])/2,(zs[z]+zs[z+1])/2],p))return false;
 return true;
}
export function choosePackage(layer,bounds){
 const [lo,hi]=bounds;
 const level=layer.level;
 const exterior=hi[0]<envelope.minX||lo[0]>envelope.maxX||hi[2]<envelope.minZ||lo[2]>envelope.maxZ;
 // Only completely disjoint objects are exterior candidates; spanning objects
 // and structural/proxy nodes remain shared, never exclusively room-owned.
 if(structural.includes(layer.category)&&exterior)return 'shared-exterior';
 if(!floors.includes(level)||level==='none')return 'shared-global';
 if(structural.includes(layer.category))return 'shared-'+level;
 if(layer.category!=='furniture')return 'shared-global';
 if(exterior)return 'exterior-furniture';
 const base=level==='first'?3.3:level==='second'?6.6:0;
 if(lo[1]<base-.25||hi[1]>base+3.35)return 'furniture-'+level+'-shared';
 const rooms=ROOM_IDS.filter(id=>STAGE1_PLAN_SKETCHES[id].floor===level&&insideRoom(bounds,STAGE1_PLAN_SKETCHES[id]));
 return rooms.length===1?'room-'+rooms[0]:'furniture-'+level+'-shared';
}
// Compact subset with all index references remapped, exact original buffer-view
// bytes copied, and all IFC node names and world matrices kept.
export function subsetGLB(source,indices){
 const {json:j,bin}=source;validateSource(j);
 const nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],chunks=[];
 const maps={mesh:new Map(),accessor:new Map(),view:new Map(),material:new Map()};let size=0;
 function view(i){if(maps.view.has(i))return maps.view.get(i);const v=j.bufferViews[i],start=v.byteOffset??0;invariant(start+v.byteLength<=bin.length,'View out of bounds');
  const offset=align(size);if(offset>size)chunks.push(Buffer.alloc(offset-size));chunks.push(bin.subarray(start,start+v.byteLength));size=offset+v.byteLength;
  const n=bufferViews.length;maps.view.set(i,n);bufferViews.push({...clone(v),buffer:0,byteOffset:offset});return n;}
 function accessor(i){if(maps.accessor.has(i))return maps.accessor.get(i);const a=clone(j.accessors[i]);a.bufferView=view(a.bufferView);const n=accessors.length;maps.accessor.set(i,n);accessors.push(a);return n;}
 function material(i){if(maps.material.has(i))return maps.material.get(i);const n=materials.length;maps.material.set(i,n);materials.push(clone(j.materials[i]));return n;}
 function mesh(i){if(maps.mesh.has(i))return maps.mesh.get(i);const m=clone(j.meshes[i]);for(const p of m.primitives){for(const k of Object.keys(p.attributes))p.attributes[k]=accessor(p.attributes[k]);if(p.indices!==undefined)p.indices=accessor(p.indices);if(p.material!==undefined)p.material=material(p.material);}
  const n=meshes.length;maps.mesh.set(i,n);meshes.push(m);return n;}
 for(const i of indices){const n=clone(j.nodes[i]);n.mesh=mesh(n.mesh);nodes.push(n);}
 const out={asset:clone(j.asset),scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,accessors,bufferViews,buffers:[{byteLength:size}]};if(materials.length)out.materials=materials;
 return encodeGLB(out,Buffer.concat(chunks,size));
}
export function nodeSignature({json:j,bin},index){
 const n=j.nodes[index],m=j.meshes[n.mesh];const a=i=>{const v=j.accessors[i],b=j.bufferViews[v.bufferView];const {bufferView,...meta}=v;const {byteOffset,buffer,...view}=b;return {meta,view,bytes:hash(bin.subarray(byteOffset??0,(byteOffset??0)+b.byteLength))};};
 return hash(JSON.stringify({name:n.name,matrix:n.matrix??identity,meshName:m.name??null,primitives:m.primitives.map(p=>({mode:p.mode??4,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,a(v)])),indices:p.indices===undefined?null:a(p.indices),material:p.material===undefined?null:j.materials[p.material]}))}));
}
function packageDefinitions(){
 const p=[{id:'shared-global',kind:'shared-architecture',dependencies:[]},...['ground','first','second'].map(f=>({id:'shared-'+f,kind:'shared-architecture',floor:f,dependencies:['shared-global']}))];
 p.push({id:'shared-exterior',kind:'shared-exterior-architecture',dependencies:['shared-global']});
 const shared=p.map(x=>x.id);
 p.push(...['ground','first','second'].map(f=>({id:'furniture-'+f+'-shared',kind:'unassigned-furniture',floor:f,dependencies:shared.slice()})));
 p.push({id:'exterior-furniture',kind:'exterior-furniture',dependencies:shared.slice()});
 p.push(...ROOM_IDS.map(id=>({id:'room-'+id,kind:'provisional-room-furniture',floor:STAGE1_PLAN_SKETCHES[id].floor,roomId:id,dependencies:[...shared,'furniture-'+STAGE1_PLAN_SKETCHES[id].floor+'-shared']})));
 return p.map(x=>({...x,assets:[],nodeCount:0,rawBytes:0,gzipBytes:0,bounds:null}));
}
export async function buildSpatialPackages(root='dist'){
 const base=path.resolve(root),house=path.join(base,'ifc','house'),sourcePath=path.join(house,'manifest.json');
 const sourceBytes=await fs.readFile(sourcePath),manifest=JSON.parse(sourceBytes),indexBytes=await fs.readFile(path.join(house,'source-elements.json')),elementIndex=JSON.parse(indexBytes);
 const packages=packageDefinitions(),byId=new Map(packages.map(p=>[p.id,p])),assets=[],coverage=[],seenLayers=new Set();
 const dir=path.join(house,'phase18-spatial');await fs.mkdir(dir,{recursive:true});
 for(const layer of manifest.layers){
  invariant(!seenLayers.has(layer.name)&&/^[A-Za-z0-9_.-]+$/.test(layer.name),'Invalid duplicate layer');seenLayers.add(layer.name);
  invariant(/^\/ifc\/house\/[A-Za-z0-9_.-]+\.glb$/.test(layer.glb),'Unsafe source path');
  const bytes=await fs.readFile(path.join(base,layer.glb.slice(1))),source=parseGLB(bytes);validateSource(source.json);
  const groups=new Map(),covered=new Set();let count=0,unindexed=0;
  for(const i of source.json.scenes[0].nodes){
   const n=source.json.nodes[i],bounds=nodeBounds(source.json,n),id=choosePackage(layer,bounds);
   invariant(byId.has(id),'Unknown package '+id);if(!groups.has(id))groups.set(id,[]);groups.get(id).push({i,bounds});if(!elementIndex[n.name])unindexed++;
  }
  for(const [id,items] of groups){
   const reused=items.length===source.json.nodes.length&&items.every((x,i)=>x.i===i);
   const fragment=reused?bytes:subsetGLB(source,items.map(x=>x.i)),parsed=parseGLB(fragment);let bounds=null;
   invariant(parsed.json.nodes.length===items.length,'Fragment node count mismatch');
   const nodes=items.map(({i,bounds:b},k)=>{invariant(!covered.has(i),'Duplicate source node');covered.add(i);
    invariant(nodeSignature(source,i)===nodeSignature(parsed,k),'Node content mismatch '+layer.name+' '+i);bounds=union(bounds,b);count++;
    return {sourceNode:i,guid:source.json.nodes[i].name,indexed:!!elementIndex[source.json.nodes[i].name]};});
   const digest=hash(fragment),name=layer.name+'--'+id+'--'+digest.slice(0,16)+'.glb';
   const rel=reused?layer.glb:'/ifc/house/phase18-spatial/'+name;
   let gzipPath=rel+'.gz',encoded,meshopt=null;
   if(reused&&layer.phase13Compression?.path){gzipPath=layer.phase13Compression.path;invariant(/^\/ifc\/house\/[A-Za-z0-9_.-]+\.glb\.[a-f0-9]{16}\.gz$/.test(gzipPath),'Unsafe gzip path');encoded=await fs.readFile(path.join(base,gzipPath.slice(1)));}
   else{encoded=gzipSync(fragment,{level:9});gzipPath='/ifc/house/phase18-spatial/'+name+'.gz';await fs.writeFile(path.join(dir,name+'.gz'),encoded);}
   invariant(gunzipSync(encoded).equals(fragment),'Gzip roundtrip failed');
   if(reused&&layer.phase13Meshopt?.path){const m=layer.phase13Meshopt;invariant(/^\/ifc\/house\/[A-Za-z0-9_.-]+\.glb\.[a-f0-9]{16}\.meshopt\.gz$/.test(m.path),'Unsafe meshopt path');const b=await fs.readFile(path.join(base,m.path.slice(1)));invariant(b.length===m.compressedBytes&&m.sha256===digest,'Meshopt source metadata mismatch');meshopt={...m,encodedSha256:hash(b)};}
   if(!reused)await fs.writeFile(path.join(dir,name),fragment);
   const asset={id:layer.name+'--'+id,packageId:id,sourceLayer:layer.name,sourceLayerMeta:{name:layer.name,level:layer.level,category:layer.category,part:layer.part},sourceSha256:hash(bytes),reusedOriginal:reused,
    path:rel,sha256:digest,rawBytes:fragment.length,gzip:{path:gzipPath,sha256:hash(encoded),bytes:encoded.length},meshopt,bounds,nodes};
   assets.push(asset);const p=byId.get(id);p.assets.push(asset.id);p.nodeCount+=nodes.length;p.rawBytes+=asset.rawBytes;p.gzipBytes+=asset.gzip.bytes;p.bounds=union(p.bounds,bounds);
  }
  invariant(count===source.json.nodes.length,'Source coverage mismatch '+layer.name);
  coverage.push({layer:layer.name,sourcePath:layer.glb,sourceSha256:hash(bytes),sourceNodes:count,unindexedNodes:unindexed,fragmentCount:groups.size});
 }
 let furnitureCatalog=null,file=null;
 try{file=await fs.readFile(path.join(base,'furniture','manifest.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(file){const catalog=JSON.parse(file);let variants=0;
  for(const a of catalog.assets)for(const v of Object.values(a.variants)){invariant(/^\/furniture\/[A-Za-z0-9_.-]+\.glb$/.test(v.path),'Unsafe furniture asset');const bytes=await fs.readFile(path.join(base,v.path.slice(1)));invariant(bytes.length===v.bytes&&hash(bytes)===v.sha256,'Furniture asset mismatch '+v.path);variants++;}
  furnitureCatalog={path:'/furniture/manifest.json',sha256:hash(file),bytes:file.length,assets:catalog.assets.length,variants,placement:'runtime procedural placement; not yet assigned to rooms'};
 }
 const out={schema:'autominds.spaces.spatial-packages.v1',furnitureCatalog,sourceManifestSha256:hash(sourceBytes),sourceElementIndexSha256:hash(indexBytes),
  coordinateSystem:'original IFC world XYZ metres',roomBoundaries:'provisional; not certified IFC rooms',activation:'offline-generated; legacy loader remains active',geometryPolicy:'lossless node/primitive/view preservation, structural nodes never room-owned',knownExclusions:manifest.missingOrFailed,
  packages,assets,coverage,totals:{sourceLayers:coverage.length,sourceNodes:coverage.reduce((n,x)=>n+x.sourceNodes,0),unindexedNodes:coverage.reduce((n,x)=>n+x.unindexedNodes,0),assets:assets.length,packages:packages.length,nonemptyPackages:packages.filter(x=>x.assets.length).length,reusedOriginalAssets:assets.filter(x=>x.reusedOriginal).length,splitAssets:assets.filter(x=>!x.reusedOriginal).length,rawBytes:assets.reduce((n,x)=>n+x.rawBytes,0),gzipBytes:assets.reduce((n,x)=>n+x.gzip.bytes,0),preferredBytes:assets.reduce((n,x)=>n+Math.min(x.rawBytes,x.gzip.bytes,x.meshopt?.compressedBytes??Infinity),0),newFragmentBytes:assets.filter(x=>!x.reusedOriginal).reduce((n,x)=>n+x.rawBytes+x.gzip.bytes,0)}};
 const json=Buffer.from(JSON.stringify(out,null,2)+'\n'),digest=hash(json);
 const filename='manifest.'+digest.slice(0,16)+'.json';await fs.writeFile(path.join(dir,filename),json);
 await fs.writeFile(path.join(dir,'index.json'),JSON.stringify({schema:out.schema,manifest:'/ifc/house/phase18-spatial/'+filename,sha256:digest,bytes:json.length},null,2)+'\n');
 console.log('PHASE18_SPATIAL_BUILD',JSON.stringify(out.totals));return out;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildSpatialPackages(process.argv[2]||'dist');
