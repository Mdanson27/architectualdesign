import * as THREE from 'three';
import {fittedAsset} from './phase14abc-integration.js';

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
 'F-MASTER-BATH':[112.432,-12.54,-Math.PI/2,1.04]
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
 const cabinet=asset('floating-vanity',[-w/2,.37,-.405],[w/2,.845,-.01]);
 blocker(cabinet,cabinet.children[0]);
 asset('wall-mount-faucet',[-.134,.94,-.232],[.134,1.095,-.012]);
 function face(tag,wide,high,deep,m,cy,cz){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(wide,high,deep),m);
  mark(mesh,tag);mesh.position.set(0,cy,cz);mountGroup.add(mesh);return mesh;
 }
 face('MIRROR_HALO',w-.035,.765,.018,materials.led,1.615,-.020);
 face('BRUSHED_MIRROR_RIM',w-.052,.747,.024,materials.brass,1.615,-.030);
 face('SERVICE_MIRROR',w-.076,.723,.014,materials.mirror,1.615,-.048);
 const light=new THREE.PointLight(0xffedd7,0,2.2,2);light.position.set(0,1.80,-.21);mountGroup.add(light);
 let screen=null;
 if(zone.id==='G-MAID-WC-SH'||zone.id==='G-BEDROOM-WC-SH'){
  const solid=zone.maid;
  const sx=solid?108.59:113.92,sz=solid?-11.42:-12.86;
  const w=solid?.085:.58,d=solid?.46:.015;
  screen=new THREE.Mesh(new THREE.BoxGeometry(w,1.93,d),solid?materials.concrete:materials.screen);
  mark(screen,solid?'MAID_CONCRETE_SHOWER_RETURN':'CLEAR_SHOWER_RETURN');
  screen.position.set(sx-origin.x,datum+.965,sz-origin.z);group.add(screen);blocker(screen,screen);
  if(!solid){
   const shower=new THREE.Group();group.add(shower);
   shower.position.set(114.195-origin.x,datum,-13.17-origin.z);shower.rotation.y=Math.PI/2;
   const hardware=fittedAsset('shower-set',[-.14,.92,-.27],[.14,2.05,-.01]);
   hardware.traverse(m=>{if(m.isMesh)mark(m,m.userData.component)});shower.add(hardware);
  }
 }
 return {light,screen:screen?.name||null,mount:[x,z],width:w};
}
