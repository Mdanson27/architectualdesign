import {LOCATIONS,FACE_NAMES,MAX_MANIFEST_BYTES,validatePanoramaManifest,selectView,readBounded,loadFace} from './phase18-panorama-policy.js';
const $=id=>document.getElementById(id),base=import.meta.env.BASE_URL,picture=$('picture'),room=$('room'),light=$('light'),mode=$('mode');
let manifest=null,current=0,controller=null,serial=0,objectURL=null,drag=null;
const params=new URLSearchParams(location.search);
for(const l of LOCATIONS){const o=document.createElement('option');o.value=l.id;o.textContent=l.label;room.append(o);}
if(LOCATIONS.some(l=>l.id===params.get('room')))room.value=params.get('room');
if(params.get('light')==='night')light.value='night';
if(params.get('mode')==='static')mode.value='static';
function release(){picture.hidden=true;picture.removeAttribute('src');if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}}
function controls(enabled){for(const id of ['previous','next','up','down'])$(id).disabled=!enabled||mode.value==='static';}
async function show(){
 const token=++serial;controller?.abort();controller=new AbortController();release();controls(false);
 if(!manifest)return;
 const view=selectView(manifest,room.value,light.value);if(!view){$('status').textContent='No verified capture is available for this location and lighting.';$('direction').textContent='';return;}
 if(mode.value==='static')current=0;
 const f=view.faces[current];$('direction').textContent=FACE_NAMES[current];$('status').textContent='Loading one model image…';
 let url=null;
 try{const blob=await loadFace(f,{base,signal:controller.signal});if(token!==serial)return;url=URL.createObjectURL(blob);
 const image=new Image();image.src=url;await image.decode();if(token!==serial){URL.revokeObjectURL(url);return;}
 if(image.naturalWidth!==view.width||image.naturalHeight!==view.height)throw Error('Image size mismatch');
 objectURL=url;picture.src=url;picture.hidden=false;controls(true);$('status').textContent=LOCATIONS.find(l=>l.id===view.id).label+' · '+view.light+' · model capture';
 }catch(e){if(url&&url!==objectURL)URL.revokeObjectURL(url);if(token===serial)$('status').textContent='Capture could not be loaded. Select another view or retry.';}
}
function turn(delta){current=((current<4?current:0)+delta+4)%4;show();}
$('previous').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);$('up').onclick=()=>{current=4;show();};$('down').onclick=()=>{current=5;show();};
for(const el of [room,light,mode])el.addEventListener('change',()=>{current=0;show();});
$('stage').addEventListener('pointerdown',e=>{drag=e.clientX;});$('stage').addEventListener('pointerup',e=>{if(drag!==null&&mode.value==='panorama'&&Math.abs(e.clientX-drag)>40)turn(e.clientX>drag?-1:1);drag=null;});
$('stage').addEventListener('pointercancel',()=>drag=null);
window.addEventListener('pagehide',()=>{serial++;controller?.abort();release();});
controls(false);
try{const response=await fetch(base+'phase18-panoramas/manifest.json',{cache:'no-cache'}),bytes=await readBounded(response,MAX_MANIFEST_BYTES);manifest=validatePanoramaManifest(JSON.parse(new TextDecoder().decode(bytes)));$('coverage').textContent=manifest.views.length+' of '+LOCATIONS.length*2+' planned location/lighting combinations captured. Six directions per available view. No continuous spherical projection in this version.';await show();}
catch(e){$('status').textContent='Model capture catalog unavailable. Interactive 3D remains available on supported devices.';$('coverage').textContent='No substitute or unverified images are shown.';}
