import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STAGE1_PLAN_SKETCHES,polygonBounds} from './stage1-plan-crosswalk.js';
import {fetchSpatialManifest,createSpatialAssetLoader} from './phase18-spatial-loader.js';
import {createSpatialStreamer} from './phase18-spatial-streamer.js';
import {createResourceLifecycle,createLifecycleAssetAdapter} from './phase18-resource-lifecycle.js';
import {createFrameScheduler} from './phase18-frame-scheduler.js';
const $=id=>document.getElementById(id),local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa');
if(!local){$('status').textContent='This page is restricted to local QA.';for(const el of document.querySelectorAll('button,select'))el.disabled=true;}
else{
 const inspection=new URLSearchParams(location.search).has('inspection');
 if(inspection)document.querySelector('p').textContent='LOCAL SOURCE-ONLY ROOM INSPECTION — exact intersecting IFC fragments; incomplete building, no walking, no verified collisions, no production furnishings or lighting. Do not use for architectural acceptance.';
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xadc5ce);
 scene.add(new THREE.HemisphereLight(0xffffff,0x7a7165,2.2));
 const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(10,20,6);scene.add(sun);
 const root=new THREE.Group();scene.add(root);root.position.set(-114,0,7);
 const camera=new THREE.PerspectiveCamera(55,1,.05,250),renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'default'});renderer.setPixelRatio(1);$('view').append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;
 let dirty=true,streamer=null,controller=null,run=0,manifest=null,draining=Promise.resolve(),lost=false;
 const lifecycle=createResourceLifecycle({maxEstimatedBytes:inspection?32*1024*1024:96*1024*1024});
 const scheduler=createFrameScheduler({frame:()=>{if(dirty&&!document.hidden&&!lost){dirty=false;const w=$('view').clientWidth,h=$('view').clientHeight;if(w>0&&h>0){const scale=inspection?Math.min(.65,Math.sqrt(500000/(w*h))):1;renderer.setPixelRatio(scale);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);}}return false;},profile:()=>0,idleTailMs:0,allowProbe:()=>false});
 function wake(){dirty=true;scheduler.invalidate(0);}
 controls.addEventListener('change',wake);window.addEventListener('resize',wake);
 const assetURL=p=>import.meta.env.BASE_URL+p.replace(/^\//,''),assetLoader=createSpatialAssetLoader({loader:new GLTFLoader(),assetURL});
 const owned=createLifecycleAssetAdapter({lifecycle,load:assetLoader.load,attachRoot:root,ownedImages:true});
 function report(s){$('status').textContent=JSON.stringify({...s,loader:assetLoader.status(),resources:lifecycle.status(),rendererCounts:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}},null,2);if(s.ready)wake();}
 function selectRoom(id){const r=STAGE1_PLAN_SKETCHES[id],b=polygonBounds(r.vertices),x=(b.minX+b.maxX)/2-114,z=(b.minZ+b.maxZ)/2+7,y=r.floor==='first'?3.3:0;controls.target.set(x,y+1,z);camera.position.set(x+5,y+5,z+5);controls.update();wake();return streamer.setRoom(id);}
 async function start(id){
  if(streamer){selectRoom(id);return;}
  const token=++run;controller?.abort();controller=new AbortController();$('status').textContent='Verifying spatial manifest...';
  try{await draining;if(token!==run)return;manifest??=await fetchSpatialManifest({assetURL,signal:controller.signal,inspection});if(token!==run)return;
   streamer=createSpatialStreamer({manifest,load:owned.load,attach:owned.attach,release:gltf=>{owned.release(gltf);wake();},policy:inspection?{maxResidentSourceBytes:8*1024*1024,maxConcurrent:1,maxNeighbors:0}:undefined,onChange:s=>{if(token===run)report(s);}});
   streamer.setPaused(lost||document.hidden);
   selectRoom(id);
  }catch(e){if(token===run)$('status').textContent=String(e);}
 }
 function stop(){const token=++run;controller?.abort();controller=null;const prior=streamer;streamer=null;wake();draining=Promise.all([draining,prior?.close()]).then(()=>{if(token===run){renderer.renderLists.dispose();lifecycle.trimCache(0);$('status').textContent=JSON.stringify({stopped:true,resources:lifecycle.status()},null,2);}});return draining;}
 function recover(){streamer?.setPaused(true);lifecycle.recover();wake();return lifecycle.status();}
 for(const id of Object.keys(STAGE1_PLAN_SKETCHES)){const option=document.createElement('option');option.value=id;option.textContent=id;$('room').append(option);}
 $('start').onclick=()=>start($('room').value);$('retry').onclick=()=>{streamer?.setPaused(lost||document.hidden);streamer?.retry();};$('stop').onclick=stop;
 document.addEventListener('visibilitychange',()=>{streamer?.setPaused(lost||document.hidden);scheduler.setPaused(lost||document.hidden);if(!document.hidden)wake();});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;scheduler.setPaused(true);recover();});renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;streamer?.setPaused(document.hidden);scheduler.setPaused(document.hidden);wake();});
 window.addEventListener('pagehide',e=>{if(!e.persisted){scheduler.dispose();stop();}});
 window.__AutoMindsStreamingQA={start,stop,recover,resourceStatus:lifecycle.status,status:()=>streamer?.status()??null,loaderStatus:assetLoader.status,renderCounts:()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,scheduler:scheduler.status()})};
 controls.target.set(0,1,0);camera.position.set(5,5,5);controls.update();scheduler.setPaused(document.hidden);wake();
}
