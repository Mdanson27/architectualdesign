import {houndstooth,mural} from './clara-textiles.js';
import {olive,claret,blue,teal,landscapeMaterial} from './clara-finishes.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

function weave() {
  const size=64, bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const v=222+((x%4<2)===(y%4<2)?17:0)+Math.round(7*Math.sin(x*17+y*31));
    bytes.set([v,v,v,255],4*(y*size+x));
  }
  const tex=new T.DataTexture(bytes,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(7,7); tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter; tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true; return tex;
}
const textile=weave();
function mat(name,color,roughness=.76,metalness=0,fabric=false) {
  return new T.MeshStandardMaterial({name,color,roughness,metalness,
    ...(fabric?{map:textile,bumpMap:textile,bumpScale:.0016}:{})});
}
export const finish={
  linen:mat('natural linen',0xe7dbc9,.96,0,true), white:mat('ivory cotton',0xf6ecdf,.98,0,true),
  taupe:mat('mushroom upholstery',0xb9a593,.94,0,true), weave:mat('oatmeal loop pile',0xcaba9f,1,0,true),
  throw:mat('cocoa throw',0x785343,.98,0,true), wood:mat('smoked oak',0x75523a),
  oak:mat('honey oak',0xae8056), stone:mat('honed limestone',0xc3ad93), relief:mat('carved limestone',0xb39e86),
  brass:mat('champagne brass',0xa77b45,.35,.67), bronze:mat('dark bronze',0x564437,.44,.5),
  mirror:mat('satin mirror',0xbdc4c0,.18,.48), porcelain:mat('porcelain',0xe4ded4,.37)
};
const shapes=new Map();
function cached(key,build){if(!shapes.has(key))shapes.set(key,build());return shapes.get(key);}
export function group(parent,name,x=0,y=0,z=0,angle=0){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);return g;
}
function mesh(g,name,geo,m,x,y,z){
  const o=new T.Mesh(geo,m);o.name=name;o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
}
export function block(g,name,m,x,y,z,w,h,d,r=0){
  const geo=cached([w,h,d,r].join('/'),()=>r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d));
  return mesh(g,name,geo,m,x,y,z);
}
export function spindle(g,name,m,x,y,z,top,bottom,height,n=16){
  return mesh(g,name,cached(['c',top,bottom,height,n].join('/'),()=>new T.CylinderGeometry(top,bottom,height,n)),m,x,y,z);
}
// A quad surface carries its own folds and UVs. The two detail variants use
// the same silhouette and materials, with fewer subdivisions on low memory devices.
function surface(g,name,m,n,k,point){
  const p=[],uv=[],idx=[];
  for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
    p.push(...point(i/n,j/k));uv.push(i/n,j/k);
  }
  for(let j=0;j<k;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  return mesh(g,name,geo,m,0,0,0);
}
function cushion(g,name,m,x,y,z,w,h,d,high){
  const geo=cached('cushion'+high,()=>{
    const geom=new T.SphereGeometry(1,high?32:18,high?18:12),p=geom.attributes.position;
    const soft=(q,power)=>Math.sign(q)*Math.pow(Math.abs(q),power);
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),s=p.getZ(i);
      p.setXYZ(i,soft(u,.60),soft(v,.72)*(1-.07*Math.cos(12*u)*Math.abs(s)),soft(s,.62));
    }
    geom.computeVertexNormals();return geom;
  });
  const o=mesh(g,name,geo,m,x,y,z);o.scale.set(w/2,h/2,d/2);return o;
}
function relief(g,w,z,high){
  const cols=10,rows=3,tile=w/cols;
  block(g,'limestone frieze backing',finish.stone,0,1.89,z,w,tile*rows,.032);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const geo=cached('semidisc'+high,()=>{
      const shape=new T.Shape();shape.absarc(0,0,1,-Math.PI/2,Math.PI/2,false);shape.closePath();
      return new T.ExtrudeGeometry(shape,{depth:.135,bevelEnabled:true,bevelSize:.022,bevelThickness:.022,bevelSegments:1,curveSegments:high?12:7});
    });
    const o=mesh(g,'carved semicircular relief',geo,finish.relief,(i+.5-cols/2)*tile,1.89+(j-1)*tile,z+.024);
    o.scale.setScalar(tile*.46);o.rotation.z=(i+2*j)%4*Math.PI/2;
  }
}
export function makeBed(room,{high=true}={}){
  const g=new T.Group(),{width:w,length:l}=room, back=-l/2;
  const maid=room.id==='G-MAID',guest=room.id==='G-BEDROOM';
  const master=room.id==='F-MASTER';
  if(maid){
    for(const sx of [-1,1])for(const sz of [-1,1])
      block(g,'walnut bed foot',finish.wood,sx*(w/2-.085),.103,sz*(l/2-.10),.068,.206,.072,.012);
    block(g,'walnut bed rail',finish.wood,0,.245,0,w,.205,l,.025);
  }else{
    block(g,'recessed shadow plinth',finish.wood,0,.085,0,w-.16,.17,l-.17,.05);
    block(g,'low upholstered rail',guest||master?finish.linen:finish.taupe,0,.225,0,w,.27,l,.115);
  }
  block(g,'piped mattress',finish.linen,0,.451,.015,w-.055,.28,l-.08,.10);
  const span=w*.97, count=w<1.2?1:2;
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*span/count;
    if(master){
      const curved=new T.Shape();const q=w*.52;
      curved.moveTo(-q,.35);curved.lineTo(q,.35);curved.lineTo(q,1.17);
      curved.bezierCurveTo(q,1.56,q*.68,1.53,q*.32,1.36);curved.bezierCurveTo(-q*.21,1.10,-q*.64,1.32,-q,1.05);curved.closePath();
      const panel=mesh(g,'split padded headboard',new T.ExtrudeGeometry(curved,{depth:.055,bevelEnabled:true,bevelThickness:.015,bevelSize:.014,bevelSegments:3}),i?finish.throw:finish.linen,0,0,back+(i?.112:.060));panel.scale.x=i?1:-1;
    }else block(g,maid?'walnut headboard':'split padded headboard',maid?finish.wood:guest?finish.linen:finish.taupe,x,.83,back-.02,span/count-.016,.78,.14,maid?.016:.063);
    const pillow=cushion(g,'plump cotton pillow',finish.white,x,.675,back+.35,span/count*.92,.245,.45,high);
    pillow.rotation.x=-.14;pillow.rotation.y=i?.027:-.036;
  }
  // One continuous drape profile for both layers keeps the throw above
  // every duvet fold, including the curved drop at each side of the mattress.
  const start=back+.47,end=l/2+.06;
  function cloth(u,z,offset){
    const a=u*2-1,t=(z-start)/(end-start),side=Math.max(0,(Math.abs(a)-.81)/.19);
    const foot=Math.max(0,(t-.90)/.10),round=Math.sin(side*Math.PI/2);
    const edge=w*.477,xx=Math.sign(a)*(Math.min(Math.abs(a)/.81,1)*edge+.065*round);
    const wrinkles=.009*Math.sin(15*a+2.1*t)*Math.cos(9*t)+.004*Math.cos(28*t-7*a);
    const yy=.634+wrinkles-.16*(1-Math.cos(side*Math.PI/2))-.13*foot*foot;
    return [xx+Math.sign(a)*offset*round,yy+offset,z+.006*Math.sin(9*a)*foot];
  }
  surface(g,'draped ivory duvet',finish.white,high?48:30,high?32:20,
    (u,v)=>cloth(u,start+v*(end-start),0));
  if(master){
    surface(g,'houndstooth coverlet',houndstooth,high?48:30,18,(u,v)=>cloth(u,l*(.03+v*.37),.012));
    surface(g,'burgundy bed throw',claret,high?48:30,12,(u,v)=>cloth(u,l*(.15+v*.16),.026));
    const accent=cushion(g,'checked pillow',houndstooth,0,.756,back+.47,.37,.31,.143,high);accent.rotation.x=-.16;
    block(g,'tree mural',mural,0,1.46,back+.032,2.08,2.68,.012);
    return g;
  }
  surface(g,guest||maid?'olive bed runner':'folded cocoa runner',guest||maid?olive:finish.throw,high?48:30,12,
    (u,v)=>cloth(u,l*(.17+v*.18),.015+.009*Math.exp(-Math.pow((v-.10)*10,2))));
  const wallWidth=room.id==='F-MASTER'?2.08:room.id==='G-BEDROOM'?1.60:room.id==='F-BEDROOM-3'?1.67:Math.max(w+.35,1.7);
  const wallZ=back-(room.id==='F-BEDROOM-3'?.062:.107);
  if(guest||maid){
    if(guest)surface(g,'burgundy folded runner',claret,high?48:30,10,(u,v)=>cloth(u,l*(.31+v*.09),.030));
    const accent=cushion(g,'olive accent pillow',olive,0,.77,back+.48,w*.38,.33,.16,high);
    accent.rotation.x=-.15;
    if(guest)cushion(g,'burgundy accent pillow',claret,w*.21,.72,back+.54,.31,.26,.14,high);
    block(g,'painted headboard wall panel',maid?blue:olive,0,1.40,wallZ,wallWidth,2.68,.021);
    block(g,'landscape brass frame',finish.brass,0,1.86,wallZ+.033,.89,.60,.035);
    block(g,'ivory picture mount',finish.white,0,1.86,wallZ+.055,.86,.57,.012);
    const print=new T.Mesh(new T.PlaneGeometry(.77,.475),landscapeMaterial(maid?'blue':'olive'));
    print.position.set(0,1.86,wallZ+.065);g.add(print);
    return g;
  }
  block(g,'oak slat backing',finish.wood,0,.82,wallZ,wallWidth,.95,.025);
  // One instanced draw per bed for the continuous vertical slats.
  const n=Math.floor(wallWidth/.043),slats=new T.InstancedMesh(cached('slat',()=>new T.BoxGeometry(.022,.95,.027)),finish.oak,n);
  const matrix=new T.Matrix4();
  for(let i=0;i<n;i++)slats.setMatrixAt(i,matrix.makeTranslation((i+.5-n/2)*.043,.82,wallZ+.024));
  slats.name='oak reeding';g.add(slats);
  relief(g,wallWidth*.83,wallZ,high);
  return g;
}
export function glow(name){const m=mat(name,0xffda9d,.5);m.emissive.setHex(0xffb76a);return m;}
export function bedside(g,x,z,light,high,compact=false,ceilingHeight=2.78,wallSconce=false){
  const w=compact?.30:.40;
  block(g,'floating oak bedside drawer',finish.oak,x,.47,z,w,.20,.34,.018);
  block(g,'drawer shadow reveal',finish.wood,x,.51,z+.168,w-.032,.009,.008);
  block(g,'under drawer LED',light,x,.365,z,w-.06,.012,.24);
  // Page 22: tapered dark base, low pleated shade. Small rooms use the
  // p23 suspended brass dome, leaving the narrow drawer surface clear.
  if(wallSconce){
    const wall=z-.327;
    const mount=spindle(g,'sconce brass wall plate',finish.brass,x,1.23,wall,.070,.070,.022);
    mount.rotation.x=Math.PI/2;
    block(g,'sconce brass arm',finish.brass,x,1.23,wall+.094,.017,.017,.185);
    spindle(g,'sconce stem',finish.brass,x,1.29,wall+.181,.013,.013,.12);
    spindle(g,'sconce fabric shade',light,x,1.42,wall+.181,.065,.096,.15);
  }else if(compact){
    spindle(g,'pendant drop',finish.bronze,x,(ceilingHeight+1.10)/2,z,.004,.004,ceilingHeight-1.10);
    spindle(g,'pendant canopy',finish.brass,x,ceilingHeight-.014,z,.042,.042,.028);
    spindle(g,'brass bell',finish.brass,x,1.06,z,.035,.085,.10);
    spindle(g,'pendant diffuser',light,x,1.008,z,.074,.074,.007);
  }else{
    spindle(g,'lamp foot',finish.wood,x,.69,z,.065,.082,.24);
    spindle(g,'pleated shade',finish.linen,x,.88,z,.097,.175,.15,high?40:20);
    for(let k=0;k<20;k++){
      const a=k*Math.PI/10;
      const rib=spindle(g,'shade pleat',finish.oak,x+.135*Math.cos(a),.88,z+.135*Math.sin(a),.002,.003,.168,5);
      rib.rotation.z=-.44*Math.cos(a);rib.rotation.x=.44*Math.sin(a);
    }
    spindle(g,'lampshade diffuser',light,x,.805,z,.154,.154,.006);
  }
}
export function ottoman(g,w=1.04){
  const b=group(g,'bolster-end ottoman');
  block(b,'upholstered bench apron',finish.linen,0,.27,0,w,.29,.39,.065);
  block(b,'separate bench cushion',finish.linen,0,.433,0,w-.10,.070,.36,.033);
  for(const x of [-1,1]){
    const roll=spindle(b,'round bolster',finish.linen,x*(w/2-.043),.49,0,.072,.072,.38,24);
    roll.rotation.x=Math.PI/2;
    for(const z of [-.145,.145])spindle(b,'slender bronze leg',finish.bronze,x*(w/2-.03),.12,z,.012,.012,.24);
  }
  return b;
}
export function lounge(g,high){
  const chair=group(g,'continuous boucle chaise');
  const profile=[[0,.13],[.31,.13],[.42,.19],[.46,.29],[.44,.45],[.40,.69],[.34,.80],[.25,.82]];
  const ring=high?36:22;
  surface(chair,'sculpted wraparound seat',finish.linen,ring,profile.length-1,(u,v)=>{
    const [r,y]=profile[Math.round(v*(profile.length-1))],a=u*Math.PI*2,back=(1-Math.cos(a))/2;
    return [r*Math.sin(a)*1.21,y*(.50+.50*back),r*Math.cos(a)*1.54];
  });
  cushion(chair,'boucle seat',finish.linen,0,.31,.24,.97,.32,1.13,high);
  cushion(chair,'bolstered back rest',finish.linen,0,.59,-.32,.95,.54,.47,high).rotation.x=-.27;
  cushion(chair,'ivory toss pillow',finish.white,.16,.59,-.12,.38,.33,.14,high).rotation.z=-.17;
  return chair;
}
export function curtain(g,w,h,high,blueDrape=false,taupeDrape=false){
  const material=finish.linen;
  const o=surface(g,'gathered linen drape',material,high?42:24,6,(u,v)=>[
    (u-.5)*w*(1-.16*v),.04+v*h,.058*Math.cos(u*10*Math.PI)+.008*Math.sin(v*4+u*9)]);
  // Vertical surface winds toward -Z. Both sides of drapery are visible.
  if(!curtain.material){curtain.material=material.clone();curtain.material.side=T.DoubleSide;}
  if(!curtain.taupeMaterial){curtain.taupeMaterial=finish.taupe.clone();curtain.taupeMaterial.side=T.DoubleSide;}
  if(blueDrape){teal.side=T.DoubleSide;o.material=teal;}else o.material=taupeDrape?curtain.taupeMaterial:curtain.material;return o;
}
