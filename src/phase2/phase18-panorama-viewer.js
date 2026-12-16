import {LOCATIONS,FACE_NAMES,MAX_MANIFEST_BYTES,validatePanoramaManifest,selectView,readBounded,loadFace} from './phase18-panorama-policy.js';
import {projectCube} from './phase1822-cube-projection.js';
const $=id=>document.getElementById(id),base=import.meta.env.BASE_URL,picture=$('picture'),canvas=$('projection'),room=$('room'),light=$('light'),mode=$('mode');
const params=new URLSearchParams(location.search),review=params.has('review')&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const folder=review?'phase1822-review-panoramas':'phase18-panoramas';
const fetcher=(url,opts)=>fetch(review?url.replace(base+'phase18-panoramas/',base+folder+'/'):url,opts);
let manifest=null,current=0,controller=null,serial=0,objectURL=null,drag=null,cube=null,yaw=0,pitch=0,pending=null,ctx=null;
try{ctx=canvas.getContext('2d',{alpha:false});}catch{}
if(!ctx)mode.querySelector('option[value="continuous"]').disabled=true;
if(review){const warning=document.createElement('p');warning.textContent='LOCAL REVIEW ONLY: actual model materials with limited local lights and live reflections disabled. Lighting and visual approval pending.';warning.style.color='#ffd0a0';$('stage').before(warning);}
for(const l of LOCATIONS){const o=document.createElement('option');o.value=l.id;o.textContent=l.label;room.append(o);}
if(LOCATIONS.some(l=>l.id===params.get('room')))room.value=params.get('room');
if(params.get('light')==='night')light.value='night';
if(params.get('mode')==='static')mode.value='static';
function release(){picture.hidden=true;picture.removeAttribute('src');canvas.hidden=true;cube=null;if(pending!==null){cancelAnimationFrame(pending);pending=null;}if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}}
function controls(enabled){for(const id of ['previous','next','up','down'])$(id).disabled=!enabled||mode.value==='static';}
function draw(){if(!cube||pending!==null||document.hidden)return;pending=requestAnimationFrame(()=>{pending=null;if(!cube)return;const img=ctx.createImageData(canvas.width,canvas.height);projectCube({faces:cube.faces,size:cube.size,width:canvas.width,height:canvas.height,yaw,pitch,pixels:img.data});ctx.putImageData(img,0,0);});}
async function decode(f,view,signal){const blob=await loadFace(f,{base,signal,fetcher});const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==view.width||img.naturalHeight!==view.height)throw Error('Image size mismatch');return {img,url};}catch(e){URL.revokeObjectURL(url);throw e;}}
async function show(){
 const token=++serial;controller?.abort();controller=new AbortController();const signal=controller.signal;release();controls(false);
 if(!manifest)return;
 const view=selectView(manifest,room.value,light.value);if(!view){$('status').textContent='No capture is available for this location and lighting.';$('direction').textContent='';return;}
 if(mode.value==='static')current=0;
 $('status').textContent=mode.value==='continuous'?'Loading six verified model faces sequentially…':'Loading one model image…';
 try{
 if(mode.value==='continuous'&&ctx){
  const tmp=document.createElement('canvas');tmp.width=tmp.height=view.width;const c=tmp.getContext('2d',{willReadFrequently:true}),faces=[];
  for(const f of view.faces){const {img,url}=await decode(f,view,signal);try{if(token!==serial)return;c.drawImage(img,0,0);faces.push(c.getImageData(0,0,view.width,view.height).data);}finally{URL.revokeObjectURL(url);}}
  if(token!==serial)return;cube={faces,size:view.width};yaw=0;pitch=0;canvas.hidden=false;$('direction').textContent='Drag to turn';draw();
 }else{
  const f=view.faces[current],{url}=await decode(f,view,signal);if(token!==serial){URL.revokeObjectURL(url);return;}objectURL=url;picture.src=url;picture.hidden=false;$('direction').textContent=FACE_NAMES[current];
 }
 controls(true);$('status').textContent=LOCATIONS.find(l=>l.id===view.id).label+' · '+view.light+(review?' · review capture':' · model capture');
 }catch(e){if(token===serial){release();$('status').textContent='Capture could not be loaded. Select another view or retry.';}}
}
function turn(delta){if(cube){yaw+=delta*Math.PI/4;draw();return;}current=((current<4?current:0)+delta+4)%4;show();}
function tilt(delta){if(cube){pitch=Math.max(-Math.PI/2+.01,Math.min(Math.PI/2-.01,pitch+delta*Math.PI/6));draw();return;}current=delta>0?4:5;show();}
$('previous').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);$('up').onclick=()=>tilt(1);$('down').onclick=()=>tilt(-1);$('retry').onclick=show;
for(const el of [room,light,mode])el.addEventListener('change',()=>{current=0;show();});
$('stage').addEventListener('pointerdown',e=>{if(mode.value==='static')return;drag={x:e.clientX,y:e.clientY};if(cube)$('stage').setPointerCapture?.(e.pointerId);});
$('stage').addEventListener('pointermove',e=>{if(!drag||!cube)return;yaw-=(e.clientX-drag.x)*.008;pitch=Math.max(-1.56,Math.min(1.56,pitch+(e.clientY-drag.y)*.008));drag={x:e.clientX,y:e.clientY};draw();});
$('stage').addEventListener('pointerup',e=>{if(drag&&!cube&&mode.value==='panorama'&&Math.abs(e.clientX-drag.x)>40)turn(e.clientX>drag.x?-1:1);drag=null;});
$('stage').addEventListener('pointercancel',()=>drag=null);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});
window.addEventListener('pagehide',()=>{serial++;controller?.abort();release();});
controls(false);
try{const response=await fetch(base+folder+'/manifest.json',{cache:'no-cache'}),bytes=await readBounded(response,MAX_MANIFEST_BYTES);manifest=validatePanoramaManifest(JSON.parse(new TextDecoder().decode(bytes)),{allowReview:review});if(review&&!manifest.reviewOnly)throw Error('Expected review catalog');if(!params.has('room')&&!selectView(manifest,room.value,light.value)&&manifest.views.length){room.value=manifest.views[0].id;light.value=manifest.views[0].light;}$('coverage').textContent=manifest.views.length+' of '+LOCATIONS.length*2+' planned location/lighting combinations captured. Directional and static modes load one face; continuous mode loads six bounded images.';await show();}
catch(e){$('status').textContent='Model capture catalog unavailable. Interactive 3D remains available on supported devices.';$('coverage').textContent='No substitute or unverified images are shown.';}
