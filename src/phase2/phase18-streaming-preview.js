import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STAGE1_PLAN_SKETCHES,polygonBounds} from './stage1-plan-crosswalk.js';
import {fetchSpatialManifest,createSpatialAssetLoader} from './phase18-spatial-loader.js';
import {createSpatialStreamer} from './phase18-spatial-streamer.js';
const $=id=>document.getElementById(id),local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa');
if(!local){$('status').textContent='This page is restricted to local QA.';for(const el of document.querySelectorAll('button,select'))el.disabled=true;}
else{
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xadc5ce);
 scene.add(new THREE.HemisphereLight(0xffffff,0x7a7165,2.2));
 const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(10,20,6);scene.add(sun);
 const root=new THREE.Group();scene.add(root);root.position.set(-114,0,7);
 const camera=new THREE.PerspectiveCamera(55,1,.05,250),renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'default'});renderer.setPixelRatio(1);$('view').append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;
 let dirty=true,streamer=null,controller=null,run=0,manifest=null;
 function render(){if(dirty&&!document.hidden){dirty=false;const w=$('view').clientWidth,h=$('view').clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);}requestAnimationFrame(render);}
 controls.addEventListener('change',()=>{dirty=true;});window.addEventListener('resize',()=>{dirty=true;});
 const assetURL=p=>import.meta.env.BASE_URL+p.replace(/^\//,''),assetLoader=createSpatialAssetLoader({loader:new GLTFLoader(),assetURL});
 function release(gltf){const g=gltf.scene;root.remove(g);const geometries=new Set(),materials=new Set();g.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});const textures=new Set();for(const m of materials){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}for(const t of textures)t.dispose();for(const geo of geometries)geo.dispose();dirty=true;}
 function report(s){$('status').textContent=JSON.stringify({...s,loader:assetLoader.status(),rendererCounts:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}},null,2);if(s.ready)dirty=true;}
 function selectRoom(id){const r=STAGE1_PLAN_SKETCHES[id],b=polygonBounds(r.vertices),x=(b.minX+b.maxX)/2-114,z=(b.minZ+b.maxZ)/2+7,y=r.floor==='first'?3.3:0;controls.target.set(x,y+1,z);camera.position.set(x+5,y+5,z+5);controls.update();dirty=true;return streamer.setRoom(id);}
 async function start(id){
  if(streamer){selectRoom(id);return;}
  const token=++run;controller?.abort();controller=new AbortController();$('status').textContent='Verifying spatial manifest...';
  try{manifest??=await fetchSpatialManifest({assetURL,signal:controller.signal});if(token!==run)return;
   streamer=createSpatialStreamer({manifest,load:assetLoader.load,attach:gltf=>{root.add(gltf.scene);},release,onChange:report});
   selectRoom(id);
  }catch(e){if(token===run)$('status').textContent=String(e);}
 }
 function stop(){run++;controller?.abort();controller=null;streamer?.close();streamer=null;dirty=true;}
 for(const id of Object.keys(STAGE1_PLAN_SKETCHES)){const option=document.createElement('option');option.value=id;option.textContent=id;$('room').append(option);}
 $('start').onclick=()=>start($('room').value);$('retry').onclick=()=>streamer?.retry();$('stop').onclick=stop;
 document.addEventListener('visibilitychange',()=>{streamer?.setPaused(document.hidden);if(!document.hidden)dirty=true;});
 renderer.domElement.addEventListener('webglcontextlost',()=>streamer?.setPaused(true));renderer.domElement.addEventListener('webglcontextrestored',()=>{streamer?.setPaused(document.hidden);dirty=true;});
 window.addEventListener('pagehide',stop);
 window.__AutoMindsStreamingQA={start,stop,status:()=>streamer?.status()??null,loaderStatus:assetLoader.status,renderCounts:()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures})};
 controls.target.set(0,1,0);camera.position.set(5,5,5);controls.update();render();
}
