import {fitPowderTile} from './powder-room.js';
import * as THREE from 'three';
import {fitSuiteBath,SUITE_FIXTURE_GUID} from './clara-master-bath.js';
import {installPlanToilet,planToiletSeat} from './plan-toilets.js';
import {fittedAsset} from './phase14abc-integration.js';
import {PHASE19_VANITY_MOUNTS,PHASE19_SHOWERS} from './phase19-wet-layout.js';

// These 200 mm horizontal proxy sheets span wet rooms at eye height.
// Both S1 floor plans place fixtures and circulation through this volume.
// Only their display is suppressed. Original IFC records remain in the audit.
export const WET_ROOM_DISPLAY_SHEETS=new Set([
 '14mxDQNZD9iA7eZI8OD1Yx',
 '2MOxss6HHDZRElBawLs_aT',
 '2N9IoiqVv2WAo16yD8xheX',
 '0jUTu$c6zAHAmmpqjm25UU',
 '2ipNfis1fEOhG2Z0KyyVea',
 '1bZ2qMU_z4BeryV3QZRr6q',
 '3othjsVOv1QvSMYX4NPQjs',
 '39iWACOov3GvfWVXVqq__8',
 '2FvX7TJnn5yuvJyMauSGJI',
 '1$NRW9QoX48B0TtU2d$VWd',
 '2N6WTEVdb3zuVGEsv$0IPR',
 '3JyxwrWknAUguceZkqxa_W',
 '30CSXU6iT0$9VnTNMd5wL4',
]);

// S1 clear inside faces registered to the IFC wall boxes. Local -Z points
// away from the mounting wall. These coordinates describe proposed joinery.
const MOUNTS={
 'G-POWDER-WC':[106.97,-8.715,0,.68],
 'G-MAID-WC-SH':[110.067,-10.70,Math.PI/2,.64],
 'G-BEDROOM-WC-SH':[113.12,-11.224,0,.79],
 'F-BEDROOM-WC':[106.98,-.166,0,.76],
 'F-BEDROOM-2-WC':[106.95,-8.715,0,.72],
 'F-MASTER-BATH':[112.432,-12.54,-Math.PI/2,1.04],
 ...PHASE19_VANITY_MOUNTS
};
export function installWetFittings({zone,group,origin,records,actualFloor,materials,colliders}){
 const mount=MOUNTS[zone.id];if(!mount)return null;
 const [x,z,yaw,w]=mount;
 const front=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 const datum=actualFloor(x+front.x*.28,z+front.z*.28,zone.level);
 if(datum===null)return null;
 const local=new THREE.Vector3(x-origin.x,datum+1.05,z-origin.z);
 const supported=records.some(r=>r.category==='walls'&&r.layer?.level===zone.level&&r.box&&r.box.distanceToPoint(local)<.036);
 if(!supported)return null;
 const mountGroup=new THREE.Group();mountGroup.position.set(x-origin.x,datum,z-origin.z);
 mountGroup.rotation.y=yaw;group.add(mountGroup);
 function mark(m,part){m.name='STAGE6_'+part;m.userData={stage6:true,part,zoneId:zone.id,clientApproved:false,collidable:false};}
 function asset(name,min,max){
  const a=fittedAsset(name,min,max);a.traverse(m=>{if(m.isMesh)mark(m,m.userData.component);});mountGroup.add(a);return a;
 }
 function blocker(node,mesh){
  node.updateWorldMatrix(true,true);
  colliders.push({mesh,box:new THREE.Box3().setFromObject(node),category:'furniture',layer:{level:zone.level,name:zone.id}});
 }
 const master=zone.id==='F-MASTER-BATH';
 const powder=zone.id==='G-POWDER-WC';
 if(powder)fitPowderTile({group,records,origin,datum,mark});
 const powderGreen=powder?new THREE.MeshStandardMaterial({color:0x596044,roughness:.66}):null;
 const stations=master?[-.414,.414]:[0];
 for(const station of stations){
 const width=master?.827:w;
 const cabinet=asset('floating-vanity',[station-width/2,.37,-.405],[station+width/2,.845,-.01]);
 for(const child of cabinet.children)if(child.userData.part==='drawer-front'||(powder&&['concealed-vanity-storage','vanity-side-storage','vanity-rear-service-panel'].includes(child.userData.part)))child.material=powderGreen??materials.walnut;
 blocker(cabinet,cabinet.children[0]);
 asset('wall-mount-faucet',[station-.134,.94,-.232],[station+.134,1.095,-.012]);
 }
 const radius=master?.55:Math.min(.325,(w-.04)/2);
 function mirror(tag,r,mat,depth){
  const profile=new THREE.Shape();
  if(master||powder){
   profile.moveTo(-r,-.40);profile.lineTo(r,-.40);profile.lineTo(r,.06);profile.absarc(0,.06,r,0,Math.PI,false);profile.closePath();
  }else profile.absellipse(0,0,r,.405*(r/radius),0,Math.PI*2,false,0);
  const mesh=new THREE.Mesh(new THREE.ShapeGeometry(profile,32),mat);mark(mesh,tag);
  mesh.position.set(0,1.61,depth);mesh.rotation.y=Math.PI;mountGroup.add(mesh);
 }
 mirror('BRUSHED_MIRROR_RIM',radius,materials.brass,-.032);
 mirror('SERVICE_MIRROR',radius-.010,materials.mirror,-.034);

 const sx=master?.79:w*.35;
 const pendant=new THREE.Mesh(new THREE.CylinderGeometry(.044,.049,.159,20),materials.led);
 mark(pendant,'OPAL_VANITY_PENDANT');pendant.position.set(sx,1.69,-.12);mountGroup.add(pendant);
 const cord=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.64,8),materials.brass);
 mark(cord,'PENDANT_STEM');cord.position.set(sx,2.09,-.12);mountGroup.add(cord);
 const arm=new THREE.Mesh(new THREE.BoxGeometry(.018,.018,.13),materials.brass);
 mark(arm,'PENDANT_WALL_ARM');arm.position.set(sx,2.408,-.061);mountGroup.add(arm);
 for(const [i,height] of [.103,.14].entries()){
  const bottle=new THREE.Mesh(new THREE.CylinderGeometry(.023,.024,height,16),materials.amber);
  mark(bottle,'AMBER_SOAP_BOTTLE');bottle.position.set((master?.69:w*.35)-i*.059,.846+height/2,-.11);mountGroup.add(bottle);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(.031,.018,.014),materials.bronze);mark(cap,'PUMP_TOP');
  cap.position.copy(bottle.position);cap.position.y+=height/2+.009;mountGroup.add(cap);
 }
 const light=new THREE.PointLight(0xffedd7,0,2.2,2);light.position.set(0,1.80,-.21);mountGroup.add(light);
 let screen=null;
 const suiteSource=master&&records.find(r=>r.mesh?.userData.ifc?.guid===SUITE_FIXTURE_GUID);
 if(suiteSource&&actualFloor(114.74,-13.08,zone.level)!==null){
  screen=fitSuiteBath({group,origin,datum,materials,mark,blocker});
  suiteSource.mesh.userData.suiteFittingReplaced=true;
  // Obsolete FU-013 basin and FU-014 mirror in the L-shaped north return.
  for(const r of records)if(['2GTplVEPT4lhj30qVaLl23','3Fg7pWXjHCBBO1_vUwuve2'].includes(r.mesh.userData.ifc?.guid))r.mesh.userData.suiteFittingReplaced=true;
 }
 const revisedShower=PHASE19_SHOWERS[zone.id];
 const showerPlan=revisedShower??(zone.id==='G-BEDROOM-WC-SH'?{
  mount:[114.195,-13.17,Math.PI/2],partition:[113.92,-12.86,.58,.015],solid:false
 }:null);
 if(showerPlan){
  const [wallX,wallZ,wallYaw]=showerPlan.mount;
  const [sx,sz,sw,sd]=showerPlan.partition;
  const floorOK=Number.isFinite(actualFloor(sx,sz,zone.level))&&
   Number.isFinite(actualFloor(wallX-Math.sin(wallYaw)*.22,wallZ-Math.cos(wallYaw)*.22,zone.level));
  const showerWall=new THREE.Vector3(wallX-origin.x,datum+1.05,wallZ-origin.z);
  const wallOK=!revisedShower||records.some(r=>r.category==='walls'&&
   r.layer?.level===zone.level&&r.box?.distanceToPoint(showerWall)<.036);
  if(floorOK&&wallOK){
   const solid=showerPlan.solid;
   screen=new THREE.Mesh(new THREE.BoxGeometry(sw,1.93,sd),solid?materials.concrete:materials.screen);
   mark(screen,solid?'MAID_CONCRETE_SHOWER_RETURN':'CLEAR_SHOWER_RETURN');
   screen.position.set(sx-origin.x,datum+.965,sz-origin.z);group.add(screen);blocker(screen,screen);
   const shower=new THREE.Group();group.add(shower);
   shower.position.set(wallX-origin.x,datum,wallZ-origin.z);shower.rotation.y=wallYaw;
   const hardware=fittedAsset('shower-set',[-.14,.92,-.27],[.14,2.05,-.01]);
   hardware.traverse(m=>{if(m.isMesh)mark(m,m.userData.component)});shower.add(hardware);
  }
 }
 // The towel rail mounts on the joinery front and fits within its width.
 if(!master){
  const mat=new THREE.Mesh(new THREE.BoxGeometry(w*.76,.009,.34),materials.linenMat);
  mark(mat,'WOVEN_BATH_MAT');mat.position.set(0,.031,-.65);mountGroup.add(mat);
  const railY=.66,railZ=-.446;
  const rail=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,w*.55,12),materials.brass);
  mark(rail,'BRASS_TOWEL_RAIL');rail.rotation.z=Math.PI/2;rail.position.set(0,railY,railZ);mountGroup.add(rail);
  for(const sx of [-w*.255,w*.255]){
   const pin=new THREE.Mesh(new THREE.BoxGeometry(.017,.017,.048),materials.brass);
   mark(pin,'TOWEL_RAIL_MOUNT');pin.position.set(sx,railY,railZ+.019);mountGroup.add(pin);
  }
  const towel=new THREE.Mesh(new THREE.BoxGeometry(w*.24,.20,.021),materials.ivory);
  mark(towel,'FOLDED_HAND_TOWEL');towel.position.set(0,railY-.091,railZ-.011);mountGroup.add(towel);
 }
 const toilet=installPlanToilet({zone,group,origin,actualFloor,materials,mark,blocker});
 return {toilet,light,screen:screen?.name||null,mount:[x,z],width:master?1.654:w,stations:stations.length,toiletMount:toilet?[...planToiletSeat(zone.id)]:null,showerMount:screen&&showerPlan?[...showerPlan.mount]:null};
}

