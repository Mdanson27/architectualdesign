import * as THREE from 'three';
import {STAGE1_PLAN_SKETCHES,insidePolygon} from './stage1-plan-crosswalk.js';

// The graph is advisory. Known open-plan links are never used as blockers;
// missing/uncertain door, window, stair and balcony connectivity fails open.
export const OPEN_PLAN_LINKS=Object.freeze([['G-SITTING','G-STAIR'],['G-SITTING','G-DINING'],['G-DINING','G-KITCHEN']].map(Object.freeze));
export function roomVisibilityContext({x,z,floor,portals=[]}={}){
 const room=Object.entries(STAGE1_PLAN_SKETCHES).find(([,r])=>r.floor===floor&&insidePolygon([x,z],r.vertices))?.[0]??null;
 const reachable=new Set(room?[room]:[]),edges=[...OPEN_PLAN_LINKS,...portals.filter(p=>p?.open===true&&typeof p.from==='string'&&typeof p.to==='string').map(p=>[p.from,p.to])];
 for(let i=0;i<edges.length+1;i++)for(const [a,b] of edges){if(reachable.has(a))reachable.add(b);if(reachable.has(b))reachable.add(a);}
 return {room,floor,knownOpenRooms:[...reachable],unknownConnectivity:'retain-visible',graphComplete:false};
}
const EPS=.0001;
const triCount=g=>(g?.index?.count??g?.attributes?.position?.count??0)/3;
const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
function safeMesh(o){
 const g=o?.geometry,m=o?.material;
 return !!(o?.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.isBatchedMesh&&!o.children.length&&g?.isBufferGeometry&&g.attributes.position?.itemSize===3&&!g.attributes.position.isInterleavedBufferAttribute&&!Object.keys(g.morphAttributes??{}).length&&!o.morphTargetInfluences&&!Array.isArray(m)&&m?.visible&&m.depthTest&&m.depthWrite&&m.colorWrite&&!m.transparent&&m.opacity===1&&m.alphaTest===0&&!m.alphaHash&&!m.wireframe&&!m.displacementMap&&!m.clippingPlanes?.length&&!m.polygonOffset&&!m.stencilWrite&&m.blending===THREE.NormalBlending&&m.depthFunc===THREE.LessEqualDepth&&g.drawRange.start===0&&g.drawRange.count>=(g.index?.count??g.attributes.position.count)&&o.onBeforeRender===THREE.Object3D.prototype.onBeforeRender&&o.onAfterRender===THREE.Object3D.prototype.onAfterRender&&m.onBeforeCompile===THREE.Material.prototype.onBeforeCompile&&(m.isMeshStandardMaterial||m.isMeshBasicMaterial)&&o.matrixWorld.determinant()>0);
}
const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
function inside(t,p){const sign=t.area>0?1:-1;return sign*cross(t.a,t.b,p)>EPS&&sign*cross(t.b,t.c,p)>EPS&&sign*cross(t.c,t.a,p)>EPS;}
export function occludesProjectedBounds(t,b){
 if(!t||!b||t.farDepth+.025>=b.nearDepth)return false;
 return inside(t,{x:b.minX,y:b.minY})&&inside(t,{x:b.minX,y:b.maxY})&&inside(t,{x:b.maxX,y:b.minY})&&inside(t,{x:b.maxX,y:b.maxY});
}
// Single-triangle coverage is deliberately conservative; no bounding-box wall
// occluders or approximate room masks. Real gaps and shader-cut walls fail open.
export function createVisibilityPass({occluders=[],candidates=[],maxTriangles=256,maxCandidates=600,gridSize=8,maxWorkMs=5,now=()=>performance.now()}={}){
 const occluderSet=new Set(occluders),cache=new WeakMap(),boxCache=new WeakMap(),frustum=new THREE.Frustum(),viewProjection=new THREE.Matrix4();
 const v=new THREE.Vector3(),ndc=new THREE.Vector3(),worldBox=new THREE.Box3();
 const stats={frames:0,eligibleOccluders:0,projectedOccluders:0,tested:0,frustumHidden:0,occluded:0,trianglesOmitted:0,bypassed:false};
 function localBox(g){const pos=g.attributes.position,old=boxCache.get(g);if(old?.pos===pos&&old.version===pos.version)return old.box;
  const box=new THREE.Box3().setFromBufferAttribute(pos);boxCache.set(g,{pos,version:pos.version,box});return box;}
 function triangles(g){
  const p=g.attributes.position,idx=g.index,old=cache.get(g);
  if(old?.p===p&&old.pv===p.version&&old.idx===idx&&old.iv===idx?.version)return old.tris;
  const arr=[],a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3();
  // Only small wall meshes; complex/dynamic geometry is not an occluder.
  if(triCount(g)>3000)return [];
  const count=idx?.count??p.count;
  for(let i=0;i+2<count;i+=3){
   a.fromBufferAttribute(p,idx?idx.getX(i):i);b.fromBufferAttribute(p,idx?idx.getX(i+1):i+1);c.fromBufferAttribute(p,idx?idx.getX(i+2):i+2);
   const area=ab.subVectors(b,a).cross(ac.subVectors(c,a)).lengthSq();if(area>.04)arr.push({a:a.clone(),b:b.clone(),c:c.clone(),area});
  }
  arr.sort((a,b)=>b.area-a.area);const tris=arr.slice(0,32);cache.set(g,{p,pv:p.version,idx,iv:idx?.version,tris});return tris;
 }
 function point(p,camera){v.copy(p).applyMatrix4(camera.matrixWorldInverse);const depth=-v.z;
  if(depth<=camera.near+.025||depth>=camera.far-.025)return null;
  ndc.copy(p).applyMatrix4(viewProjection);if(!Number.isFinite(ndc.x)||!Number.isFinite(ndc.y))return null;
  return {x:ndc.x,y:ndc.y,depth};
 }
 function projectedBounds(box,camera){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,nearDepth=Infinity;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
   const p=point(new THREE.Vector3(x,y,z),camera);if(!p)return null;minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);nearDepth=Math.min(nearDepth,p.depth);}
  return {minX,minY,maxX,maxY,nearDepth};
 }
 function run({scene,camera,renderer,render,enabled=true,roomContext=null}){
  Object.assign(stats,{eligibleOccluders:0,projectedOccluders:0,tested:0,frustumHidden:0,occluded:0,trianglesOmitted:0,bypassed:false,roomContext,budgetReached:false,workMs:0});
  if(!enabled||!camera?.isPerspectiveCamera&&!camera?.isOrthographicCamera||renderer?.shadowMap?.enabled||renderer?.clippingPlanes?.length||renderer?.xr?.isPresenting||scene.overrideMaterial){stats.bypassed=true;return render();}
  stats.frames++;const started=now(),projectionDeadline=started+maxWorkMs*.55,deadline=started+maxWorkMs;
  const expired=limit=>{if(now()<limit)return false;stats.budgetReached=true;return true;};
  scene.updateMatrixWorld();camera.updateWorldMatrix(true,false);
  viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(viewProjection,camera.coordinateSystem);
  const projected=[];
  for(const o of occluders){
   if(expired(projectionDeadline))break;
   if(!visible(o)||!safeMesh(o)||!camera.layers.test(o.layers))continue;
   worldBox.copy(localBox(o.geometry)).applyMatrix4(o.matrixWorld);if(!frustum.intersectsBox(worldBox))continue;stats.eligibleOccluders++;
   for(const t of triangles(o.geometry)){
    if(expired(projectionDeadline))break;
    const a=point(t.a.clone().applyMatrix4(o.matrixWorld),camera),b=point(t.b.clone().applyMatrix4(o.matrixWorld),camera),c=point(t.c.clone().applyMatrix4(o.matrixWorld),camera);if(!a||!b||!c)continue;
    const area=cross(a,b,c);if(Math.abs(area)<.002||o.material.side===THREE.FrontSide&&area<=0||o.material.side===THREE.BackSide&&area>=0)continue;
    const minX=Math.min(a.x,b.x,c.x),maxX=Math.max(a.x,b.x,c.x),minY=Math.min(a.y,b.y,c.y),maxY=Math.max(a.y,b.y,c.y);
    if(maxX<-1||minX>1||maxY<-1||minY>1)continue;
    projected.push({a,b,c,area,minX,maxX,minY,maxY,farDepth:Math.max(a.depth,b.depth,c.depth)});
   }
  }
  projected.sort((a,b)=>Math.abs(b.area)-Math.abs(a.area));projected.length=Math.min(projected.length,maxTriangles);stats.projectedOccluders=projected.length;
  const tiles=Array.from({length:gridSize*gridSize},()=>[]),cell=x=>Math.max(0,Math.min(gridSize-1,Math.floor((x+1)*.5*gridSize)));
  for(const t of projected)for(let x=cell(t.minX);x<=cell(t.maxX);x++)for(let y=cell(t.minY);y<=cell(t.maxY);y++)tiles[y*gridSize+x].push(t);
  const hidden=[];
  try{
   for(const o of candidates){
    if(stats.tested>=maxCandidates||expired(deadline))break;
    if(!visible(o)||!safeMesh(o)||!camera.layers.test(o.layers)||!o.frustumCulled||occluderSet.has(o))continue;stats.tested++;
    worldBox.copy(localBox(o.geometry)).applyMatrix4(o.matrixWorld);
    let hide=!frustum.intersectsBox(worldBox);
    if(hide)stats.frustumHidden++;
    else{const b=projectedBounds(worldBox,camera);if(b&&tiles[cell((b.minY+b.maxY)*.5)*gridSize+cell((b.minX+b.maxX)*.5)].some(t=>occludesProjectedBounds(t,b))){hide=true;stats.occluded++;}}
    if(hide){hidden.push(o);o.visible=false;stats.trianglesOmitted+=triCount(o.geometry);}
   }
   stats.workMs=now()-started;return render();
  }finally{for(const o of hidden)o.visible=true;}
 }
 return {run,status:()=>({...stats,method:'conservative exact projected triangle coverage; no room/floor-only hiding',maxWorkMs,actualDrawSavings:null})};
}
