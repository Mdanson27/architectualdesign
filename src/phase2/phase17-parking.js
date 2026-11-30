import * as THREE from 'three';

// The reference has a single bowed fabric sheet and two rear-mounted,
// cantilevered arms. All steel below roof level stays outside the bay sides.
export function buildParkingShade({grounds,bays,base,make,register,materials}){
 const left=bays.x0-.20,right=bays.x1+.20,rear=bays.z0-.22,depth=5.46;
 const p=(x,t)=>new THREE.Vector3(x,base+2.82+.24*t+.48*Math.sin(Math.PI*t),rear+t*depth);
 const steel=materials.canopySteel,fabric=materials.canopyFabric;
 const beam=(name,points,r,curved=false)=>{
  const path=curved?new THREE.CatmullRomCurve3(points):new THREE.LineCurve3(points[0],points.at(-1));
  return make(grounds,name,new THREE.TubeGeometry(path,curved?18:1,r,10,false),steel,0,0,0);
 };
 const verts=[],indices=[];
 for(let i=0;i<=24;i++){
  const t=i/24;
  for(const x of [left,right])verts.push(...p(x,t).toArray());
  if(i){const a=2*i-2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
 }
 const sheet=new THREE.BufferGeometry();
 sheet.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
 sheet.setIndex(indices);sheet.computeVertexNormals();
 const roof=make(grounds,'SAND_TENSILE_PARKING_COVER',sheet,fabric,0,0,0);
 roof.castShadow=true;
 for(const x of [left,right]){
  const post=make(grounds,'PARKING_SHADE_REAR_MAST',new THREE.CylinderGeometry(.065,.087,2.99,14),steel,x,base+1.495,rear);
  register(post,x,rear,.13);
  make(grounds,'PARKING_SHADE_FOOTPLATE',new THREE.BoxGeometry(.25,.035,.25),steel,x,base+.025,rear);
  beam('CANOPY_ARCH_EDGE',Array.from({length:9},(_,i)=>p(x,i/8)),.038,true);
  const pivot=new THREE.Vector3(x,base+2.36,rear+depth*.32);
  const mid=new THREE.Vector3(x,base+2.83,rear+depth*.62);
  beam('CANOPY_SWEPT_ARM',[new THREE.Vector3(x,base+.18,rear),pivot,mid,p(x,1)],.05,true);
  beam('CANOPY_BACK_STAY',[p(x,0),pivot],.033);
  beam('CANOPY_FRONT_STAY',[mid,p(x,.62)],.028);
 }
 for(const t of [0,1])beam('CANOPY_HEM_RAIL',[p(left,t),p(right,t)],.032);
 return {coveredParkingBays:3,canopyMasts:2,canopyDepthMetres:depth,
  supportCenters:[[left,rear],[right,rear]],bayBounds:{...bays}};
}
