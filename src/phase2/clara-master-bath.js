import * as T from 'three';

// The S1 bathtub and the consolidated IFC wet-fitting proxy locate this bay.
export const SUITE_FIXTURE_GUID='1oRIGByTLFgwkJrHRGZ8Rq';
function floralTile(){
 const size=128,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size-.5,v=(y+.5)/size-.5,angle=Math.atan2(v,u),r=Math.hypot(u,v);
  const petal=.27+.105*Math.cos(4*angle),edge=Math.abs(r-petal);
  const inside=r<.22+.115*Math.cos(4*angle)&&r>.065;
  const ink=edge<.019||inside&&Math.cos(4*angle)>.50;
  const color=r<.048?[142,105,64]:ink?[112,120,91]:[232,223,202];
  const idx=4*(y*size+x);data.set([...color,255],idx);
 }
 const map=new T.DataTexture(data,size,size);map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,6);map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;return map;
}
export function fitSuiteBath({group,origin,datum,materials,mark,blocker}){
 const suite=new T.Group();suite.position.set(114.74-origin.x,datum,-13.08-origin.z);group.add(suite);
 function add(tag,geometry,material,x,y,z){
  const o=new T.Mesh(geometry,material);mark(o,tag);o.position.set(x,y,z);suite.add(o);return o;
 }
 const profile=[[.012,.055],[.65,.055],[.80,.10],[.93,.35],[1,.555],[1,.59],[.981,.602],[.95,.59],[.92,.53],[.82,.26],[.67,.16],[.01,.16]];
 const tub=add('FREESTANDING_OVAL_TUB',new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64),materials.ceramic,0,0,0);
 tub.scale.set(.78,1,.395);blocker(tub,tub);
 add('TUB_WASTE',new T.CylinderGeometry(.027,.027,.007,20),materials.chrome,0,.164,0);
 const pts=[[.08,.06,-.463],[.08,.74,-.463],[.08,.79,-.43],[.08,.79,-.31],[.08,.74,-.287]];
 add('TUB_FILLER',new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),24,.015,10,false),materials.brass,0,0,0);
 // This pier fits between the two existing openings in the north wall.
 const tile=new T.MeshStandardMaterial({map:floralTile(),roughness:.65});
 add('FLORAL_TILE_PIER',new T.PlaneGeometry(.90,2.68),tile,-.795,1.35,-.555);
 const green=new T.MeshStandardMaterial({color:0x747855,roughness:.53});
 for(let i=0;i<8;i++)add('FLUTED_SHOWER_TILE',new T.BoxGeometry(.018,2.25,.112),green,.827,1.18,.78+i*.115);
 const screen=add('MASTER_GLASS_SHOWER_RETURN',new T.BoxGeometry(.017,1.98,.68),materials.screen,.045,.99,1.50);
 blocker(screen,screen);
 for(const y of [.022,1.972])add('SLIM_SHOWER_FRAME',new T.BoxGeometry(.025,.022,.69),materials.bronze,.045,y,1.50);
 add('SHOWER_STILE',new T.BoxGeometry(.025,1.98,.019),materials.bronze,.045,.99,1.16);
 const rail=add('RAIN_ARM',new T.CylinderGeometry(.011,.011,.30,12),materials.brass,.68,2.04,1.24);rail.rotation.z=Math.PI/2;
 add('BRASS_RAIN_HEAD',new T.CylinderGeometry(.097,.105,.026,30),materials.brass,.53,2.015,1.24);
 add('SHOWER_CONTROL',new T.BoxGeometry(.035,.17,.09),materials.brass,.805,1.05,1.24);
 return screen;
}
