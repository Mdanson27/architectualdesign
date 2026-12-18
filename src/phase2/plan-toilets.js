import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {PHASE19_TOILET_SEATS} from './phase19-wet-layout.js';

// S1 plan centres registered to the verified source-room inside faces.
// The bowl faces local +Z. The back of the cistern touches the mounting wall.
const seats={
 'G-POWDER-WC':[107.72,-9.68,0], 'G-MAID-WC-SH':[108.94,-11.32,0],
 'G-BEDROOM-WC-SH':[112.76,-12.50,Math.PI/2],
 'F-BEDROOM-WC':[107.32,-1.56,-Math.PI/2], 'F-BEDROOM-2-WC':[107.72,-9.68,0],
 'F-MASTER-BATH':[112.76,-11.46,Math.PI/2],
 ...PHASE19_TOILET_SEATS
};
export const planToiletSeat=zoneId=>seats[zoneId]??null;
const lathe=(points)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),40);
const shapes={
 body:lathe([[.13,.012],[.142,.025],[.133,.10],[.123,.19],[.144,.25],[.180,.30],[.19,.383],[.188,.401],[.161,.402],[.145,.352],[.11,.283],[.032,.246]]),
 seat:lathe([[.16,0],[.186,.005],[.19,.015],[.185,.024],[.151,.026],[.147,.016],[.15,.006],[.16,0]]),
 lid:lathe([[.001,0],[.18,0],[.187,.007],[.183,.019],[.155,.024],[.001,.031]]),
 tank:new RoundedBoxGeometry(.366,.342,.161,3,.044),
 tankLid:new RoundedBoxGeometry(.372,.026,.168,3,.012),
 flush:new T.CylinderGeometry(.025,.025,.004,24)
};
export function installPlanToilet({zone,group,origin,actualFloor,materials,mark,blocker}){
 const [x,z,yaw]=seats[zone.id]??[];if(x===undefined)return false;
 const f=actualFloor(x,z,zone.level);if(!Number.isFinite(f))return false;
 const wc=new T.Group();wc.name='S1_TOILET_'+zone.id;wc.position.set(x-origin.x,f+.023,z-origin.z);wc.rotation.y=yaw;
 for(const dx of [-.192,.192])for(const dz of [-.325,.292]){
  const y=actualFloor(x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,z-Math.sin(yaw)*dx+Math.cos(yaw)*dz,zone.level);
  if(!Number.isFinite(y)||Math.abs(y-f)>.045)return false;
 }
 function part(key,m,y,z,scale=1){
  const o=new T.Mesh(shapes[key],m);mark(o,'WC_'+key.toUpperCase());
  o.position.set(0,y,z);o.scale.z=scale;wc.add(o);return o;
 }
 part('body',materials.ceramic,0,.014,1.46);
 part('seat',materials.ivory,.407,.018,1.43);
 part('lid',materials.ceramic,.434,.018,1.43);
 part('tank',materials.ceramic,.55,-.242);
 part('tankLid',materials.ceramic,.732,-.242);
 part('flush',materials.chrome,.747,-.240);
 group.add(wc);blocker(wc,wc.children[0]);return true;
}

