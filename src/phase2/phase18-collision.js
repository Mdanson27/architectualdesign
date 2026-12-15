import * as THREE from 'three';
// Exact collision-only triangle hierarchy. It borrows immutable source
// position/index arrays, never substitutes an approximate solid for a doorway.
const TRI_MIN=128,TRI_MAX=8000,LEAF=12;
const triangleCount=g=>(g.index?.count??g.attributes.position?.count??0)/3;
function eligible(o){
 const g=o.geometry,m=o.material,p=g?.attributes?.position;
 return !!(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.isBatchedMesh&&o.raycast===THREE.Mesh.prototype.raycast&&g?.isBufferGeometry&&p?.itemSize===3&&!p.isInterleavedBufferAttribute&&!p.isGLBufferAttribute&&!o.morphTargetInfluences&&!Object.keys(g.morphAttributes??{}).length&&!Array.isArray(m)&&m&&[THREE.FrontSide,THREE.BackSide,THREE.DoubleSide].includes(m.side)&&g.drawRange.start===0&&g.drawRange.count>=(g.index?.count??p.count)&&Number.isInteger(triangleCount(g))&&o.matrixWorld.determinant()!==0);
}
export function buildCollisionTree(g){
 const p=g.attributes.position,idx=g.index,n=triangleCount(g);if(!Number.isInteger(n)||n<1||n>TRI_MAX)throw Error('Unsupported collision triangle count');
 const ids=new Uint32Array(n),bounds=new Float32Array(n*6),centres=new Float32Array(n*3),v=new THREE.Vector3(),nodes=[];
 // Float32 bounds are exact for Float32 position attributes; other formats
 // are rejected by the caller. No new copy of the original vertices.
 for(let t=0;t<n;t++){ids[t]=t;const j=t*6;bounds[j]=bounds[j+1]=bounds[j+2]=Infinity;bounds[j+3]=bounds[j+4]=bounds[j+5]=-Infinity;
  for(let k=0;k<3;k++){v.fromBufferAttribute(p,idx?idx.getX(t*3+k):t*3+k);
   for(let d=0;d<3;d++){const q=v.getComponent(d);if(!Number.isFinite(q))throw Error('Nonfinite triangle');bounds[j+d]=Math.min(bounds[j+d],q);bounds[j+3+d]=Math.max(bounds[j+3+d],q);}}
  for(let d=0;d<3;d++)centres[t*3+d]=(bounds[j+d]+bounds[j+3+d])*.5;
 }
 function node(start,end){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=start;i<end;i++)for(let d=0;d<3;d++){min[d]=Math.min(min[d],bounds[ids[i]*6+d]);max[d]=Math.max(max[d],bounds[ids[i]*6+3+d]);}
  const j=nodes.length;nodes.push({min,max,start,end,left:-1,right:-1});
  if(end-start>LEAF){let axis=0;for(let d=1;d<3;d++)if(max[d]-min[d]>max[axis]-min[axis])axis=d;
   ids.subarray(start,end).sort((a,b)=>centres[a*3+axis]-centres[b*3+axis]||a-b);const mid=(start+end)>>1;nodes[j].left=node(start,mid);nodes[j].right=node(mid,end);}
  return j;
 }
 node(0,n);const boxes=new Float32Array(nodes.length*6),links=new Int32Array(nodes.length*4);
 nodes.forEach((v,i)=>{boxes.set([...v.min,...v.max],i*6);links.set([v.left,v.right,v.start,v.end],i*4);});
 return {ids,boxes,links,bytes:ids.byteLength+boxes.byteLength+links.byteLength,p,idx,pVersion:p.version,iVersion:idx?.version};
}
function treeValid(t,g){return t.p===g.attributes.position&&t.idx===g.index&&t.pVersion===t.p.version&&t.iVersion===t.idx?.version;}
export function createCollisionRaycaster({sourceMeshes=[],enabled=true,maxIndexBytes=8*1024*1024,now=()=>performance.now(),buildCooldownMs=50}={}){
 const source=new Set(sourceMeshes),trees=new Map();let bytes=0,nextBuild=0;
 const stats={queries:0,acceleratedMeshes:0,nativeMeshes:0,triangleTests:0,treeNodes:0,builds:0,buildFailures:0,buildMs:0};
 const inverse=new THREE.Matrix4(),ray=new THREE.Ray(),box=new THREE.Box3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),point=new THREE.Vector3(),world=new THREE.Vector3();
 function get(o){const g=o.geometry,old=trees.get(g);if(old&&treeValid(old,g))return old;
  if(old){trees.delete(g);bytes-=old.bytes;}
  const n=triangleCount(g);if(n<TRI_MIN||n>TRI_MAX||!(g.attributes.position.array instanceof Float32Array)||g.attributes.position.normalized||g.index?.normalized||bytes+n*16>maxIndexBytes||now()<nextBuild)return null;
  const start=now();try{const t=buildCollisionTree(g);if(bytes+t.bytes>maxIndexBytes)return null;trees.set(g,t);bytes+=t.bytes;stats.builds++;return t;}catch{stats.buildFailures++;return null;}finally{const end=now();stats.buildMs+=end-start;nextBuild=end+buildCooldownMs;}
 }
 function intersect(o,t,cast,hits){
  inverse.copy(o.matrixWorld).invert();ray.copy(cast.ray).applyMatrix4(inverse);const stack=[0],found=[];
  while(stack.length){const j=stack.pop(),k=j*6,l=j*4;stats.treeNodes++;box.min.fromArray(t.boxes,k);box.max.fromArray(t.boxes,k+3);if(!ray.intersectsBox(box))continue;
   const left=t.links[l];if(left>=0){stack.push(t.links[l+1],left);continue;}
   for(let i=t.links[l+2];i<t.links[l+3];i++){const faceIndex=t.ids[i],at=faceIndex*3,ia=t.idx?t.idx.getX(at):at,ib=t.idx?t.idx.getX(at+1):at+1,ic=t.idx?t.idx.getX(at+2):at+2;
    a.fromBufferAttribute(t.p,ia);b.fromBufferAttribute(t.p,ib);c.fromBufferAttribute(t.p,ic);stats.triangleTests++;
    const side=o.material.side,hit=side===THREE.BackSide?ray.intersectTriangle(c,b,a,true,point):ray.intersectTriangle(a,b,c,side===THREE.FrontSide,point);
    if(!hit)continue;world.copy(point).applyMatrix4(o.matrixWorld);const distance=cast.ray.origin.distanceTo(world);
    if(distance<cast.near||distance>cast.far)continue;
    const normal=THREE.Triangle.getNormal(a,b,c,new THREE.Vector3());
    found.push({distance,point:world.clone(),object:o,face:{a:ia,b:ib,c:ic,normal,materialIndex:0},faceIndex});
   }
  }
  found.sort((a,b)=>a.faceIndex-b.faceIndex);hits.push(...found);
 }
 function query(cast,meshes){stats.queries++;if(!enabled)return cast.intersectObjects(meshes,false);const hits=[];
  for(const o of meshes){if(!cast.layers.test(o.layers))continue;
   const t=source.has(o)&&eligible(o)?get(o):null;
   if(t){stats.acceleratedMeshes++;intersect(o,t,cast,hits);}else{stats.nativeMeshes++;o.raycast(cast,hits);}
  }
  return hits.sort((a,b)=>a.distance-b.distance);
 }
 return {query,clear(){trees.clear();source.clear();bytes=0;},status:()=>({...stats,indexBytes:bytes,indexedGeometries:trees.size,maxIndexBytes,sourceMeshes:source.size,sourceVerticesRetained:true,exactTriangles:true,scope:'ground and obstacle rays; hit fields limited to object/point/distance/face/faceIndex'})};
}
