import * as T from 'three';
import {block,group,spindle,finish} from './phase16-assets.js';

const paint=(color,roughness=.65)=>new T.MeshStandardMaterial({color,roughness});
const greige=paint(0xb8aa98),ivory=paint(0xece5da),graphite=paint(0x222328,.28),steel=paint(0x969796,.28);
const glass=paint(0x374044,.16), wicker=paint(0xaa8257), wine=paint(0x692d33,.25);
const glow=new T.MeshBasicMaterial({color:0xffe3b0});
export function installClaraRooms({scene,origin,records,floorSampler,solids}){
 const first=group(scene,'Family media wall'),ground=group(scene,'S1 store and laundry');
 const privacy=group(scene,'Master and family room solid partition');
 const ids=new Set(records.map(r=>r.mesh.userData.ifc?.guid));
 function obstacle(o,level){
  o.updateWorldMatrix(true,true);
  solids.push({mesh:o,box:new T.Box3().setFromObject(o),category:'furniture',layer:{level}});
 }
 // The two interior display cutouts sit within SW-023. The balcony slider is at z≈0.
 if(ids.has('2EI4OFfkXEgAAtSMu$5CyK')&&ids.has('1w3sQzT$nBbPZqMgSdJYfu')){
  privacy.position.set(114.66-origin.x,3.30,-4.394-origin.z);
  obstacle(block(privacy,'opaque lined partition',ivory,0,1.63,-.026,4.52,3.26,.348),'first');
  first.position.copy(privacy.position);
  block(first,'fluted media field',greige,0,1.35,.16,3.00,2.52,.024);
  const ribs=new T.InstancedMesh(new T.BoxGeometry(.012,2.52,.008),greige,90);
  for(let i=0;i<90;i++)ribs.setMatrixAt(i,new T.Matrix4().makeTranslation(-1.47+i*.033,1.35,.175));
  first.add(ribs);
  const screen=block(first,'family television',graphite,0,1.51,.204,1.59,.895,.044,.014);
  block(first,'recessed television glass',paint(0x131519,.20),0,1.51,.229,1.55,.855,.004);
  obstacle(block(first,'greige floating console',greige,0,.44,.31,3.53,.36,.31,.017),'first');
  for(const x of [-1.06,-.35,.35,1.06])block(first,'push-latch drawer',greige,x,.44,.472,.69,.33,.016,.004);
  for(const y of [.74,1.20,1.66,2.12])block(first,'walnut display shelf',finish.wood,-1.79,y,.251,.44,.028,.20);
  for(const x of [-2.02,-1.56])block(first,'shelf cheek',finish.wood,x,1.47,.25,.026,1.6,.22);
  for(const y of [1.19,1.65,2.11])block(first,'shelf lighting',glow,-1.79,y-.017,.323,.39,.008,.014);
  for(const [x,y,mat] of [[-1.8,.76,ivory],[-1.75,1.68,wine],[1.24,.63,wine]]){
   const vase=new T.Mesh(new T.LatheGeometry([[.055,0],[.10,.04],[.093,.14],[.045,.19],[.044,.23]].map(p=>new T.Vector2(...p)),20),mat);
   vase.position.set(x,y,.32);first.add(vase);
  }
  privacy.userData.screen=screen.name;
 }
 // S1 Store 4 m² inside SW-015 / SW-017. Single-sided millwork leaves the doorway clear.
 if(ids.has('3F9rMupLTC7uiEP7st1dFB')&&ids.has('0L3JnvavbAqfR8PLp5riwc')){
  const y=floorSampler(106.68-origin.x,-4.55-origin.z,0)?.y;
  if(Number.isFinite(y)){
   ground.position.set(106.34-origin.x,y,-4.46-origin.z);ground.rotation.y=Math.PI/2;
   for(const x of [-.32,.32]){
    obstacle(block(ground,'front-loading appliance',steel,x,.433,.286,.585,.85,.555,.018),'ground');
    block(ground,'control fascia',ivory,x,.757,.574,.567,.16,.017);
    spindle(ground,'cycle dial',graphite,x+.17,.76,.593,.038,.038,.019,20).rotation.x=Math.PI/2;
    for(const [z,r,mat] of [[.582,.205,steel],[.599,.169,graphite],[.61,.142,glass]])
     spindle(ground,'appliance door',mat,x,.423,z,r,r,.016,36).rotation.x=Math.PI/2;
   }
   block(ground,'honed work surface',finish.porcelain,0,.898,.30,1.31,.052,.593,.009);
   block(ground,'walnut backsplash',finish.wood,0,1.195,.016,1.31,.55,.026);
   for(const x of [-.327,.327]){
    block(ground,'overhead shaker cabinet',ivory,x,1.906,.138,.637,.848,.27,.008);
    block(ground,'inset cabinet front',greige,x,1.906,.277,.541,.742,.012);
    spindle(ground,'cabinet knob',finish.brass,x-Math.sign(x)*.229,1.58,.304,.019,.019,.037).rotation.x=Math.PI/2;
   }
   block(ground,'under-cabinet light',glow,0,1.473,.248,1.25,.011,.023);
   const shelves=group(ground,'pantry shelving',.78,0,.94,-Math.PI/2);
   for(const y of [.40,.87,1.34,1.81]){
    block(shelves,'ivory pantry shelf',ivory,0,y,0,.64,.029,.194);
    for(const x of [-.15,.15]){
     if(y<1){block(shelves,'woven pantry basket',wicker,x,y+.108,0,.254,.174,.166,.014);
      for(let i=0;i<5;i++)block(shelves,'woven rim',finish.wood,x,y+.05+i*.029,.084,.254,.006,.006);}
     else{spindle(shelves,'preserving jar',finish.porcelain,x,y+.099,0,.062,.065,.167,20);
      spindle(shelves,'jar lid',finish.brass,x,y+.19,0,.065,.065,.019,20);}
    }
   }
  }
 }
 return {status(){return {
  privacyWall:!!privacy.getObjectByName('opaque lined partition'),
  television:!!first.getObjectByName('family television'),
  laundryAppliances:ground.children.filter(o=>o.name==='front-loading appliance').length,
  oldVanityAndMirror:records.filter(r=>['2GTplVEPT4lhj30qVaLl23','3Fg7pWXjHCBBO1_vUwuve2'].includes(r.mesh.userData.ifc?.guid)).map(r=>({guid:r.mesh.userData.ifc.guid,visible:r.mesh.visible})),
 };},update(floor,walk,furniture){const upper=walk||floor==='all'||floor==='first';
  privacy.visible=upper;first.visible=upper&&furniture;ground.visible=furniture&&(walk||floor==='all'||floor==='ground');}};
}
