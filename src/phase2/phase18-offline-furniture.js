import * as THREE from 'three';
// Exact authored geometry templates, with caller-owned copies on every use.
// No global material sharing: callers can safely mutate their own materials.
const templates=new Map();
const counts={hits:0,misses:0,loaded:0,bytes:0};
const types={Float32Array,Uint16Array,Uint32Array,Uint8Array,Int16Array,Int8Array,Int32Array};
const align=n=>(n+3)&~3;
export function encodeFurnitureTemplate(root,materials){
 const parts=[],meshes=[];let size=0;
 function array(a){if(!a||!types[a.constructor.name])throw Error('Unsupported array');
  const offset=align(size);if(offset>size)parts.push(new Uint8Array(offset-size));
  const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);parts.push(bytes);size=offset+bytes.length;
  return {type:a.constructor.name,offset,length:a.length};}
 function attribute(a){if(a.isInterleavedBufferAttribute)throw Error('Unsupported interleaved geometry');return {...array(a.array),itemSize:a.itemSize,normalized:a.normalized};}
 for(const o of root.children){
  if(!o.isMesh||o.children.length||Array.isArray(o.material)||!o.matrix.equals(new THREE.Matrix4()))throw Error('Unexpected template hierarchy');
  const key=Object.keys(materials).find(k=>materials[k]===o.material)??Object.keys(materials).find(k=>materials[k].name===o.material.name);
  if(!key)throw Error('Unknown template material '+o.material.name);
  const g=o.geometry;meshes.push({name:o.name,userData:o.userData,materialKey:key,cloneMaterial:materials[key]!==o.material,side:o.material.side,
   attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,attribute(a)])),index:g.index?attribute(g.index):null,
   groups:g.groups,drawRange:{start:g.drawRange.start,count:Number.isFinite(g.drawRange.count)?g.drawRange.count:null}});
 }
 const meta=new TextEncoder().encode(JSON.stringify({schema:'autominds.furniture-template.v1',name:root.name,userData:root.userData,meshes})),start=align(4+meta.length);
 const result=new Uint8Array(start+size);new DataView(result.buffer).setUint32(0,meta.length,true);result.set(meta,4);
 let pos=start;for(const p of parts){result.set(p,pos);pos+=p.length;}return result;
}
export function decodeFurnitureTemplate(data){
 const b=data instanceof Uint8Array?data:new Uint8Array(data);if(b.length<4)throw Error('Short template');
 const n=new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(0,true);if(n> b.length-4)throw Error('Invalid template header');
 const meta=JSON.parse(new TextDecoder().decode(b.subarray(4,4+n))),start=align(4+n);
 if(meta.schema!=='autominds.furniture-template.v1'||!Array.isArray(meta.meshes))throw Error('Invalid template schema');
 function validate(a){const C=types[a.type];if(!C||!Number.isInteger(a.offset)||a.offset<0||a.offset%4||!Number.isInteger(a.length)||a.length<1||!Number.isInteger(a.itemSize)||a.itemSize<1||a.length%a.itemSize||start+a.offset+a.length*C.BYTES_PER_ELEMENT>b.length)throw Error('Invalid template attribute');}
 for(const m of meta.meshes){for(const a of Object.values(m.attributes))validate(a);if(m.index)validate(m.index);}
 return {meta,bytes:b,start};
}
export function instantiateFurnitureTemplate(template,materials){
 const {meta,bytes,start}=template,root=new THREE.Group();root.name=meta.name;root.userData=structuredClone(meta.userData);
 function attr(a){const C=types[a.type],src=bytes.subarray(start+a.offset,start+a.offset+a.length*C.BYTES_PER_ELEMENT);
  const copy=new Uint8Array(src.length);copy.set(src);return new THREE.BufferAttribute(new C(copy.buffer),a.itemSize,a.normalized);}
 for(const m of meta.meshes){
  let mat=materials[m.materialKey];if(!mat)throw Error('Template material missing '+m.materialKey);
  if(m.cloneMaterial){mat=mat.clone();mat.side=m.side;}
  const g=new THREE.BufferGeometry();for(const [k,a] of Object.entries(m.attributes))g.setAttribute(k,attr(a));if(m.index)g.setIndex(attr(m.index));
  for(const group of m.groups)g.addGroup(group.start,group.count,group.materialIndex);g.setDrawRange(m.drawRange.start,m.drawRange.count??Infinity);
  g.computeBoundingBox();g.computeBoundingSphere();const o=new THREE.Mesh(g,mat);o.name=m.name;o.userData=structuredClone(m.userData);root.add(o);
 }
 root.updateMatrixWorld(true);return root;
}
export function getOfflineFurniture(id,detail,materials){
 const entry=templates.get(id+':'+detail);if(!entry){counts.misses++;return null;}
 // Only accept matching material side semantics for non-cloned materials.
 if(entry.meta.meshes.some(m=>!materials[m.materialKey]||(!m.cloneMaterial&&materials[m.materialKey].side!==m.side))){counts.misses++;return null;}
 const obj=instantiateFurnitureTemplate(entry,materials);counts.hits++;return obj;
}
export function offlineFurnitureStatus(){return {...counts,templates:templates.size};}
export function clearOfflineFurniture(){templates.clear();counts.bytes=0;}
export async function preloadOfflineFurniture({assetURL,ids,fetcher=globalThis.fetch,maxBytes=2000000}){
 const report={loaded:0,failed:0,skipped:0,bytes:0};try{
  const response=await fetcher(assetURL('/phase18-offline/furniture-index.json'));if(!response.ok)throw Error('Offline furniture index unavailable');
  const index=await response.json();if(index.schema!=='autominds.furniture-templates.v1')throw Error('Unsupported furniture index');
  for(const id of ids){const v=index.assets.find(x=>x.id===id&&x.detail==='high');
   if(!v||v.bytes+report.bytes>maxBytes){report.skipped++;continue;}
   if(!/^\/phase18-offline\/[a-z0-9-]+\.high\.[a-f0-9]{16}\.bin$/.test(v.path)){report.failed++;continue;}
   try{const res=await fetcher(assetURL(v.path));if(!res.ok)throw Error('Template request failed');
    const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.length!==v.bytes)throw Error('Template size mismatch');
    if(!globalThis.crypto?.subtle)throw Error('Template integrity verification unavailable');
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(digest!==v.sha256)throw Error('Template hash mismatch');
    const t=decodeFurnitureTemplate(bytes);if(t.meta.userData.assetId!==id||t.meta.userData.detail!=='high')throw Error('Template identity mismatch');
    const key=id+':high';if(!templates.has(key)){templates.set(key,t);counts.loaded++;counts.bytes+=bytes.length;}report.loaded++;report.bytes+=bytes.length;
   }catch{report.failed++;}
  }
 }catch{report.failed++;}
 return report;
}
