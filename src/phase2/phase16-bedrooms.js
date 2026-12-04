import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {measurePhase15Reflection} from './phase15-styling.js';
import {BEDROOMS} from './phase16-plan.js';
import {insidePolygon} from './stage1-plan-crosswalk.js';
import {makeBed,bedside,ottoman,lounge,curtain,glow,finish,block,group,spindle} from './phase16-assets.js';
import {runs,wardrobe} from './phase16-wardrobes.js';

const centre=new T.Vector3();
const datum=r=>r.level==='first'?3.3:0;
export function createBedroomInstallation({scene,records,origin,floorSampler,ceilingSampler,high}){
  const root=group(scene,'Studio Anne · bedrooms');
  let sittingMirror=null;
  const mirrorCentre=new T.Vector3();
  const sources=[],visualBeds=[],entries=[],collisionBoxes=[],sourceSet=new Set(),rooms=new Map();
  const support=(x,z,y)=>floorSampler(x-origin.x,z-origin.z,y)?.y;
  const ceiling=(x,z,y)=>ceilingSampler(x-origin.x,z-origin.z,y)?.y;
  const byGuid=new Map(records.map(rec=>[rec.mesh.userData.ifc?.guid,rec]));
  const collider=mesh=>{mesh.updateWorldMatrix(true,true);collisionBoxes.push(new T.Box3().setFromObject(mesh));};
  function world(parent,name,x,y,z,angle=0){return group(parent,name,x-origin.x,y,z-origin.z,angle);}
  for(const r of BEDROOMS){
    const rec=byGuid.get(r.guid);if(!rec||rec.layer.level!==r.level)continue;
    const [x,z]=r.center,y=support(x,z,datum(r));
    if(!Number.isFinite(y)||Math.abs(y-datum(r))>.15)continue;
    const zone=group(root,r.label);
    const bed=makeBed(r,{high});bed.name=r.label;zone.add(bed);
    bed.position.set(x-origin.x,y,z-origin.z);bed.rotation.y=r.angle;
    bed.userData={sourceGuid:r.guid,floor:r.level,footprint_m:[r.width,r.length],phase16:true};
    // Exclude rugs and high wall artwork from the visitor's body envelope.
    for(const o of bed.children.filter(o=>o.name==='low upholstered rail'||o.name==='split padded headboard'))collider(o);
    const surround=world(zone,'bedroom textiles and lighting',x,y,z,r.angle);
    const channels={left:glow('left reading light'),right:glow('right reading light'),accent:glow('headboard wash'),ambient:glow('ambient diffuser')};
    block(surround,'concealed headboard LED',channels.accent,0,1.216,-r.length/2-.06,r.width*.93,.016,.038);
    block(surround,'woven bedroom rug',finish.weave,0,.051,.17,r.width+(r.id==='F-MASTER'?.85:.31),.019,r.length+(r.id==='F-MASTER'?.75:.25),.009);
    const state={r,zone,bed,channels,controls:{left:true,right:true,ambient:.8},lamps:[],wardrobes:0,wardrobeHeights:[],support:y};
    const top=ceiling(x,z,datum(r));
    for(const offset of r.sides){
      const drawer=group(surround,'bedside assembly',offset,0,-r.length/2+.23);
      const key=offset<0?'left':'right';
      bedside(drawer,0,0,channels[key],high,r.id!=='F-BEDROOM-2'&&!(r.id==='F-MASTER'&&key==='right')&&Number.isFinite(top),top-y,r.id==='G-MAID');
      collider(drawer.children[0]);state.lamps.push({key,anchor:drawer});
    }
    if(Number.isFinite(top)){
      const fixture=world(zone,'ceiling rose',x,top-.045,z);
      if(r.id==='G-MAID'||r.id==='G-BEDROOM'){
        const radius=r.id==='G-MAID'?.18:.27;
        const drop=r.id==='G-MAID'?.06:.22;
        spindle(fixture,'brass drum mount',finish.brass,0,-drop/2,0,.025,.025,drop);
        spindle(fixture,'brass shade rim',finish.brass,0,-drop,0,radius,radius,.024);
        spindle(fixture,'opal drum shade',channels.ambient,0,-drop-.054,0,radius-.006,radius-.006,.092);
      }else if(r.id==='F-MASTER'){
        spindle(fixture,'brass pendant stem',finish.brass,0,-.10,0,.009,.009,.2);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          const shade=block(fixture,'folded alabaster petal',channels.ambient,.26*Math.sin(a),-.33,.26*Math.cos(a),.139,.234,.066,.03);
          shade.rotation.y=a;shade.rotation.z=.07*Math.sin(a);
        }
        spindle(fixture,'opal heart',channels.ambient,0,-.30,0,.19,.16,.17);
      }else{
        spindle(fixture,'recessed brass bezel',finish.brass,0,0,0,.075,.075,.018);
        spindle(fixture,'warm ambient diffuser',channels.ambient,0,-.012,0,.061,.061,.009);
      }
    }
    // Gather the curtains beside verified windows, on the room-facing side.
    const drapes={
      'F-MASTER':[119.64,-9.06,-Math.PI/2], 'G-BEDROOM':[115.68,-13.56,0],
      'G-MAID':[111.37,-14.26,0], 'F-BEDROOM-2':[109.17,-14.26,0],
      'F-BEDROOM-3':[111.87,.48,Math.PI]
    };
    const [cx,cz,angle]=drapes[r.id];const cy=ceiling(cx,cz,datum(r));
    if(Number.isFinite(cy)){
      const drape=world(zone,'window-side curtain',cx,y,cz,angle);
      curtain(drape,.24,cy-y-.07,high,r.id==='G-MAID');
      block(drape,'ceiling track',finish.bronze,0,cy-y-.035,0,.27,.033,.028);
    }
    if(r.id==='F-MASTER'){
      const mirror=world(zone,'round sitting area mirror',112.409,y+1.49,-5.67,Math.PI/2);
      const rim=spindle(mirror,'bronze mirror rim',finish.bronze,0,0,0,.52,.52,.026,high?56:32);
      rim.rotation.x=Math.PI/2;

      const size=high?256:128;
      sittingMirror=new Reflector(new T.CircleGeometry(.50,high?56:32),{
        textureWidth:size,textureHeight:size,multisample:0,clipBias:.003,color:0xc1bdb6
      });
      sittingMirror.name='master sitting mirror reflection';
      sittingMirror.position.z=.024;mirror.add(sittingMirror);
      sittingMirror.getWorldPosition(mirrorCentre);
      const capture=sittingMirror.onBeforeRender;
      let last=-Infinity;
      sittingMirror.onBeforeRender=function(renderer,scene,camera,...args){
        const now=performance.now();
        if(renderer.getRenderTarget()||now-last<180||(last!==-Infinity&&!sittingMirror.userData.nearViewer))return;
        last=now;
        measurePhase15Reflection(renderer,()=>capture.call(this,renderer,scene,camera,...args));
      };
      const sconce=world(zone,'sitting area wall light',112.44,y+1.42,-6.45,Math.PI/2);
      spindle(sconce,'bronze sconce back plate',finish.bronze,0,0,0,.10,.10,.026,24).rotation.x=Math.PI/2;
      const globe=new T.Mesh(new T.SphereGeometry(.087,18,12),channels.accent);
      globe.name='opal wall light';globe.position.z=.067;sconce.add(globe);
      const screenMaterial=new T.MeshStandardMaterial({color:0x101114,roughness:.23});
       const openings=records.filter(q=>q.layer?.level==='first'&&q.box&&(['doors','windows'].includes(q.category)||/^(DOO|WD)\s*-/i.test(q.mesh?.userData.ifc?.name??'')));
       const wallRecords=records.filter(q=>q.layer?.level==='first'&&q.category==='walls'&&q.box);
       for(const tx of [x]){
        const tz=-9.24,probe=new T.Box3(new T.Vector3(tx-.72-origin.x,y+.70,tz-.09-origin.z),new T.Vector3(tx+.72-origin.x,y+1.80,tz+.14-origin.z));
        if(openings.some(q=>q.box.clone().expandByScalar(.09).intersectsBox(probe)))continue;
        if(![-.63,0,.63].every(dx=>[.82,1.65].every(dy=>wallRecords.some(q=>q.box.distanceToPoint(new T.Vector3(tx+dx-origin.x,y+dy,tz-origin.z))<.14))))continue;
        const tv=world(zone,'master television wall',tx,y,tz+.075);
        block(tv,'master television',screenMaterial,0,1.37,.039,1.35,.76,.047,.012);
        block(tv,'master screen glass',screenMaterial,0,1.37,.066,1.31,.72,.008);
        const console=block(tv,'slim walnut media console',finish.wood,0,.45,.15,1.34,.22,.28,.035);collider(console);break;
       }
       for(const [dx,dz] of [[119.52,-8.93],[119.52,-5.12]]){
        const height=(ceiling(dx,dz,3.3)??(y+2.78))-y-.12;if(height<2.1||height>3.3)continue;
        const panel=world(zone,'master full-height curtain',dx,y,dz,-Math.PI/2);curtain(panel,.56,height,high,false,true);
        block(panel,'curtain track',finish.bronze,0,height+.065,0,.61,.028,.035);
       }
       // Beside the southern jamb of the balcony, not across the slider opening.
       const seat=world(zone,'master sitting area',118.82,y,-5.23,-Math.PI/2);
      const carpet=spindle(seat,'round woven sitting rug',finish.weave,0,.052,0,.57,.57,.014,high?52:28);
      carpet.scale.z=1.06;
      const chaise=lounge(seat,high);chaise.scale.setScalar(.78);chaise.name='master compact ivory chair';collider(chaise);
      const table=group(seat,'pedestal side table',.19,0,.54);
      spindle(table,'tapered oak base',finish.wood,0,.17,0,.07,.15,.32);
      spindle(table,'round wood top',finish.oak,0,.35,0,.22,.22,.035,28);collider(table);
      const bench=ottoman(world(zone,'master ottoman',x,y,-7.13,Math.PI),1.04);collider(bench);
    }
    sources.push(rec);sourceSet.add(rec);visualBeds.push(bed);rooms.set(r.id,state);
    entries.push({id:r.id,label:r.label,level:r.level,center:bed.position.clone(),area:rec.box.getSize(new T.Vector3()),styledFootprint:bed.userData.footprint_m});
  }
  for(const [id,x,z,w,d,angle,display] of runs){
    const room=rooms.get(id);if(!room)continue;
    const base=datum(room.r),y=support(x,z,base),top=ceiling(x,z,base);
    // Use actual source cabinet crowns if a roof-layer underside cannot be sampled.
    const rack=world(room.zone,'fitted wardrobe',x,Number.isFinite(y)?y:base,z,angle);
    rack.updateWorldMatrix(true,false);
    const footprint=new T.Box3().setFromCenterAndSize(rack.position,new T.Vector3(Math.abs(Math.cos(angle))*w+Math.abs(Math.sin(angle))*d,8,Math.abs(Math.sin(angle))*w+Math.abs(Math.cos(angle))*d));
    const replaced=records.filter(o=>{
      if(o.layer.level!==room.r.level||!/^FU - 00[25]$/.test(o.mesh.userData.ifc?.name))return false;
      o.box.getCenter(centre);
      const oldGroundBay=id==='G-BEDROOM'&&centre.x+origin.x>=116.10&&centre.x+origin.x<=118.61&&
        centre.z+origin.z>=-10.075&&centre.z+origin.z<=-9.447;
      return (oldGroundBay||(footprint.intersectsBox(o.box)&&o.box.max.y>base+.05))&&o.box.min.y>=base-.02;
    });
    const crown=Math.max(base,...replaced.map(o=>o.box.max.y));
    const height=Number.isFinite(top)?top-y-.025:crown-y;
    if(!Number.isFinite(y)||!Number.isFinite(height)||height<2.05||height>3.65){room.zone.remove(rack);continue;}
    wardrobe(rack,w,d,height,display,room.channels.accent,id);collider(rack);room.wardrobes++;room.wardrobeHeights.push(height);
    for(const rec of replaced)sourceSet.add(rec);
  }

  const suite=rooms.get('F-MASTER');
  if(suite?.wardrobes===3){
    const x=117.31,z=-11.75,h=ceiling(x,z,3.3);
    if(Number.isFinite(h)){
      const mount=world(suite.zone,'walk-in ring pendant',x,h,z);
      spindle(mount,'ceiling canopy',finish.bronze,0,-.014,0,.075,.075,.028);
      for(const dz of [-.61,.61]){
        spindle(mount,'bronze pendant stem',finish.bronze,0,-.18,dz,.009,.009,.36);
        spindle(mount,'ivory drum pendant',suite.channels.ambient,0,-.44,dz,.24,.24,.18,36);
        for(const sy of [-.53,-.35]){
          const rim=new T.Mesh(new T.CylinderGeometry(.244,.244,.012,36,1,true),finish.bronze);
          rim.name='bronze drum rim';rim.position.set(0,sy,dz);mount.add(rim);
        }
      }
      const iy=support(117.64,-11.55,3.3);
      if(Number.isFinite(iy)){
        const island=world(suite.zone,'glass display island',117.64,iy,-11.55);
        collider(block(island,'fluted walnut island',finish.wood,0,.405,0,.62,.78,1.03,.045));
        for(const dz of [-.524,.524])for(const sy of [.24,.48,.70])block(island,'island drawer pull',finish.brass,0,sy,dz,.32,.014,.023);
        block(island,'display tray',finish.taupe,0,.81,0,.56,.042,.97);
        for(let i=1;i<5;i++)block(island,'tray partition',finish.wood,0,.844,-.49+i*.196,.55,.046,.01);
        block(island,'central tray divider',finish.wood,0,.844,0,.012,.046,.97);
        const topMaterial=new T.MeshPhysicalMaterial({color:0xcad4d0,transparent:true,opacity:.23,roughness:.12,depthWrite:false});
        block(island,'glazed island top',topMaterial,0,.88,0,.62,.015,1.03,.006);
      }
    }
  }
  // Three non-shadow-casting lights are shared across rooms. Distant rooms
  // retain material-based lighting. Walking between bedrooms reassigns the pool.
  const pool=['ambient','left','right'].map(key=>{const light=new T.PointLight(0xffbd83,0,5,2);light.name='2700K bedroom '+key;scene.add(light);return light;});
  let night=false,enabled=true,layers={ambient:true,task:true,accent:true},active=null;
  function lightRoom(room){
    const show=enabled&&room.zone.visible&&root.visible;
    for(const [key,m] of Object.entries(room.channels)){
      const value=key==='accent'?layers.accent:key==='ambient'?layers.ambient*room.controls.ambient:layers.task&&room.controls[key];
      m.emissiveIntensity=show&&value?(night?1.65:.30)*Number(value):0;
    }
  }
  function focus(position){
    let closest=null,best=Infinity;
    const x=position.x+origin.x,z=position.z+origin.z;
    for(const room of rooms.values()){
      if(!room.zone.visible||!root.visible)continue;
      const b=room.bed.position;
      // Local point lights must not illuminate the sitting room through the
      // shared wall when the visitor leaves a bedroom. Cabinet LEDs retain
      // their material illumination independently of this light pool.
      const inDressing=room===suite&&x>=115.78&&x<=118.60&&z>=-13.64&&z<=-9.45;
      if(position.y<b.y||position.y>b.y+3.3||(!inDressing&&!insidePolygon([x,z],room.r.outline)))continue;
      const distance=(b.x-position.x)**2+(b.z-position.z)**2+3*(b.y+1.5-position.y)**2;
      if(distance<best){best=distance;closest=room;}
    }
    if(sittingMirror)sittingMirror.userData.nearViewer=closest===suite&&position.distanceToSquared(mirrorCentre)<25;
    if(best>64)closest=null;
    if(closest!==active){active=closest;syncPool();}
  }
  function syncPool(){
    const room=active;
    pool.forEach((light,i)=>{
      const key=['ambient','left','right'][i],lamp=room?.lamps.find(l=>l.key===key);
      light.visible=!!room&&root.visible&&room.zone.visible&&enabled&&(i===0?layers.ambient&&room.controls.ambient>0:layers.task&&room.controls[key]&&!!lamp);
      if(!light.visible)return;
      if(i===0){light.position.copy(room.bed.position);light.position.y+=2.30;}
      else{lamp.anchor.getWorldPosition(light.position);light.position.y+=.96;}
      light.intensity=(night?1:.34)*(i===0?9*room.controls.ambient:2.6);
    });
  }
  function update(opts={}){
    night=opts.night??night;enabled=opts.enabled??enabled;layers={...layers,...opts.lightLayers};
    if(opts.furnitureVisible!==undefined)root.visible=opts.furnitureVisible;
    for(const room of rooms.values()){
      if(opts.floor)room.zone.visible=opts.walking||opts.floor==='all'||opts.floor===room.r.level;
      lightRoom(room);
    }
    syncPool();
  }
  function control(id,key,value){
    const room=rooms.get(id);if(!room||!Object.hasOwn(room.controls,key))return;
    room.controls[key]=key==='ambient'?Math.max(0,Math.min(1,value)):!!value;
    lightRoom(room);syncPool();
  }
  return {group:root,visualBeds,sources,sourceSet,entries,rooms,collisionBoxes,update,focus,control,
    circulationCorrections:[],circulationReviews:[],phase16:true};
}
