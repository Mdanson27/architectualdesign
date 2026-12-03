import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

function car({grounds,base,make,register},x,z,body){
 const g=new T.Group();g.position.set(x,base+.048,z);grounds.add(g);
 const material=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const trim=material(0x27292a,.63),window=material(0x31404a,.16,.36),alloy=material(0xadada9,.28,.68);
 const add=(name,geometry,mat,x,y,z)=>make(g,name,geometry,mat,x,y,z);
 const box=(name,w,h,d,r,mat,x,y,z)=>add(name,new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);
 // Cross sections taper at the bumpers, bonnet and windscreen. Front points toward the court.
 function shell(tag,rings,mat){
  const v=[],ix=[];
  for(const [z,half,bottom,upper,topWidth] of rings)v.push(-half,bottom,z,half,bottom,z,topWidth,upper,z,-topWidth,upper,z);
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<4;i++){
   const a=4*j+i,b=4*j+(i+1)%4;ix.push(a,a+4,b,b+4,b,a+4);
  }
  const k=(rings.length-1)*4;ix.push(0,1,2,0,2,3,k,k+2,k+1,k,k+3,k+2);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();
  mat.side=T.DoubleSide;return add(tag,geo,mat,0,0,0);
 }
 const chassis=shell('SUV_COACHWORK',[[-2.15,.74,.43,.83,.72],[-1.90,.88,.38,1.02,.83],[-.81,.91,.37,1.08,.86],[1.58,.90,.38,1.10,.85],[2.10,.82,.43,1.03,.80]],body);
 shell('PANORAMIC_GLAZING',[[-.83,.83,1.07,1.10,.82],[-.21,.83,1.07,1.61,.70],[1.29,.84,1.07,1.64,.71],[1.89,.81,1.06,1.19,.77]],window);
 box('PAINTED_ROOF',1.46,.075,1.66,.037,body,0,1.656,.52);
 for(const side of [-1,1]){
  box('ROOF_RAIL',.043,.045,1.47,.018,trim,side*.61,1.72,.56);
  box('CENTRE_PILLAR',.052,.50,.088,.014,trim,side*.785,1.32,.53).rotation.z=side*.18;
  box('DOOR_MIRROR',.19,.11,.15,.043,body,side*.94,1.13,-.54);
  for(const zz of [-.38,1.03])box('RECESSED_HANDLE',.025,.031,.145,.012,alloy,side*.90,.99,zz);
  for(const zz of [-1.37,1.36]){
   const tyre=add('ROAD_TYRE',new T.CylinderGeometry(.35,.35,.19,28),trim,side*.84,.35,zz);
   tyre.rotation.z=Math.PI/2;
   const hub=add('ALLOY_RIM',new T.CylinderGeometry(.223,.223,.022,24),alloy,side*.945,.35,zz);hub.rotation.z=Math.PI/2;
   for(let i=0;i<7;i++){const a=i*2*Math.PI/7;
    const spoke=box('RIM_INSET',.014,.119,.035,.008,trim,side*.96,.35+.12*Math.cos(a),zz+.12*Math.sin(a));spoke.rotation.x=a;
   }
  }
  box('HEADLIGHT',.34,.108,.046,.019,material(0xebebe0,.19),side*.57,.838,-2.123);
  box('TAIL_LIGHT',.28,.113,.035,.016,material(0x831a20,.26),side*.61,.90,2.106);
 }
 box('RADIATOR_GRILLE',.82,.235,.035,.03,trim,0,.692,-2.152);
 for(let i=-4;i<=4;i++)box('GRILLE_FIN',.015,.17,.014,.006,alloy,.078*i,.70,-2.18);
 box('FRONT_PLATE',.34,.091,.018,.006,ivoryPlate,0,.584,-2.18);
 chassis.userData.parkedVehicle=true;register(chassis,x,z,.86);
}
const ivoryPlate=new T.MeshStandardMaterial({color:0xe1dfcf,roughness:.67});
export function buildParkingShade(ctx){
 const {grounds,bays,base,make,register,materials}=ctx;
 const left=bays.x0-.18,right=bays.x1+.18,back=bays.z1+.12,depth=5.40,front=back-depth,middle=(left+right)/2;
 const steel=materials.canopySteel;steel.color.setHex(0x35383a);
 const fascia=new T.MeshStandardMaterial({color:0xa9aa9f,roughness:.56,metalness:.24});
 const soffit=new T.MeshStandardMaterial({color:0x74604d,roughness:.80});
 const put=(name,w,h,d,mat,x,y,z)=>make(grounds,name,new T.BoxGeometry(w,h,d),mat,x,base+y,z);
 const span=right-left;
 put('FLAT_CARPORT_FASCIA',span+.22,.19,depth+.22,fascia,middle,2.87,(front+back)/2);
 put('TIMBER_SOFFIT',span+.06,.035,depth+.06,soffit,middle,2.757,(front+back)/2);
 for(const z of [front,back])put('DARK_PERIMETER_HEADER',span+.04,.13,.11,steel,middle,2.70,z);
 const supports=[];
 for(const x of [left,right])for(const z of [front,back]){
  const post=put('SQUARE_STEEL_POST',.125,2.68,.125,steel,x,1.34,z);register(post,x,z,.095);supports.push([x,z]);
 }
 for(const dx of [-2.45,0,2.45])put('RECESSED_CARPORT_SPOT',.10,.009,.10,materials.lens,middle+dx,2.731,(front+back)/2);
 const z=(front+back)/2;
 car(ctx,bays.x0+1.25,z,new T.MeshPhysicalMaterial({color:0xe8e8e2,metalness:.35,roughness:.29,clearcoat:.8}));
 car(ctx,bays.x0+3.75,z,new T.MeshPhysicalMaterial({color:0x272d32,metalness:.50,roughness:.25,clearcoat:.87}));
 return {coveredParkingBays:3,demoCars:2,canopyMasts:4,canopyDepthMetres:depth,supportCenters:supports,bayBounds:{...bays}};
}
