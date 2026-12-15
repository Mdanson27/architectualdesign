import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STAGE1_PLAN_SKETCHES,polygonBounds} from './stage1-plan-crosswalk.js';
import {fetchSpatialManifest,createSpatialAssetLoader} from './phase18-spatial-loader.js';
import {createSpatialStreamer} from './phase18-spatial-streamer.js';
import {createResourceLifecycle,createLifecycleAssetAdapter} from './phase18-resource-lifecycle.js';
const $=id=>document.getElementById(id),local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa');
if(!local){$('status').textContent='This page is restricted to local QA.';for(const el of document.querySelectorAll('button,select'))el.disabled=true;}
else{
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xadc5ce);
 scene.add(new THREE.HemisphereLight(0xffffff,0x7a7165,2.2));
 const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(10,20,6);scene.add(sun);
 const root=new THREE.Group();scene.add(root);root.position.set(-114,0,7);
 const camera=new THREE.PerspectiveCamera(55,1,.05,250),renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'default'});renderer.setPixelRatio(1);$('view').append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;
 let dirty=true,streamer=null,controller=null,run=0,manifest=null,draining=Promise.resolve(),lost=false;
 const lifecycle=createResourceLifecycle({maxEstimatedBytes:96*1024*1024});
 function render(){if(dirty&&!document.hidden&&!lost){dirty=false;const w=$('view').clientWidth,h=$('view').clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);}requestAnimationFrame(render);}
 controls.addEventListener('change',()=>{dirty=true;});window.addEventListener('resize',()=>{dirty=true;});
 const assetURL=p=>import.meta.env.BASE_URL+p.replace(/^\//,''),assetLoader=createSpatialAssetLoader({loader:new GLTFLoader(),assetURL});
 const owned=createLifecycleAssetAdapter({lifecycle,load:assetLoader.load,attachRoot:root,ownedImages:true});
 function report(s){$('status').textContent=JSON.stringify({...s,loader:assetLoader.status(),resources:lifecycle.status(),rendererCounts:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}},null,2);if(s.ready)dirty=true;}
 function selectRoom(id){const r=STAGE1_PLAN_SKETCHES[id],b=polygonBounds(r.vertices),x=(b.minX+b.maxX)/2-114,z=(b.minZ+b.maxZ)/2+7,y=r.floor==='first'?3.3:0;controls.target.set(x,y+1,z);camera.position.set(x+5,y+5,z+5);controls.update();dirty=true;return streamer.setRoom(id);}
 async function start(id){
  if(streamer){selectRoom(id);return;}
  const token=++run;controller?.abort();controller=new AbortController();$('status').textContent='Verifying spatial manifest...';
  try{await draining;if(token!==run)return;manifest??=await fetchSpatialManifest({assetURL,signal:controller.signal});if(token!==run)return;
   streamer=createSpatialStreamer({manifest,load:owned.load,attach:owned.attach,release:gltf=>{owned.release(gltf);dirty=true;},onChange:s=>{if(token===run)report(s);}});
   streamer.setPaused(lost||document.hidden);
   selectRoom(id);
  }catch(e){if(token===run)$('status').textContent=String(e);}
 }
 function stop(){const token=++run;controller?.abort();controller=null;const prior=streamer;streamer=null;dirty=true;draining=Promise.all([draining,prior?.close()]).then(()=>{if(token===run){renderer.renderLists.dispose();lifecycle.trimCache(0);$('status').textContent=JSON.stringify({stopped:true,resources:lifecycle.status()},null,2);}});return draining;}
 function recover(){streamer?.setPaused(true);lifecycle.recover();dirty=true;return lifecycle.status();}
 for(const id of Object.keys(STAGE1_PLAN_SKETCHES)){const option=document.createElement('option');option.value=id;option.textContent=id;$('room').append(option);}
 $('start').onclick=()=>start($('room').value);$('retry').onclick=()=>{streamer?.setPaused(lost||document.hidden);streamer?.retry();};$('stop').onclick=stop;
 document.addEventListener('visibilitychange',()=>{streamer?.setPaused(lost||document.hidden);if(!document.hidden)dirty=true;});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;recover();});renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;streamer?.setPaused(document.hidden);dirty=true;});
 window.addEventListener('pagehide',stop);
 window.__AutoMindsStreamingQA={start,stop,recover,resourceStatus:lifecycle.status,status:()=>streamer?.status()??null,loaderStatus:assetLoader.status,renderCounts:()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures})};
 controls.target.set(0,1,0);camera.position.set(5,5,5);controls.update();render();
}
