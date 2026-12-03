import * as T from 'three';
import {claretTile,border} from './clara-textiles.js';

// Test the backing at each corner of each course so real windows and doors stay open.
export function fitPowderTile({group,records,origin,datum,mark}){
 const walls=records.filter(r=>r.layer?.level==='ground'&&r.category==='walls').map(r=>r.mesh);
 const openings=records.filter(r=>r.layer?.level==='ground'&&r.box&&(['doors','windows'].includes(r.category)||/^(DOO|WD)\s*-/i.test(r.mesh?.userData.ifc?.name??'')||/IFC(DOOR|WINDOW|OPENINGELEMENT)/i.test(r.mesh?.userData.ifc?.ifcType??'')));
 const ray=new T.Raycaster(),normal=new T.Vector3(),position=new T.Vector3(),dummy=new T.Object3D();
 const courses=[[],[]];
 for(const [x,z,width,angle] of [[106.357,-9.36,1.29,Math.PI/2],[109.11,-9.36,1.29,-Math.PI/2],[107.733,-10.008,2.75,0],[107.733,-8.715,2.75,Math.PI]]){
  normal.set(Math.sin(angle),0,Math.cos(angle));
  const n=Math.ceil(width/.105),w=width/n;
  const tangent=new T.Vector3(Math.cos(angle),0,-Math.sin(angle)),centre=new T.Vector3(x-origin.x,0,z-origin.z);
  const cutouts=openings.map(r=>{const b=r.box,mid=b.getCenter(new T.Vector3()).sub(centre),s=b.getSize(new T.Vector3());return {near:Math.abs(mid.dot(normal))<=(Math.abs(normal.x)*s.x+Math.abs(normal.z)*s.z)/2+.24,u:mid.dot(tangent),span:(Math.abs(tangent.x)*s.x+Math.abs(tangent.z)*s.z)/2+.035,lo:b.min.y-.035,hi:b.max.y+.035};}).filter(o=>o.near);
  for(let i=0;i<n;i++)for(let row=0;row<5;row++){
   const u=(i+.5)*w-width/2,h=row?.36:.12,y=datum+(row?1.07+(row-.5)*h:1.01);
   const cx=x-origin.x+u*Math.cos(angle),cz=z-origin.z-u*Math.sin(angle);
   if(cutouts.some(o=>Math.abs(u-o.u)<o.span+w/2&&y+h/2>o.lo&&y-h/2<o.hi))continue;
   const backed=[-.49,0,.49].every(a=>[-.49,0,.49].every(b=>{
    position.set(cx+a*w*Math.cos(angle),y+b*h,cz-a*w*Math.sin(angle)).addScaledVector(normal,.095);
    ray.set(position,normal.clone().negate());ray.far=.18;return ray.intersectObjects(walls,false).length;
   }));
   if(!backed)continue;
   dummy.position.set(cx,y,cz).addScaledVector(normal,.019);dummy.rotation.y=angle;
   dummy.scale.set(w,h,1);dummy.updateMatrix();courses[row?1:0].push(dummy.matrix.clone());
  }
 }
 for(const [i,tiles] of courses.entries())if(tiles.length){
  const o=new T.InstancedMesh(new T.PlaneGeometry(1,1),i?claretTile:border,tiles.length);
  tiles.forEach((m,k)=>o.setMatrixAt(k,m));mark(o,i?'CLARET_TILED_WALL':'IVORY_FAN_BORDER');group.add(o);
 }
}
