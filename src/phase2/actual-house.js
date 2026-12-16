import {installClaraRooms} from "./clara-room-fittings.js";
import {WET_ROOM_DISPLAY_SHEETS} from './phase17-wet-fittings.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import './actual-house.css';
import {installImmersiveSidebar} from './phase18-immersive-sidebar.js';
import {createPhase18Diagnostics,estimateSceneResources} from './phase18-diagnostics.js';
import {readDeviceHints,readGraphicsCapabilities,classifyDevice,limitDevicePixelRatio} from './phase18-device-capabilities.js';
import {createBedroomInstallation} from './phase16-bedrooms.js';
import {insidePolygon} from './stage1-plan-crosswalk.js';
import {BEDROOMS,MASTER_BATH} from './phase16-plan.js';
import {createCuratedSiteContext,auditSourceContext} from './site-context.js';
import {createSiteWalkSupport} from './site-walk-support.js';
import {createIFCWindowGlazing} from './window-glazing.js';
import {createSourceStairSafety} from './stair-safety.js';
import {auditFacadeInfills} from './facade-infills.js';
import {sourceSlabSeamSupport} from './threshold-support.js';
import {isWalkableSourceSurface} from './walkable-floor.js';
import {organizeSourceSittingFurniture} from './circulation-furniture.js';
import {createDoorSystem} from './functional-doors.js';
import {revealObstructedDoors} from './door-apertures.js';
import {createPlanDiningFurniture} from './dining-furnishings.js';
import {createSourceBalconyRestoration} from './balcony-restoration.js';
import {createHouseLighting} from './lighting-system.js';
import {applyStudioAnneScheme,STUDIO_ANNE_SCHEMES,applyStudioAnneFloorPreview} from './studio-anne-brief.js';
import {PLAN_ROUTE_TARGETS,findPhysicalRoute} from './circulation-routes.js';
import {buildStage1RoomAudit} from './stage1-room-audit.js';
import {createStage2RoomFloorPreview} from './stage2-room-finishes.js';
import {createStage2SurfaceSystem} from './stage2-surface-system.js';
import {createStage3KitchenSystem} from './stage3-kitchen-system.js';
import {createStage4LivingDining} from './stage4-living-dining.js';
import {createStage5BedroomsStudy} from './stage5-bedroom-study.js';
import {createStage6WetAreas} from './stage6-wet-areas.js';
import {createStage7StairsBalconiesLighting} from './stage7-stairs-balconies-lighting.js';
import {createStage8ExteriorLandscape} from './stage8-exterior-landscape.js';
import {activateIntegratedHouseDesign} from './production-design.js';
import {productionPixelRatio} from './stage9-quality-policy.js';
import {createAdaptiveGraphics,graphicsPixelRatio} from './phase12-adaptive-graphics.js';
import {createCompressedAssetLoader} from './phase13-compressed-assets.js';
import {drawStudioTexture,STUDIO_TEXTURE_NAMES} from './phase13-studio-textures.js';
import {loadStudioKTX2} from './phase13-ktx2.js';
import {chooseStudioTextureResolution,textureMipBytes,textureAnisotropy} from './phase18-texture-policy.js';
import {preloadOfflineFurniture,offlineFurnitureStatus,clearOfflineFurniture} from './phase18-offline-furniture.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {auditFurniture} from './phase14abc-integration.js';
import {createPhase15Integration} from './phase15-integration.js';
import {createPhase10Renderer,createPhase10SpatialIndex} from './phase10-render-optimizer.js';
import {createLightweightMaterials} from './phase18-lightweight-materials.js';
import {createVisibilityPass,roomVisibilityContext} from './phase18-visibility.js';
import {createCollisionRaycaster} from './phase18-collision.js';
import {createFrameScheduler} from './phase18-frame-scheduler.js';
import {createGraphicsModes,installGraphicsModeControls} from './phase18-graphics-modes.js';
import {STAGE1_PLAN_SKETCHES,polygonBounds} from './stage1-plan-crosswalk.js';
import {FACE_NAMES,MAX_IMAGE_EDGE} from './phase18-panorama-policy.js';
import {createReliableRequests,createRecoveryPolicy} from './phase18-recovery.js';
import {createPhase11Residency,loadLayersInOrder,loadingConcurrency} from './phase11-residency.js';
import {createPlanCirculationCorrections} from './plan-circulation.js';
import {implementOpenPlanMaidAccess,createMainEntranceWallFinish} from './open-plan-access.js';

/**
 * Actual-house interactive viewer.
 * Models use original architect IFC coordinates. Appearance is an approximate
 * material treatment of source geometry. Do NOT confuse render styling with IFC truth.
 */
const $ = id => document.getElementById(id);
// Use Vite's base URL for all static assets (project-root deployment on GitHub Pages).
const assetURL = file => import.meta.env.BASE_URL + String(file).replace(/^\/+/, '');
const publicPreview = import.meta.env.VITE_PUBLIC_PREVIEW === 'true';
const qaPage=new URLSearchParams(location.search).has('qa')&&
 (location.hostname==='localhost'||location.hostname==='127.0.0.1');
const phase18RecoveryEnabled=qaPage&&new URLSearchParams(location.search).has('recovery');
const phase18StartupQA=qaPage&&new URLSearchParams(location.search).has('startup');
const phase1820Probe=qaPage&&new URLSearchParams(location.search).has('startupProbe');
const phase1820Stages=[];
function mark1820(stage,extra={}){if(phase1820Probe){phase1820Stages.push({stage,ms:performance.now(),...extra});console.info('[Phase 18.20]',stage,JSON.stringify(extra));}}
const phase18Recovery=phase18RecoveryEnabled?createRecoveryPolicy():null;
const phase18LoadAbort=new AbortController();
const phase18Requests=phase18RecoveryEnabled?createReliableRequests({onStatus:s=>{if($('progressLabel'))$('progressLabel').textContent='Connection interrupted · retry '+s.attempt+' of 3';}}):null;
const phase18Diag=createPhase18Diagnostics({enabled:qaPage&&new URLSearchParams(location.search).has('diagnostics')});
if(publicPreview&&!qaPage)document.documentElement.classList.add('production-design');
if(publicPreview){
 // Private plans and client render references are intentionally excluded from the public site.
 for(const id of ['drawingsBtn','referenceBtn'])$(id).style.display='none';
 document.title='AutoMinds Spaces | Interactive House Preview';
}
const sourceLevels = {ground:0, first:3.3, second:6.6};
const levelNames = {ground:'GROUND FLOOR',first:'FIRST FLOOR',second:'ROOF LEVEL'};
const refs = [
 ['R01','Foyer Staircase'],['R02','Open-Plan Kitchen, Dining & Living'],
 ['R03','Main Living Room'],['R04','Second Living Room'],['R05','Master Bedroom'],
 ['R06','Master Walk-In Closet'],['R07','Master Dressing Room'],
 ['R08','Master Bathroom · Double Vanity'],['R09','Master Bathroom · Shower'],
 ['R10','Ground-Floor Bedroom 1'],['R11','First-Floor Bedroom 2'],
 ['R12','First-Floor Bedroom 3 Sleeping'],['R13','Bedroom 3 Dressing Retreat'],
 ['R14','Study Room Area']
];
let phase18Hints=readDeviceHints(window),phase18Gpu=null;
let phase18Device=classifyDevice(phase18Hints),phase18ContextLost=false,phase18ContextLosses=0;
let phase12ReferenceCapture=qaPage&&(new URLSearchParams(location.search).has('panoramaCapture')||phase1820Probe);
const phase18ModesEnabled=qaPage&&new URLSearchParams(location.search).has('graphics');
let phase18ModesUI=null,lastModeSample=null,lastModeLevel=null;
phase18Diag?.mark('renderer-create-start',{device:phase18Device});
let renderer;
try{
 renderer=new THREE.WebGLRenderer({
  ...phase18Device.rendererOptions,
  // Retain deterministic legacy reference captures in localhost QA only.
  ...(qaPage?{antialias:!new URLSearchParams(location.search).has('panoramaCapture'),powerPreference:'high-performance'}:{}),
  preserveDrawingBuffer:qaPage,alpha:false
 });
}catch(e){
 phase18Gpu=readGraphicsCapabilities(null);phase18Device=classifyDevice(phase18Hints,phase18Gpu);
 phase18Diag?.mark('renderer-unavailable',{device:phase18Device});
 fatal('Interactive 3D is unavailable on this browser or device. WebGL 2 is required. The lightweight non-3D viewer is not yet available.');
 throw e;
}
phase18Gpu=readGraphicsCapabilities(renderer.getContext());
phase18Device=classifyDevice(phase18Hints,phase18Gpu);
const phase12Graphics=createAdaptiveGraphics({initialLevel:phase18Device.initialLevel});
let graphicsStorage=null;try{graphicsStorage=window.localStorage;}catch{}
const phase18Modes=phase18ModesEnabled?createGraphicsModes({storage:graphicsStorage,device:()=>phase18Device,autoLevel:()=>phase12Graphics.status().level,onChange:()=>{phase18ModesUI?.update();wakeScheduledFrame();}}):null;
function resetModeTiming(){lastModeSample=null;phase18Modes?.suspend();}
function phase18PixelRatio(dpr,w,h){return phase18Modes?phase18Modes.pixelRatio(dpr,w,h,phase18Gpu):limitDevicePixelRatio(phase12Graphics.pixelRatio(dpr,w,h),w,h,phase18Gpu);}
function phase18DeviceStatus(){return {hints:phase18Hints,gpu:phase18Gpu,classification:phase18Device,contextLost:phase18ContextLost,contextLosses:phase18ContextLosses,graphics:phase12Graphics.status(),viewMode:phase18Modes?.status()??null,recovery:phase18Recovery?.status()??null,network:phase18Requests?.status()??null};}
renderer.domElement.addEventListener('webglcontextlost',()=>{phase18ContextLost=true;phase18ContextLosses++;if(phase18Recovery){const recovery=phase18Recovery.lost();if(recovery.state==='reload-required'){phase18LoadAbort.abort();phase18Requests.cancelAll();fatal('Repeated graphics context loss. Reload the viewer to try again.');}else toast('Graphics paused. Waiting for the browser to restore the rendering context.');}resetModeTiming();phase12Graphics.resetConservative();phase18Gpu=readGraphicsCapabilities(renderer.getContext());phase18Device=classifyDevice(phase18Hints,phase18Gpu);});
renderer.domElement.addEventListener('webglcontextrestored',()=>{phase18Gpu=readGraphicsCapabilities(renderer.getContext());phase18Device=classifyDevice(phase18Hints,phase18Gpu);const recovery=phase18Recovery?.restored();phase18ContextLost=recovery?.state==='reload-required';phase12Graphics.resetConservative();phase18Modes?.recover('webgl-context-restored');phase18ModesUI?.update();if(phase18Recovery&&!phase18ContextLost)toast('Graphics restored using conservative rendering settings.');});
const phase18Connection=navigator.connection??navigator.mozConnection??navigator.webkitConnection;
phase18Connection?.addEventListener?.('change',()=>{const wasWeak=phase18Device.weakNetwork;phase18Hints=readDeviceHints(window);phase18Device=classifyDevice(phase18Hints,phase18Gpu);if(!wasWeak&&phase18Device.weakNetwork)phase12Graphics.resetConservative();phase18ModesUI?.update();});
phase18Diag?.bindCanvas(renderer.domElement);
phase18Diag?.mark('renderer-created',{device:phase18DeviceStatus()});
renderer.setPixelRatio(phase18PixelRatio(window.devicePixelRatio||1,window.innerWidth,window.innerHeight));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.02;
renderer.shadowMap.enabled=false; // performance-appropriate for DANSON's 8GB RAM
$('viewport').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#bcd8dd');
scene.fog = new THREE.Fog('#bcd8dd',125,380);
const camera = new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.07,700);
camera.position.set(36,31,48);
const orbit = new OrbitControls(camera,renderer.domElement);
orbit.enableDamping=true;
orbit.dampingFactor=.06;
orbit.minDistance=2.1;
orbit.maxDistance=300;
orbit.maxPolarAngle=Math.PI-.07;
const fps = new PointerLockControls(camera,renderer.domElement);
const sourceRoot=new THREE.Group();scene.add(sourceRoot);
const hemi=new THREE.HemisphereLight(0xf9ffff,0xa99982,1.55);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2dd,2.25);sun.position.set(-32,50,25);scene.add(sun);
const fill=new THREE.DirectionalLight(0xc7e8f0,.55);fill.position.set(31,16,-38);scene.add(fill);
const earth=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshStandardMaterial({
 color:'#849b7e',roughness:1,metalness:0
}));
earth.rotation.x=-Math.PI/2;
earth.position.y=-5.75;earth.receiveShadow=true;scene.add(earth);
const grid=new THREE.GridHelper(260,130,0x90a8a2,0xc6d1c9);grid.position.y=-5.69;
grid.material.opacity=.16;grid.material.transparent=true;scene.add(grid);
const raycaster=new THREE.Raycaster();
const downcaster=new THREE.Raycaster();
const clock=new THREE.Clock();
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const phase13Assets=createCompressedAssetLoader({loader,assetURL,reliable:phase18Requests});
const keys={};
const world=new THREE.Vector3();
const state={
 sourceManifest:null,elements:{},stage1RoomAudit:null,stage1RoomOutline:null,origin:new THREE.Vector3(),
 layers:new Map(),meshes:[],floors:[],solids:[],doors:[],
 center:new THREE.Vector3(),bounds:new THREE.Box3(),architectureBounds:new THREE.Box3(),
 mode:'orbit',floor:'all',showDetails:true,showFurniture:true,
 showSurroundings:true,sectionEnabled:false,
 enhancedFurniture:true,decor:null,movedSofa:null,windows:null,stairSafety:null,showStairSafety:true,gatePreview:null,siteContext:null,siteWalk:null,walkZone:'house',sourceContextAudit:null,facadeAudit:null,doorSystem:null,doorApertureAudit:null,dining:null,repairDoorApertures:true,showGatePreview:false,roomListVisible:false,measureMode:false,measureStart:null,measureLine:null,
 night:false,houseLightsOn:true,designScheme:'source',designSchemeSummary:null,
 floorPreview:'source',floorPreviewSummary:null,stage2Room:'G-DINING',stage2Floor:'source',stage2Finishes:null,
 stage2SurfaceSystem:null,stage2FullRoom:'G-SITTING',stage3Kitchen:null,stage4LivingDining:null,stage5BedroomsStudy:null,stage6WetAreas:null,stage7StairsBalconiesLighting:null,stage8ExteriorLandscape:null,productionDesign:null,
 lightLayers:{ambient:true,task:true,accent:true},balconies:null,showBalconies:true,lightingSystem:null,planCirculation:null,maidAccess:null,mainDoorEnclosure:null,initialReady:false,referenceIndex:0,referenceOpen:false,mapOpen:false,drawingsOpen:false,drawingIndex:0,
 footY:0,lookPointer:null,lastLook:null,keys,joyX:0,joyY:0,walkEnabled:false,
 nextLayerIndex:0,totalLayers:0,loadedLayers:0,visibleMeshes:0
};
let toastTimer=null,lastMapUpdate=0,lastHudUpdate=0;
let phase10Renderer=null,phase18Visibility=null,phase18Collision=null,phase18Scheduler=null,phase1820BatchOptions=null;
const phase18SchedulingEnabled=phase18ModesEnabled||qaPage&&new URLSearchParams(location.search).has('scheduling');
function wakeScheduledFrame(){phase18Scheduler?.invalidate();}
function syncScheduledPause(){phase18Scheduler?.setPaused(document.hidden||phase18ContextLost||!state.initialReady);}
const phase18CollisionEnabled=qaPage&&new URLSearchParams(location.search).has('collision');
const phase18VisibilityEnabled=qaPage&&new URLSearchParams(location.search).has('visibility');
let phase11Loading=null,layerSync=null,phase11QAClockOffset=0;
const phase10Indexes=new Map();
if(phase18Diag)phase18Diag.bindRuntime(()=>{
 const graphics=phase12Graphics.status(),batch=phase10Renderer?.status()??null;
 const x=camera.position.x+state.origin.x,z=camera.position.z+state.origin.z;
 const floor=state.mode==='walk'?(state.footY>=2.5?'first':'ground'):state.floor;
 const room=state.mode==='walk'?state.stage1RoomAudit?.plan?.preliminarySourceCrosswalk?.entries.find(e=>e.level===floor&&e.provisionalIfcXZVertices?.length&&insidePolygon([x,z],e.provisionalIfcXZVertices)):null;
 return {graphics,deviceCapabilities:phase18DeviceStatus(),floor,room:room?.id??null,roomLocationProvisional:true,mode:state.mode,night:state.night,loadedLayers:[...state.layers.keys()],expectedLayers:state.totalLayers,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,webglGeometryCount:renderer.info.memory.geometries,webglTextureCount:renderer.info.memory.textures,webglVersion:renderer.getContext().getParameter(renderer.getContext().VERSION),batch,assetLoader:phase13Assets.status(),assetCacheBytes:null,roomPackages:null,textureLoader:phase13Textures,texturePolicy:phase18TextureStatus(),offlineFurniture:offlineFurnitureStatus(),visibility:phase18Visibility?.status()??null,collisionIndex:phase18Collision?.status()??null,frameScheduler:phase18Scheduler?.status()??null,canvas:{width:renderer.domElement.width,height:renderer.domElement.height,dpr:renderer.getPixelRatio()}};
},()=>estimateSceneResources(scene,state.meshes));
function toast(message){
 $('toast').textContent=message;$('toast').classList.add('show');
 clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);
}
function progress(value,label){
 $('progressBar').style.width=Math.max(2,Math.min(100,value))+'%';
 $('progressLabel').textContent=label;
}
function fatal(message){
 console.error('[IFC House]',message);
 $('errorMessage').textContent=String(message);
 $('loading').classList.add('hidden');
 $('intro').classList.add('hidden');
 $('error').classList.remove('hidden');
 if(phase18RecoveryEnabled){const label=document.createElement('p');label.id='phase18RecoveryNotice';label.textContent='Reload to retry. The 360° image gallery is not available until model captures are complete.';if(!$('phase18RecoveryNotice'))$('error').append(label);}
}
const defaultStudioResolution=chooseStudioTextureResolution({device:phase18Device,hints:phase18Hints,gpu:phase18Gpu,qaPage:qaPage&&!phase18ModesEnabled});
const phase18TextureResolution=phase18Modes?.startupTexture(defaultStudioResolution,phase18Gpu)??defaultStudioResolution;
function texture(type){
 const c=drawStudioTexture(type,phase18TextureResolution);
 const t=new THREE.CanvasTexture(c);
 t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=textureAnisotropy(phase18TextureResolution,renderer.capabilities.getMaxAnisotropy());
 return t;
}
const maps={plaster:texture('plaster'),marble:texture('marble'),wood:texture('wood'),ash:texture('ash'),caramel:texture('caramel'),stone:texture('stone')};
let phase13Textures={available:false,decoded:0,applied:0,fallbacks:0,textures:[],resolution:phase18TextureResolution};
function phase18TextureStatus(){return {resolution:phase18TextureResolution,sharedStudioMaps:Object.keys(maps).length,rgba8MipEquivalentBytes:Object.keys(maps).length*textureMipBytes(phase18TextureResolution,phase18TextureResolution),baselineRgba8MipEquivalentBytes:Object.keys(maps).length*textureMipBytes(512,512),actualGpuBytes:null,compressed:phase13Textures};}
function material(color,roughness=.7,metalness=0,map=null,extra={}){
 return new THREE.MeshStandardMaterial({color,roughness,metalness,map,side:THREE.DoubleSide,...extra});
}
// Repeating terracotta roof courses, applied without changing IFC geometry.
function roofTileTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#56504c';ctx.fillRect(0,0,256,256);
 // Neutral tonal map multiplied by the terracotta material. Four staggered
 // courses per square metre with alternating pan ridges and overlap shadows.
 for(let row=0;row<4;row++)for(let col=-1;col<4;col++){
  const x=col*85+(row%2)*42.5,y=row*64;
  const ridge=ctx.createLinearGradient(x,y,x+85,y);
  for(const [at,value] of [[0,'#777777'],[.18,'#b7b7b7'],[.40,'#eeeeee'],[.67,'#cccccc'],[1,'#777777']])ridge.addColorStop(at,value);
  ctx.fillStyle=ridge;ctx.fillRect(x+1,y+1,83,59);
  ctx.fillStyle='#646464';ctx.fillRect(x,y+60,85,4);
  ctx.fillStyle='#e5e5e5';ctx.fillRect(x+3,y+2,79,2);
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;return map;
}
const SOURCE_ROOF_GUID='0VtapmhsH3R8JcLVDUJ57p';
function applyRoofFinish(mesh){
 const p=mesh.geometry.attributes.position,uv=new Float32Array(p.count*2),v=new THREE.Vector3();
 // Project in actual model metres rather than relying on missing or
 // degenerate IFC UVs. Keep the original positions, normals and indices.
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);uv[i*2]=v.x/.96;uv[i*2+1]=v.z/.84;}
 mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 mesh.material=mat.roof;mesh.userData.sourceRoofFinish=true;
}
const roofTiles=roofTileTexture();
const mat={
 wall:material('#f5f3ee',.94,0),
 feature:material('#e8dcc9',.94,0),
 floor:material('#f4ede2',.29,0,maps.marble),
 roof:material('#a64c38',.86,0,roofTiles,{bumpMap:roofTiles,bumpScale:.017}),
 facadeStone:material('#c5b49c',.89,0,maps.stone),
 structure:material('#eeece6',.91,0),
 oak:material('#d5b392',.75,0,maps.wood),
 walnut:material('#7f5036',.58,0,maps.wood),
 taupe:material('#ac9381',.88),
 cream:material('#e8dccc',.95),
 sage:material('#92a18b',.95),
 olive:material('#65735c',.88),
 accent:material('#d0ae82',.44,.55),
 steel:material('#9eb5bd',.26,.78),
 glass:material('#b0d6df',.15,0,null,{transparent:true,opacity:.36,depthWrite:false}),
 black:material('#28363b',.47,.35),
 highlight:material('#e7c096',.55)
};
const occupiedAreas=new Map(); // optional broad-phase colliders
// Preliminary spatial boundary found by source-mesh clustering (NOT a legal site boundary).
// Other IFC models remain intact and can be re-enabled at any time.
const residenceEnvelope={minX:104.9,maxX:123.7,minZ:-16.2,maxZ:2.6,maxSpanX:22,maxSpanZ:22};
const clipCeiling=new THREE.Plane(new THREE.Vector3(0,-1,0),2.48);
const centerScratch=new THREE.Vector3(),sizeScratch=new THREE.Vector3();
function isResidenceRecord(rec){
 rec.box.getCenter(centerScratch);
 rec.box.getSize(sizeScratch);
 const x=centerScratch.x+state.origin.x,z=centerScratch.z+state.origin.z;
 return x>=residenceEnvelope.minX&&x<=residenceEnvelope.maxX &&
   z>=residenceEnvelope.minZ&&z<=residenceEnvelope.maxZ &&
   sizeScratch.x<residenceEnvelope.maxSpanX && sizeScratch.z<residenceEnvelope.maxSpanZ;
}
function setClipping(){
 const height={ground:2.48,first:5.78,second:9.08}[state.floor];
 clipCeiling.constant=height??10;
 renderer.clippingPlanes=(state.mode==='orbit' && state.sectionEnabled && height!==undefined)?[clipCeiling]:[];
}
function visibleSourceRecord(rec){
 if(!layerIsVisible(rec.layer))return false;
 // Phase 1: source elements outside the residential envelope are retained in
 // memory for audit but NEVER rendered as raw scattered compound geometry.
 // Both toggle states keep the verified core, while Phase 2 supplies curated site context.
 if(!isResidenceRecord(rec))return false;
 if(state.mode==='orbit'&&state.sectionEnabled&&state.floor!=='all'){
  const top={ground:2.48,first:5.78,second:9.08}[state.floor];
  // Hide wholly higher components; global clipping cuts through crossing walls and roofs.
  if(rec.box.min.y>top+.03)return false;
 }
 return true;
}
function ensureUV(geometry,mode){
 if(geometry.attributes.uv || !geometry.attributes.position)return;
 const p=geometry.attributes.position;
 const n=geometry.attributes.normal;
 const uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(mode==='floor'){
   uv[i*2]=x*.44;uv[i*2+1]=z*.44;
  }else if(mode==='wood'){
   uv[i*2]=x*.65;uv[i*2+1]=y*.65;
  }else {
   const nx=n?n.getX(i):0, nz=n?n.getZ(i):1;
   uv[i*2]=Math.abs(nx)>Math.abs(nz)?z*.36:x*.36;
   uv[i*2+1]=y*.36;
  }
 }
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}
function interpretMaterial(meta,category){
 const name=String(meta?.name||'').toUpperCase();
 const kind=String(meta?.type||'').toUpperCase();
 if(kind==='IFCWALLSTANDARDCASE'||kind==='IFCWALL'||category==='walls')return {material:mat.wall,projection:'wall'};
 if(kind==='IFCSLAB'||category==='slabs')return {material:mat.floor,projection:'floor'};
 if(kind==='IFCDOOR'||name.startsWith('DOO')||category==='doors')return {material:mat.walnut,projection:'wood'};
 if(kind==='IFCWINDOW'||category==='windows')return {material:mat.glass,projection:'wall'};
 // Narrow IFC WD window frame pieces should not inherit opaque plaster.
 if(/^WD\s*-/i.test(name))return {material:mat.steel,projection:'wall'};
 if(kind==='IFCRAILING'||category==='railings')return {material:mat.steel,projection:'wall'};
 if(kind==='IFCCOLUMN'||category==='columns')return {material:mat.structure,projection:'wall'};
 if(name.includes('STAIR')||name.includes('TREAD')||name.startsWith('STA -'))return {material:mat.oak,projection:'wood'};
 if(name.startsWith('SW -'))return {material:mat.wall,projection:'wall'};
 if(name.startsWith('SLA -'))return {material:mat.floor,projection:'floor'};
 if(name.startsWith('FU -')||kind==='IFCFURNISHINGELEMENT'){
  const number=Number(name.match(/\d+/)?.[0]||0);
  return {material:[mat.cream,mat.taupe,mat.oak,mat.sage,mat.cream,mat.walnut][number%6],projection:'wall'};
 }
 if(name.includes('BATH')||name.includes('WC'))return {material:mat.cream,projection:'wall'};
 return {material:mat.structure,projection:'wall'};
}
function layerIsVisible(layer){
 if(!state.showDetails&&['columns','proxies'].includes(layer.category))return false;
 if(!state.showFurniture&&layer.category==='furniture')return false;
 return true;
}
function refreshVisibility(){
 wakeScheduledFrame();
 state.claraRooms?.update(state.floor,state.mode==='walk',state.showFurniture);
 let count=0;
 for(const {group,meta} of state.layers.values()){
  group.visible=layerIsVisible(meta);
 }
 for(const rec of state.meshes){
  const visible=visibleSourceRecord(rec);
  rec.mesh.visible=visible;
  if(rec.mesh.userData.clientStairSittingWallRemoved)rec.mesh.visible=false;
  if(rec.mesh.userData.clientKitchenDiningDividerRemoved)rec.mesh.visible=false;
  if(rec.mesh.userData.clientOpenPlanPartitionRemoved)rec.mesh.visible=false;
  if(rec.mesh.userData.clientKitchenStairPartitionRemoved)rec.mesh.visible=false;
  if(state.doorSystem&&rec.mesh.userData.functionallyReplacedDoorId)rec.mesh.visible=false;
  if(state.windows?.sourceSet.has(rec))rec.mesh.visible=false;
  if(rec.mesh.userData.facadeDuplicateHidden)rec.mesh.visible=false;
  if(state.showBalconies&&state.balconies?.concealed.has(rec))rec.mesh.visible=false;
  if(state.decor?.sourceSet.has(rec)&&(state.enhancedFurniture||!state.showFurniture))rec.mesh.visible=false;
  if(state.dining?.sourceSet?.has(rec)&&state.showFurniture)rec.mesh.visible=false;
  if(state.movedSofa?.sourceSet?.has(rec)&&state.showFurniture)rec.mesh.visible=false;
  if(state.stage3Kitchen?.sourceSet?.has(rec)&&state.stage3Kitchen.status().enabled)rec.mesh.visible=false;
  const guid=rec.mesh.userData.ifc?.guid;
  if(rec.mesh.userData.suiteFittingReplaced||state.stage6WetAreas&&WET_ROOM_DISPLAY_SHEETS.has(guid))rec.mesh.visible=false;
  if(state.showStairSafety&&state.stairSafety?.sourceVerified&&guid==='2uYz6qpmv6qvk3kenEI36o')rec.mesh.visible=false;
  if(rec.mesh.visible)count++;
 }
 if(state.decor)state.decor.group.visible=state.enhancedFurniture&&state.showFurniture;
 if(state.movedSofa){state.movedSofa.root.visible=state.showFurniture;
  for(const o of state.movedSofa.root.children){const rec=state.movedSofa.colliders.find(r=>r.mesh===o||r.mesh.parent===o);if(rec)o.visible=state.showFurniture&&(state.mode==='walk'||state.floor==='all'||rec.layer.level===state.floor);}}
 if(state.dining)state.dining.root.visible=state.showFurniture&&
  (state.floor==='ground'||state.floor==='all'||(state.mode==='walk'&&state.footY<1.5));
 if(state.stage2Finishes)state.stage2Finishes.updateVisibility(state.floor,state.mode==='walk');
 state.stage2SurfaceSystem?.updateVisibility(state.floor,state.mode==='walk',state.sectionEnabled&&state.mode==='orbit');
 state.stage3Kitchen?.updateVisibility(state.floor,state.mode==='walk',state.showFurniture,state.lightLayers.task,state.houseLightsOn);
 state.stage4LivingDining?.update({floor:state.floor,walking:state.mode==='walk',
  furnitureVisible:state.showFurniture,sectionEnabled:state.sectionEnabled,
  night:state.night,enabled:state.houseLightsOn,lightLayers:state.lightLayers});
 updatePhase15Visibility();
 state.stage5BedroomsStudy?.update({floor:state.floor,walking:state.mode==='walk',
  furnitureVisible:state.showFurniture&&state.enhancedFurniture,
  night:state.night,enabled:state.houseLightsOn,lightLayers:state.lightLayers});
 state.stage6WetAreas?.update({floor:state.floor,walking:state.mode==='walk',
  furnitureVisible:state.showDetails,night:state.night,
  enabled:state.houseLightsOn,lightLayers:state.lightLayers});
 if(state.stairSafety?.root)state.stairSafety.root.visible=state.showStairSafety;
 if(state.balconies?.root)state.balconies.root.visible=state.showBalconies;
 state.stage7StairsBalconiesLighting?.update({
  floor:state.floor,walking:state.mode==='walk',
  showDetails:state.showDetails,showBalconies:state.showBalconies,
  showStairSafety:state.showStairSafety,
  night:state.night,enabled:state.houseLightsOn,lightLayers:state.lightLayers
 });
 state.stage8ExteriorLandscape?.update({
  night:state.night,enabled:state.houseLightsOn,lightLayers:state.lightLayers,
  showSurroundings:state.showSurroundings,walking:state.mode==='walk'
 });
 if(state.maidAccess?.root)state.maidAccess.root.visible=
  state.mode==='walk'||!state.sectionEnabled||state.floor==='all'||state.floor==='ground';
 if(state.planCirculation?.root)state.planCirculation.root.visible=
  state.mode==='walk'||!state.sectionEnabled||state.floor==='all'||state.floor==='ground';
 if(state.mainDoorEnclosure?.root)state.mainDoorEnclosure.root.visible=
  state.mode==='walk'||!state.sectionEnabled||state.floor==='all'||state.floor==='ground';
 if(state.windows)state.windows.updateVisibility({
  floor:state.floor,mode:state.mode,sectionEnabled:state.sectionEnabled
 });
 if(state.doorSystem)state.doorSystem.updateVisibility({
  floor:state.floor,mode:state.mode,sectionEnabled:state.sectionEnabled,
  showSurroundings:state.showSurroundings,inside:isResidenceRecord
 });
 if(state.siteContext){
  state.siteContext.root.visible=(state.showSurroundings||state.mode==='walk') &&
    (state.mode==='walk'||state.floor==='all'||state.floor==='ground'||!state.sectionEnabled);
 }
 grid.visible=!state.showSurroundings;
 // Align the exterior reference ground to the compound, not 5m beneath it.
 earth.position.y=state.showSurroundings?-.405:-5.75;
 state.visibleMeshes=count;
 setClipping();
 $('hudStatus').textContent=state.showSurroundings?
  'S1 SITE CONTEXT · '+count.toLocaleString()+' SOURCE ELEMENTS':
  'SOURCE GEOMETRY · '+count.toLocaleString()+' VISIBLE';
}
// ---------- Geometry intake, layering and source provenance ----------
const priority={walls:0,slabs:1,doors:2,windows:3,railings:4,columns:5,proxies:6,furniture:7};
function localSourceBox(b){
 return new THREE.Box3(
  new THREE.Vector3(b[0][0]-state.origin.x,b[0][1],b[0][2]-state.origin.z),
  new THREE.Vector3(b[1][0]-state.origin.x,b[1][1],b[1][2]-state.origin.z)
 );
}
function determineOrigin(manifest){
 let structural=manifest.layers.filter(x=>x.category==='walls'&&x.bounds);
 if(!structural.length)structural=manifest.layers.filter(x=>x.bounds);
 const min=new THREE.Vector3(Infinity,Infinity,Infinity);
 const max=new THREE.Vector3(-Infinity,-Infinity,-Infinity);
 for(const layer of structural){
  const b=layer.bounds;
  min.min(new THREE.Vector3(...b[0]));max.max(new THREE.Vector3(...b[1]));
 }
 const center=min.clone().add(max).multiplyScalar(.5);
 state.origin.set(center.x,0,center.z);
 sourceRoot.position.set(-center.x,0,-center.z);
 state.center.set(0,2,0);
 state.architectureBounds=new THREE.Box3(min,max);
 let zCenter=(manifest.sceneBounds[0][2]+manifest.sceneBounds[1][2])/2;
 console.info('[AutoMinds Source] architectural center',center,'full model geographic Z centre',zCenter);
 const s=max.clone().sub(min);
 orbit.target.set(0,Math.min(4,s.y/2),0);
 const d=Math.max(25,Math.max(s.x,s.z)*.74);
 camera.position.set(d*.85,d*.55+8,d*.88);
 camera.lookAt(orbit.target);
 orbit.update();
}
function annotateMesh(mesh,layer){
 const metadata=state.elements[mesh.name]||null;
 const info=interpretMaterial(metadata,layer.category);
 // IFC GLB triangles frequently omit NORMAL attributes; without normals,
 // physically based lighting renders the entire house almost black.
 if(!mesh.geometry.attributes.normal)mesh.geometry.computeVertexNormals();
 ensureUV(mesh.geometry,info.projection);
 mesh.material=info.material;
 mesh.castShadow=false;
 mesh.receiveShadow=true;
 mesh.userData.ifc={name:metadata?.name||mesh.name,ifcType:metadata?.type||layer.category,guid:mesh.name,storey:layer.level};
 mesh.geometry.computeBoundingBox();
 mesh.updateWorldMatrix(true,false);
 const box=new THREE.Box3().setFromObject(mesh);
 // The manifest indexes RT - 003 as the sole roof-level IFC proxy.
 // Flat upper slabs are white fascia/soffit, never terracotta roof tiles.
 const extent=box.getSize(new THREE.Vector3());
 if(mesh.name===SOURCE_ROOF_GUID&&layer.level==='second'&&layer.category==='proxies')applyRoofFinish(mesh);
 else if(layer.category==='slabs'&&box.min.y>5.4&&extent.x>1.1&&extent.z>1.1)mesh.material=mat.structure;
 // Restrained stone on full-height external columns only; avoid thin
 // decorative IFC components, balcony rails and interior columns.
 if(layer.category==='columns'&&extent.y>2.2&&extent.x>=.16&&extent.x<=.7&&extent.z>=.16&&extent.z<=.7){
  const centre=box.getCenter(new THREE.Vector3()).add(state.origin);
  if(centre.x>=106&&centre.x<=123&&centre.z>=-14.7&&centre.z<=1.6&&
    (centre.x>121.9||centre.z>.65||centre.x<106.65))mesh.material=mat.facadeStone;
 }
 const record={mesh,layer,box,category:layer.category};
 state.meshes.push(record);
 if(layer.category==='slabs' ||
   (layer.category==='proxies'&&/TREAD|STAIR|SLA -|LANDING|STEP/i.test(metadata?.name||''))){
  state.floors.push(record);
 }
 if(['walls','doors','columns','proxies','furniture','railings'].includes(layer.category)){
  state.solids.push(record);
  if(layer.category==='doors'||
    (layer.category==='proxies'&&/^DOO/i.test(metadata?.name||'')))state.doors.push(record);
 }
}
async function addSourceLayer(layer,gltf){
 gltf??=await phase13Assets.load(layer);
 const group=gltf.scene;
 group.name=layer.name;
 sourceRoot.add(group);
 sourceRoot.updateMatrixWorld(true);
 group.updateMatrixWorld(true);
 state.layers.set(layer.name,{group,meta:layer});
 let count=0;
 const work=[];group.traverse(o=>{if(o.isMesh)work.push(o);});
 for(const o of work){
  annotateMesh(o,layer);count++;
  if(phase18StartupQA&&!state.initialReady){o.visible=visibleSourceRecord(state.meshes.at(-1));if(count%8===0)await new Promise(resolve=>setTimeout(resolve,0));}
 }
 group.visible=layerIsVisible(layer);
 state.loadedLayers++;
 return count;
}
function bestArchitecturalBounds(floor='all'){
 if(state.showSurroundings&&floor==='all'&&state.siteContext)return state.siteContext.bounds.clone();
 const b=new THREE.Box3();
 const cutoff={ground:2.48,first:5.78,second:9.08}[floor];
 for(const r of state.meshes){
  if(r.category!=='walls'&&r.category!=='slabs')continue;
  if(!isResidenceRecord(r))continue;
  if(cutoff!==undefined&&r.box.min.y>cutoff)continue;
  b.union(r.box);
 }
 if(!b.isEmpty())return b;
 if(!state.showSurroundings){
  return new THREE.Box3(
   new THREE.Vector3(residenceEnvelope.minX-state.origin.x,-.8,residenceEnvelope.minZ-state.origin.z),
   new THREE.Vector3(residenceEnvelope.maxX-state.origin.x,7.5,residenceEnvelope.maxZ-state.origin.z)
  );
 }
 return state.architectureBounds.clone().translate(state.origin.clone().negate());
}
function focusMainBuilding(){
 if(state.mode==='walk')exitWalk();
 state.showGatePreview=false;
 $('gateBtn').textContent='▣ INSPECT SLIDING GATE / BOUNDARY';
 // The detected residence envelope is a REVERSIBLE viewer selection, not altered BIM geometry.
 state.showSurroundings=false;
 $('surroundingsToggle').checked=false;
 refreshVisibility();
 const box=bestArchitecturalBounds(state.floor);
 const target=box.getCenter(new THREE.Vector3());
 const size=box.getSize(new THREE.Vector3());
 orbit.enabled=true;
 orbit.target.copy(target);
 const distance=Math.max(13,Math.max(size.x,size.z)*1.07);
 camera.position.set(target.x+distance*.67,target.y+distance*.57+2.5,target.z+distance*.76);
 camera.lookAt(target);
 orbit.update();
 $('locationText').textContent='RESIDENCE · IFC STRUCTURE';
 $('levelText').textContent=state.floor==='all'?'ALL LEVELS':levelNames[state.floor];
}
function clearStage1Outline(){
 if(!state.stage1RoomOutline)return;
 const outline=state.stage1RoomOutline;
 scene.remove(outline);outline.geometry.dispose();outline.material.dispose();
 state.stage1RoomOutline=null;
}
function inspectStage1Room(id){
 const entry=state.stage1RoomAudit?.plan?.preliminarySourceCrosswalk?.entries.find(r=>r.id===id);
 if(!entry||!entry.provisionalIfcXZVertices?.length)return {ok:false,reason:'Room draft absent'};
 const planRoom=state.stage1RoomAudit.plan.rooms.find(r=>r.id===id);
 if(state.mode==='walk')exitWalk();
 applyFloorSelection(entry.level);
 clearStage1Outline();
 const level=sourceLevels[entry.level]??0;
 const points=entry.provisionalIfcXZVertices.map(([x,z])=>
  new THREE.Vector3(x-state.origin.x,level+.065,z-state.origin.z));
 const geom=new THREE.BufferGeometry().setFromPoints(points);
 const material=new THREE.LineBasicMaterial({color:0xf3ba7e,
  depthTest:false,depthWrite:false});
 const outline=new THREE.LineLoop(geom,material);
 outline.name='STAGE1_PROVISIONAL_ROOM_OUTLINE_NOT_IFC_GEOMETRY';
 outline.userData={provisionalOnly:true,sourceRoomId:id,
  warning:'Draft plan-sketch overlay; not a confirmed architectural boundary'};
 outline.renderOrder=1000;scene.add(outline);state.stage1RoomOutline=outline;
 const b=entry.provisionalIfcBounds;
 const centre=new THREE.Vector3((b.minX+b.maxX)/2-state.origin.x,
  level+.4,(b.minZ+b.maxZ)/2-state.origin.z);
 orbit.enabled=true;orbit.target.copy(centre);
 camera.position.set(centre.x+3.3,level+8.2,centre.z+4.6);
 camera.lookAt(centre);orbit.update();
 $('locationText').textContent='STAGE 1 · DRAFT ROOM · '+planRoom.label.toUpperCase();
 $('stage1AuditStatus').textContent='Inspecting '+planRoom.label+
  ' · Amber line is a provisional plan-traced footprint; architectural outline not signed off';
 toast('Provisional S1 room footprint. Confirm against architect drawing before furnishing.');
 return {ok:true,id,provisional:true,level:entry.level,
  verifiedRoomPolygon:false,candidates:entry.sourceCandidateCountTotal,
  detailListTruncated:entry.candidateListTruncated};
}
function renderStage1Audit(){
 const audit=state.stage1RoomAudit;
 if(!audit)return;
 const status=$('stage1AuditStatus'),list=$('stage1AuditRooms');
 status.textContent=audit.plan.namedSpaceCount+' source-plan named spaces · '+
  audit.source.sourceIndexedElements+' indexed IFC objects · '+
  audit.source.unavailableSourceBatchCount+' conversion exclusions · '+
  audit.plan.measuredRoomPolygons+' architect-certified room polygons';
 list.textContent='';
 const drafts=audit.plan.preliminarySourceCrosswalk.entries;
 for(const room of audit.plan.rooms){
  const footprint=drafts.find(d=>d.id===room.id);
  const item=document.createElement('div');item.className='stage1Room';
  const title=document.createElement('strong');
  title.textContent=room.label+' · '+(room.level==='ground'?'Ground':'First')+
   ' · '+room.reportedAreaM2+' m² (S1 drawing label)';
  const meta=document.createElement('span');
  meta.textContent='Draft trace '+footprint.provisionalSketchedAreaM2+' m² ('+
   footprint.provisionalAreaDeltaPct+'% from S1 label) · '+
   footprint.sourceCandidateCountTotal+' overlapping IFC candidates'+
   (footprint.candidateListTruncated?' (detail list capped at 150)':'')+
   ', not verified assignments';
  const locate=document.createElement('button');locate.type='button';
  locate.className='stage1Inspect';locate.textContent='INSPECT DRAFT LOCATION';
  locate.setAttribute('aria-label','Inspect preliminary source-plan location for '+room.label);
  locate.addEventListener('click',()=>inspectStage1Room(room.id));
  item.append(title,meta,locate);list.appendChild(item);
 }
}
function setupEnhancements(){
 if(state.decor)return;

 state.movedSofa=organizeSourceSittingFurniture(state.meshes,scene,state.origin,isResidenceRecord);
 state.solids.push(...state.movedSofa.colliders);
 console.info('[AutoMinds Sitting Room Access]',state.movedSofa.summary,
  'source placement retained');
 state.facadeAudit=auditFacadeInfills(state.meshes,isResidenceRecord,state.origin);
 console.info('[AutoMinds First-Floor Verified Glazing]',state.facadeAudit.summary);
 state.windows=createIFCWindowGlazing(state.meshes,scene,isResidenceRecord,state.origin);
 console.info('[AutoMinds Window Audit]',state.windows.summary);
 state.stairSafety=createSourceStairSafety(state.meshes,scene,isResidenceRecord);
 console.info('[AutoMinds Stair Safety Concept]',state.stairSafety.summary);
 const stairStatus=$('stairSafetyStatus');
 if(stairStatus)stairStatus.textContent=state.stairSafety.sourceVerified?
  'Source-anchored flights and landing · handrails + upper void guard · concept only, not engineer certified':
  'Stair source incomplete. No unsupported safety geometry fabricated.';
 state.doorSystem=createDoorSystem(state.doors,scene,isResidenceRecord);
 state.maidAccess=implementOpenPlanMaidAccess(state.doorSystem,scene,state.origin);
 // Client revision: preserve the original bedroom/closet aperture, but remove
 // the door leaf and frame from the interactive catalogue, not from the IFC.
 const closet=state.doorSystem.doors.find(d=>d.id===13&&d.level==='first'&&Math.hypot(d.position.x+state.origin.x-115.069,d.position.z+state.origin.z+9.347)<.10);
 if(!closet)throw Error('Master walk-in entrance source position not verified');
 closet.removedFromPlan=true;closet.permanentOpening=true;closet.planOverrideReason='Master walk-in closet open passage';
 closet.current=closet.target=1;closet.visual.visible=false;
 state.masterClosetOpening=closet;
 state.solids.push(state.maidAccess.collider);
 state.planCirculation=createPlanCirculationCorrections(state.meshes,scene,state.origin,isResidenceRecord);
 state.mainDoorEnclosure=createMainEntranceWallFinish(state.doorSystem,state.meshes,scene,state.origin);
 state.solids.push(...state.mainDoorEnclosure.colliders);
 console.info('[S1 ground-floor opening correction]',state.planCirculation.summary);
 console.info('[Client main door wall enclosure]',state.mainDoorEnclosure.summary);
 console.info('[Open concept kitchen counter clearance]',
  state.planCirculation.kitchenCounterRepair?.summary);
 state.balconies=createSourceBalconyRestoration(state.meshes,scene,state.origin,isResidenceRecord);
 state.lightingSystem=createHouseLighting(scene,state.origin);
 state.lightingSystem.update({night:state.night,enabled:state.houseLightsOn,layers:state.lightLayers});
 console.info('[AutoMinds S1/S2 balcony presentation]',state.balconies.summary);
 const status=$('balconyAuditStatus');
 if(status)status.textContent=state.balconies.summary.restored+' source-supported balconies · '+state.balconies.summary.concealedOpaqueEdgeMeshes+' false outer enclosure meshes hidden';
 state.doorApertureAudit=revealObstructedDoors(mat.wall,state.doorSystem,state.meshes,isResidenceRecord,state.windows,state.facadeAudit,state.planCirculation);
 const details=state.doorSystem.doors.filter(d=>!d.removedFromPlan).length;
 console.info('[AutoMinds Aperture Audit]',state.doorApertureAudit.obstructedCount,
  'door and',state.doorApertureAudit.windowObstructedCount,'window wall occlusions repaired visually');
 $('doorSystemCount').textContent=details+' interactive doorways · '+state.doorSystem.sourceCount+' IFC parts · '+state.doorApertureAudit.obstructedCount+' door obstructions · '+state.doorApertureAudit.windowObstructedCount+' window occlusions checked';
 console.info('[AutoMinds Spaces Doors] source records',state.doorSystem.sourceCount,'interactive doorways',details);
 state.siteContext=createCuratedSiteContext(scene,state.origin);
 state.stage8ExteriorLandscape=createStage8ExteriorLandscape({
  scene,site:state.siteContext,origin:state.origin,records:state.meshes
 });
 // Landscape objects are registered before the site walker captures
 // physical blockers, so outdoor walking respects bollards and shrubs.
 state.siteWalk=createSiteWalkSupport(state.siteContext,state.origin);
 state.gatePreview=state.siteContext.gate;
 console.info('[AutoMinds outdoor first-person walk]',state.siteWalk.summary);
 state.sourceContextAudit=auditSourceContext(state.meshes,isResidenceRecord);
 console.info('[AutoMinds Site Audit] residence/source elements',state.sourceContextAudit.insideResidence,
  'suppressed unrelated source elements',state.sourceContextAudit.suppressedSurroundings,
  'curated site components',state.siteContext.summary.approvedComponents);
 $('siteAuditStatus').textContent='S1 plan · 48.5 × 25 m · 3 bays, paving, grass, trees and a 4m gate. '+
  state.sourceContextAudit.suppressedSurroundings+' unrelated IFC pieces suppressed. Location is a visual alignment, not a survey.';
 state.dining=createPlanDiningFurniture(scene,state.origin,state.meshes.filter(isResidenceRecord));
 state.designSchemeSummary=applyStudioAnneScheme(mat,state.meshes,state.designScheme);
 state.floorPreviewSummary=applyStudioAnneFloorPreview(mat.floor,maps,state.floorPreview);
 state.stage2Finishes=createStage2RoomFloorPreview(scene,state.origin,
  (x,z,level)=>sampleGround(x,z,level,.28,.4),maps);
 state.decor=createBedroomInstallation({
  scene,origin:state.origin,records:state.meshes.filter(isResidenceRecord),
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48),
  ceilingSampler:sampleSourceCeiling,high:(navigator.deviceMemory??8)>=8
 });
 state.stage2SurfaceSystem=createStage2SurfaceSystem({
  scene,origin:state.origin,records:state.meshes,textureMaps:maps,bedroomPlans:BEDROOMS,
  doors:state.doorSystem?.doors??[],
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48),
  ceilingSampler:sampleSourceCeiling
 });
 state.stage3Kitchen=createStage3KitchenSystem({
  scene,origin:state.origin,records:state.meshes,
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48)
 });
 state.stage4LivingDining=createStage4LivingDining({
  scene,origin:state.origin,records:state.meshes,
  sofaSystem:state.movedSofa,diningSystem:state.dining,
  mainDoorEnclosure:state.mainDoorEnclosure,ceilingSampler:sampleSourceCeiling,lightingSystem:state.lightingSystem,
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48)
 });
 // Free-standing Stage 4 accent furniture participates in the existing
 // WALK collision system; rugs, wall accents and furnishings do not create
 // any synthetic house walls or alter source IFC geometry.
 state.solids.push(...state.stage4LivingDining.colliders);
 state.stage5BedroomsStudy=createStage5BedroomsStudy({
  scene,origin:state.origin,records:state.meshes,
  bedSystem:state.decor,doorSystem:state.doorSystem,
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48)
 });
 state.solids.push(...state.stage5BedroomsStudy.colliders);
 state.stage6WetAreas=createStage6WetAreas({
  additionalZones:[MASTER_BATH,{id:"F-BEDROOM-2-WC",level:"first",bounds:[106.36,109.11,-10.00,-8.71],label:"17 m² bedroom WC",shower:false}],
  scene,origin:state.origin,records:state.meshes,
  doors:state.doorSystem?.doors??[],
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48)
 });
 state.solids.push(...state.stage6WetAreas.colliders);
 state.claraRooms=installClaraRooms({scene,origin:state.origin,records:state.meshes,solids:state.solids,floorSampler:(x,z,d)=>sampleGround(x,z,d,.30,.48)});
 state.stage7StairsBalconiesLighting=createStage7StairsBalconiesLighting({
  scene,origin:state.origin,records:state.meshes,
  stairSystem:state.stairSafety,balconySystem:state.balconies
 });
 // The new balcony seats and tables are real first-person obstacles;
 // 6mm tread / deck finishes and LED concepts do not become new walls.
 state.solids.push(...state.stage7StairsBalconiesLighting.colliders);
 // PRODUCTION RULE: Stages 2–8 are installed into the real house
 // before the first viewport frame. Visitors do not activate phase previews.
 state.productionDesign=activateIntegratedHouseDesign({
  surfaces:state.stage2SurfaceSystem,kitchen:state.stage3Kitchen,
  livingDining:state.stage4LivingDining,
  bedroomsStudy:state.stage5BedroomsStudy,
  wetAreas:state.stage6WetAreas,
  stairsBalconiesLighting:state.stage7StairsBalconiesLighting,
  exteriorLandscape:state.stage8ExteriorLandscape
 });
 state.phase15=createPhase15Integration({
  scene,origin:state.origin,records:state.meshes.filter(isResidenceRecord),solids:state.solids,
  sofaSystem:state.movedSofa,diningSystem:state.dining,stage4:state.stage4LivingDining,
  surfaces:state.stage2SurfaceSystem,lighting:state.lightingSystem,
  floorSampler:(x,z,datum)=>sampleGround(x,z,datum,.30,.48),ceilingSampler:sampleSourceCeiling,
  detail:'low'
 });
 console.info('[AutoMinds Phase 15H actual integration]',JSON.stringify(state.phase15.status()));
 refreshVisibility();
 updateFullStage2Controls();
 renderStage3Status();
 console.info('[AutoMinds integrated house design]',state.productionDesign);
 state.stage1RoomAudit=buildStage1RoomAudit(state.sourceManifest,state.elements,
  state.meshes,state.origin);
 renderStage1Audit();
 console.info('[AutoMinds Stage 1 Room Source Audit]',{
  listedRooms:state.stage1RoomAudit.plan.namedSpaceCount,
  ifcSpaceCount:state.stage1RoomAudit.source.ifcSpaceCount,
  checkedGuids:state.stage1RoomAudit.source.indexedGuidsPresentInLoadedMeshes,
  sourceExclusions:state.stage1RoomAudit.source.unavailableSourceBatches,
  readyForFurnishing:state.stage1RoomAudit.readiness.stage1SignedOff
 });
 buildBedroomNavigator();
 buildDoorNavigator();
 refreshVisibility();
 console.info('[AutoMinds SPACES] IFC furniture anchors',state.decor.entries.length,
  'site location is plan-aligned but requires survey verification');
}
function buildBedroomNavigator(){
 const panel=$('bedroomList');panel.textContent='';
 for(const item of state.decor.entries){
  const btn=document.createElement('button');btn.type='button';btn.className='bedroomItem';
  const room=state.decor.rooms.get(item.id);
  btn.textContent=item.label;
  btn.addEventListener('click',()=>{
   if(state.mode==='walk')exitWalk();
   applyFloorSelection(item.level);
   const floor=sourceLevels[item.level];
   const spawn=findSpawn(floor,item.center.x,item.center.z,room.r);
   if(!spawn){toast('No safe walkway found beside this bed yet. Inspect this source location from above.');return;}
   enterWalk(spawn,item.center);$('bedroomPanel').classList.add('hidden');state.roomListVisible=false;
  });
  panel.appendChild(btn);
  const controls=document.createElement('div');controls.className='bedroomLighting';
  for(const {key} of room.lamps){
   const label=document.createElement('label'),input=document.createElement('input');
   input.type='checkbox';input.checked=true;input.onchange=()=>state.decor.control(room.r.id,key,input.checked);
   label.append(input,' '+(key==='left'?'Left':'Right')+' bedside');controls.append(label);
  }
  const label=document.createElement('label'),dim=document.createElement('input');
  dim.type='range';dim.min=0;dim.max=100;dim.value=80;dim.setAttribute('aria-label',item.label+' ambient brightness');
  dim.oninput=()=>state.decor.control(room.r.id,'ambient',Number(dim.value)/100);
  label.append('Ambient ',dim);controls.append(label);panel.append(controls);
 }
 $('bedroomCount').textContent=state.decor.entries.length+' IFC bed positions located';
}
function buildDoorNavigator(){
 const container=$('doorList');container.textContent='';
 for(const door of state.doorSystem.doors.filter(d=>!d.removedFromPlan)){
  const btn=document.createElement('button');
  btn.type='button';btn.className='bedroomItem';
  const level=door.level==='ground'?'Ground floor':'First floor';
  const description=door.style==='slide'?'Wide sliding preview':door.style==='double'?'Double hinged preview':'Hinged preview';
  btn.innerHTML='<strong>Door '+door.id+' · '+level+'</strong><span>'+description+' · IFC '+door.width.toFixed(2)+' m opening</span>';
  btn.addEventListener('click',()=>{
   if(state.mode==='walk')exitWalk();
   applyFloorSelection(door.level);
   const y=sourceLevels[door.level],normal=door.alongX?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
   let spawn=null;
   for(const sign of [-1,1]){
    for(const dist of [1.4,1.8,2.3]){
     spawn=findSpawn(y,door.position.x+normal.x*sign*dist,door.position.z+normal.z*sign*dist,false);
     if(spawn)break;
    }
    if(spawn)break;
   }
   if(!spawn){
    const target=door.position.clone();
    orbit.target.copy(target);camera.position.set(target.x+3,target.y+2.9,target.z+3);
    camera.lookAt(target);orbit.update();
    toast('No safe floor for this doorway. Showing overhead IFC position instead.');
   }else enterWalk(spawn,door.position);
   $('doorPanel').classList.add('hidden');
  });
  container.appendChild(btn);
 }
 $('doorTotal').textContent=state.doorSystem.doors.filter(d=>!d.removedFromPlan).length+' active doorways grouped from '+state.doorSystem.sourceCount+' IFC parts';
}
function beginMeasure(){
 state.measureMode=!state.measureMode;
 state.measureStart=null;
 if(state.measureLine){scene.remove(state.measureLine);state.measureLine.geometry.dispose();state.measureLine=null;}
 $('measureBtn').textContent=state.measureMode?'✕ EXIT MEASUREMENT':'⌁ MEASURE ROOM DISTANCE';
 $('measureStatus').textContent=state.measureMode?'Click two floor or wall points to measure the actual IFC metres.':'Measurement tool is off.';
 if(state.mode==='walk')exitWalk();
}
function measureSourceClick(e){
 if(!state.measureMode||state.mode!=='orbit')return;
 const b=renderer.domElement.getBoundingClientRect();
 const p=new THREE.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
 raycaster.setFromCamera(p,camera);
 const meshes=state.meshes.filter(x=>x.mesh.visible && ['walls','slabs','furniture','proxies'].includes(x.category)).map(x=>x.mesh);
 const hit=raycaster.intersectObjects(meshes,false)[0];
 if(!hit){toast('Click a visible architectural surface to measure.');return;}
 if(!state.measureStart){
  state.measureStart=hit.point.clone();
  $('measureStatus').textContent='Start point saved. Click a second point.';
  return;
 }
 const end=hit.point.clone(),from=state.measureStart;
 const d2=Math.hypot(end.x-from.x,end.z-from.z),d3=end.distanceTo(from);
 if(state.measureLine){scene.remove(state.measureLine);state.measureLine.geometry.dispose();}
 const lineGeometry=new THREE.BufferGeometry().setFromPoints([from,end]);
 state.measureLine=new THREE.Line(lineGeometry,new THREE.LineBasicMaterial({color:0xd8ae7c,depthTest:false}));
 state.measureLine.renderOrder=99;scene.add(state.measureLine);
 $('measureStatus').textContent='Horizontal: '+d2.toFixed(2)+' m · 3D: '+d3.toFixed(2)+' m. Click again for a new start.';
 state.measureStart=null;
}
function clearStairHighlight(){
 for(const rec of state.meshes){
  if(rec.mesh.userData.structuralOriginalMaterial){
   rec.mesh.material=rec.mesh.userData.structuralOriginalMaterial;
   delete rec.mesh.userData.structuralOriginalMaterial;
  }
 }
 state.stairHighlight=false;
 const b=$('stairFocusBtn');
 if(b)b.textContent='↗ INSPECT REAL STAIRCASE';
}
function focusSourceStairs(){
 if(state.stairHighlight){clearStairHighlight();focusMainBuilding();return;}
 if(state.mode==='walk')exitWalk();
 const stairs=state.meshes.filter(r=>
  isResidenceRecord(r)&&/TREAD|STAIR|LANDING|STEP/i.test(String(r.mesh.userData.ifc?.name||''))&&
  r.category==='proxies');
 if(!stairs.length){toast('The actual source stair objects have not loaded yet.');return;}
 state.floor='first';
 state.sectionEnabled=true;
 state.showSurroundings=false;
 $('sectionToggle').checked=true;
 $('surroundingsToggle').checked=false;
 for(const b of document.querySelectorAll('#floorButtons button'))b.classList.toggle('active',b.dataset.floor==='first');
 refreshVisibility();
 const bounds=new THREE.Box3();
 for(const r of stairs){
  bounds.union(r.box);
  r.mesh.userData.structuralOriginalMaterial=r.mesh.material;
  r.mesh.material=mat.highlight;
 }
 state.stairHighlight=true;
 $('stairFocusBtn').textContent='✕ END STAIR INSPECTION';
 const center=bounds.getCenter(new THREE.Vector3());
 const size=bounds.getSize(new THREE.Vector3());
 const dist=Math.max(7,Math.max(size.x,size.z)*2.8);
 orbit.target.copy(center);
 camera.position.set(center.x+dist*.72,center.y+dist*.55+2,center.z+dist*.81);
 camera.lookAt(center);orbit.update();
 $('locationText').textContent='REAL IFC STAIRCASE · SOURCE TREADS';
 $('levelText').textContent='GROUND → FIRST FLOOR';
 toast('Source staircase highlighted. Guardrails and landing treatment are reversible safety concepts, not engineered details.');
}

function focusGatePreview(){
 if(state.mode==='walk')exitWalk();
 if(!state.gatePreview){toast('Site model still loading.');return;}
 const next=!state.showGatePreview;
 state.showGatePreview=next;
 state.showSurroundings=next;
 $('surroundingsToggle').checked=next;
 state.sectionEnabled=false;$('sectionToggle').checked=false;
 state.floor='all';
 for(const b of document.querySelectorAll('#floorButtons button'))b.classList.toggle('active',b.dataset.floor==='all');
 $('gateBtn').textContent=next?'✕ END GATE PREVIEW':'▣ INSPECT GATE / BOUNDARY';
 refreshVisibility();
 if(next){
  const target=state.siteContext.gateWorld.clone();
  orbit.target.copy(target);
  camera.position.set(target.x+6.6,target.y+4.0,target.z+8.6);camera.lookAt(target);orbit.update();
  $('locationText').textContent='S1 SITE PLAN · 4M SLIDING GATE';
  toast('Site-plan aligned compound preview · confirm final plot registration against survey.');
 }else focusMainBuilding();
}
function frameBuilding(floor=state.floor){
 if(state.mode==='walk')exitWalk();
 const bounds=bestArchitecturalBounds(floor);
 const target=bounds.getCenter(new THREE.Vector3());
 const size=bounds.getSize(new THREE.Vector3());
 orbit.enabled=true;
 orbit.target.copy(target);
 const distance=Math.max(13,Math.max(size.x,size.z,9)*.9);
 camera.position.set(target.x+distance*.65,target.y+Math.max(10,size.y*.6+6),target.z+distance*.85);
 camera.lookAt(target);
 orbit.update();
 $('locationText').textContent=state.showSurroundings?
  'S1 SITE-PLAN COMPOUND · PREVIEW ALIGNMENT':'ACTUAL IFC ARCHITECTURE';
 $('levelText').textContent=floor==='all'?'ALL LEVELS':levelNames[floor];
}
function applyFloorSelection(choice){
 clearStairHighlight();
 const wasWalking=state.mode==='walk';
 state.floor=choice;
 state.sectionEnabled=choice!=='all';
 $('sectionToggle').checked=state.sectionEnabled;
 for(const el of document.querySelectorAll('#floorButtons button')){
  el.classList.toggle('active',el.dataset.floor===choice);
 }
 refreshVisibility();
 if(wasWalking){
  const desired=choice==='all'?state.footY:(sourceLevels[choice]??0);
  const position=choice==='all'?new THREE.Vector3(camera.position.x,state.footY,camera.position.z):findSpawn(desired);
  if(position){setWalkCamera(position);if(!matchMedia('(pointer:coarse)').matches)fps.lock();}
  else{exitWalk();toast('No confirmed floor surface found at this storey.');}
 }else frameBuilding(choice);
 if(choice==='second')toast('Roof level (+6.60m). This is not a third occupied floor.');
 else toast(choice==='all'?'Showing the source model across all storeys':levelNames[choice]+' selected');
}
function syncNewLayers(initialManifest){
 if(layerSync)return layerSync;
 layerSync=syncSourceLayers(initialManifest).finally(()=>{layerSync=null;syncScheduledPause();wakeScheduledFrame();});
 return layerSync;
}
async function syncSourceLayers(initialManifest){
 let manifest=initialManifest;
 if(!manifest){
  if(phase18Requests)manifest=await phase18Requests.json(assetURL('/ifc/house/manifest.json'),{cache:'no-cache',limit:2*1024*1024,signal:phase18LoadAbort.signal});
  else{const res=await fetch(assetURL('/ifc/house/manifest.json')+'?cache='+Date.now(),{cache:'no-store'});if(!res.ok)throw new Error('Cannot fetch source geometry manifest ('+res.status+').');manifest=await res.json();}
 }
 state.sourceManifest=manifest;
 const entries=manifest.layers.filter(x=>x.glb && x.bounds)
  .sort((a,b)=>priority[a.category]-priority[b.category] || (sourceLevels[a.level]??10)-(sourceLevels[b.level]??10) || a.part-b.part);
 // The source includes three known conversion exclusions. These are not
 // available GLB layers, so do not falsely report 76 of 79 loaded as incomplete.
 state.totalLayers=entries.length;
 let newEntries=entries.filter(x=>!state.layers.has(x.name));
 if(!newEntries.length){
  if(!state.decor&&state.layers.size)setupEnhancements();
  if(!state.initialReady)startIntro();
  return;
 }
 phase11Loading=await loadLayersInOrder(newEntries,{
  concurrency:phase18Device.loadingConcurrency,
  load:layer=>{
   if(!phase18Diag?.active)return phase13Assets.load(layer,phase18RecoveryEnabled?phase18LoadAbort.signal:undefined);
   phase18Diag.startLayer(layer.name);
   return phase13Assets.load(layer,phase18RecoveryEnabled?phase18LoadAbort.signal:undefined).then(value=>{phase18Diag.finishLayer(layer.name,true);return value;},err=>{phase18Diag.finishLayer(layer.name,false);throw err;});
  },
  attach:async(layer,gltf)=>{
   if(phase18RecoveryEnabled&&phase18LoadAbort.signal.aborted){const geometries=new Set(),materials=new Set();gltf.scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)materials.add(m);});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();throw new DOMException('Aborted','AbortError');}
   const elements=await addSourceLayer(layer,gltf);
   if(phase18Diag?.active)phase18Diag.mark('layer-attached',{id:layer.name,elements});
   // Hold introduction until all structural and furnishing files have loaded.
   // The earlier 3-layer trigger framed the camera before surrounding walls arrived.
   let numerator=state.layers.size,denominator=state.totalLayers;
   progress((numerator/Math.max(1,denominator))*100,
      numerator+'/'+denominator+' source layers loaded · '+layer.category+' · '+elements+' objects');
   if(!phase18StartupQA||state.initialReady)refreshVisibility();
   if(phase18StartupQA||state.loadedLayers%5===0)await new Promise(resolve=>setTimeout(resolve,0));
  },onError:(layer,err)=>{
   console.warn('[AutoMinds Source] Layer failed',layer.name,err);
   if(phase18Diag?.active)phase18Diag.warn('Layer '+layer.name+': '+String(err));
   toast('Some source components could not be displayed: '+layer.name);
  }
 });
 if(phase18RecoveryEnabled&&state.layers.size!==state.totalLayers){phase18Recovery.failed('incomplete-source-layers');throw Error('House loading incomplete: '+state.layers.size+'/'+state.totalLayers+' layers. Reload to retry missing source geometry.');}
 if(phase18StartupQA){refreshVisibility();progress(100,'Preparing source-backed interiors and navigation');await new Promise(resolve=>setTimeout(resolve,0));}
 if(phase18Diag?.active)phase18Diag.mark('enhancements-start');
 setupEnhancements();
 if(phase18Diag?.active)phase18Diag.mark('enhancements-complete');
 // Rebuild only on a new source-layer import, not on the animation loop.
 phase10Renderer?.dispose();
 phase10Indexes.clear();
 phase18Collision?.clear();
 if(phase18CollisionEnabled)phase18Collision=createCollisionRaycaster({sourceMeshes:state.meshes.map(r=>r.mesh)});
 if(phase18StartupQA){progress(100,'Preparing rendering batches');await new Promise(resolve=>setTimeout(resolve,0));}
 if(phase18Diag?.active)phase18Diag.mark('batching-start');
 const batchOptions={scene,sourceRecords:state.meshes,residency:createPhase11Residency({now:()=>performance.now()+(qaPage?phase11QAClockOffset:0)}),
  roots:[sourceRoot,state.siteContext?.root,state.stage4LivingDining?.root,state.phase15?.root,
   state.stage5BedroomsStudy?.root,state.stage6WetAreas?.root,
   state.stage7StairsBalconiesLighting?.root,state.dining?.root,
   ...[...state.decor.rooms.values()].map(room=>room.zone),state.movedSofa?.root,state.stairSafety?.root,
   state.balconies?.root]};
 if(phase1820Probe){mark1820('batching-deferred',{sourceLayers:state.layers.size,meshes:state.meshes.length});phase1820BatchOptions=batchOptions;phase10Renderer=null;}
 else phase10Renderer=createPhase10Renderer(batchOptions);
 if(phase18VisibilityEnabled){
  const candidates=new Set(state.meshes.filter(r=>r.category==='furniture').map(r=>r.mesh));
  scene.traverse(o=>{if(o.isMesh&&o.userData.phase14Asset&&!o.userData.phase14CollisionOnly)candidates.add(o);});
  phase18Visibility=createVisibilityPass({occluders:state.meshes.filter(r=>r.category==='walls').map(r=>r.mesh),candidates:[...candidates]});
 }
 if(phase18Diag?.active)phase18Diag.mark('batching-complete');
 console.info('[Phase 10 render optimization]',phase10Renderer?.status()??'Deferred for local startup isolation');
 if(!state.initialReady)startIntro();
 else if(state.mode==='orbit'&&!state.stairHighlight&&!state.showGatePreview){
  if(publicPreview)frameBuilding();else focusMainBuilding();
 }
 progress(100,state.layers.size+'/'+state.totalLayers+' IFC geometry tiles ready · 5 source bed positions enriched');
 // Dedicated source stair QA deep link, activated once proxy components exist.
 if(!state.stairPreviewDone && new URLSearchParams(location.search).get('focus')==='stairs'){
  const hasStairs=state.meshes.some(r=>isResidenceRecord(r) && /TREAD|STAIR|LANDING|STEP/i.test(String(r.mesh.userData.ifc?.name||'')));
  if(hasStairs){state.stairPreviewDone=true;focusSourceStairs();}
 }
 $('hudStatus').textContent=state.visibleMeshes.toLocaleString()+' SOURCE ELEMENTS';
 console.info('[AutoMinds Source] loaded source layers',state.layers.size,'/',manifest.layers.length,
  'conversion failures',manifest.missingOrFailed?.length||0);
}
function startIntro(){
 if(state.initialReady)return;
 state.initialReady=true;
 mark1820('model-ready-before-render');
 syncScheduledPause();wakeScheduledFrame();
 if(phase18Diag?.active)phase18Diag.ready();
 $('loading').classList.add('hidden');
 if(publicPreview||new URLSearchParams(location.search).has('preview')){
  $('intro').classList.add('hidden');
  // Show the actual designed house and landscaped compound immediately.
  // focusMainBuilding() would turn the compound off, so frame instead.
  frameBuilding();
  const requestedDrawing=new URLSearchParams(location.search).get('drawing');
  if(requestedDrawing){
   const i=clientDrawings.findIndex(d=>d.floor===requestedDrawing || d.label.toLowerCase().includes(requestedDrawing.toLowerCase()));
   if(i>=0){state.drawingIndex=i;showArchitecturalDrawing(true);}
  }
 }else{
  $('intro').classList.remove('hidden');
 }
}
async function begin(){
 try{
  if(phase18Diag?.active)phase18Diag.mark('manifest-fetch-start');
  let manifest,map;
  if(phase18Requests){[manifest,map]=await Promise.all([phase18Requests.json(assetURL('/ifc/house/manifest.json'),{limit:2*1024*1024,cache:'no-cache',signal:phase18LoadAbort.signal}),phase18Requests.json(assetURL('/ifc/house/source-elements.json'),{limit:4*1024*1024,cache:'no-cache',signal:phase18LoadAbort.signal})]);}
  else{const [metaResp,elementResp]=await Promise.all([fetch(assetURL('/ifc/house/manifest.json')+'?x='+Date.now(),{cache:'no-store'}),fetch(assetURL('/ifc/house/source-elements.json'),{cache:'force-cache'})]);if(!metaResp.ok)throw new Error('Missing IFC model manifest.');if(!elementResp.ok)throw new Error('Missing IFC source element classification.');[manifest,map]=await Promise.all([metaResp.json(),elementResp.json()]);}
  state.elements=map;
  state.sourceManifest=manifest;
  if(phase18Diag?.active)phase18Diag.mark('manifest-ready',{layers:manifest.layers.length,elements:Object.keys(map).length});
  if(phase18Diag?.active)phase18Diag.mark('textures-start');
  phase13Textures=await loadStudioKTX2({renderer,assetURL,manifest:manifest.phase13Textures,maps,materials:mat,qaPage,resolution:phase18TextureResolution});
  if(phase18Diag?.active)phase18Diag.mark('textures-ready',{available:phase13Textures.available});
  const requestedFloor=new URLSearchParams(location.search).get('floor');
  if(['ground','first','second'].includes(requestedFloor)){
   state.floor=requestedFloor;
   state.sectionEnabled=true;
   $('sectionToggle').checked=true;
   for(const b of document.querySelectorAll('#floorButtons button'))b.classList.toggle('active',b.dataset.floor===requestedFloor);
  }
  determineOrigin(manifest);
  $('elementTotal').textContent=Object.keys(map).length.toLocaleString();
  progress(7,'Read real IFC element index');
  if(qaPage&&new URLSearchParams(location.search).has('offlineFurniture')){
   const report=await preloadOfflineFurniture({assetURL,ids:['curved-dining-chair','sculptural-accent-chair','sculptural-dining-table','rounded-coffee-table','balcony-chair','balcony-wire-table','decorative-vase','curved-sofa','rest-chaise'],maxBytes:2000000});
   phase18Diag?.mark('offline-furniture-preload',report);
  }
  try{await syncNewLayers(manifest);}finally{clearOfflineFurniture();}
  // GitHub Pages deployments are immutable. Do not poll the source
  // manifest every 35 seconds in normal production visitor sessions.
  if(!publicPreview||qaPage)
   setInterval(()=>syncNewLayers().catch(err=>console.warn('Layer manifest poll failed',err)),35000);
 }catch(e){if(phase18Recovery){phase18Recovery.failed('initialization-failed');phase18Requests.cancelAll();}if(phase18Diag?.active){phase18Diag.warn(e?.message||e);phase18Diag.mark('initialization-failed');}fatal(e?.message||e)}
}
begin();

// ---------- Architectural map derived from real element bounds ----------
function mapDraw(){
 const c=$('mapCanvas');
 const ctx=c.getContext('2d');const W=c.width,H=c.height;
 ctx.clearRect(0,0,W,H);
 ctx.fillStyle='#0c252a';ctx.fillRect(0,0,W,H);
 let bounds=bestArchitecturalBounds(state.floor);
 let size=bounds.getSize(new THREE.Vector3());
 let margin=20,s=Math.min((W-margin*2)/Math.max(10,size.x),(H-margin*2)/Math.max(10,size.z));
 const ox=W/2 - (bounds.min.x+bounds.max.x)*.5*s;
 const oz=H/2 - (bounds.min.z+bounds.max.z)*.5*s;
 const xp=x=>x*s+ox,zp=z=>z*s+oz;
 ctx.strokeStyle='rgba(160,202,193,.13)';
 for(let x=0;x<W;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
 for(let y=0;y<H;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
 const records=state.meshes.filter(x=>
  ['walls','slabs'].includes(x.category) &&
  (state.floor==='all'||x.layer.level===state.floor) &&
  isRecordVisible(x)
 );
 for(const r of records){
  const b=r.box;
  const dx=Math.max(.6,b.max.x-b.min.x),dz=Math.max(.6,b.max.z-b.min.z);
  ctx.strokeStyle=r.category==='walls'?'rgba(238,202,160,.65)':'rgba(180,203,196,.16)';
  ctx.lineWidth=r.category==='walls'?1.3:.5;
  ctx.strokeRect(xp(b.min.x),zp(b.min.z),dx*s,dz*s);
 }
 if(state.mode==='walk'){
  const x=xp(camera.position.x),y=zp(camera.position.z);
  ctx.fillStyle='#edc38c';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
  const dir=new THREE.Vector3();camera.getWorldDirection(dir);
  ctx.strokeStyle='#ffd6a1';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dir.x*17,y+dir.z*17);ctx.stroke();
 }
 ctx.fillStyle='#aec5bf';ctx.font='bold 9px DM Sans';ctx.fillText('SOURCE IFC · METRE SCALE',13,H-10);
}
function isRecordVisible(rec){
 if(rec.mesh.userData.isMaidRoomSeal)
  return Boolean(state.maidAccess?.root?.visible&&rec.mesh.visible);
 let group=state.layers.get(rec.layer.name);
 return Boolean(group?.group.visible && rec.mesh.visible && visibleSourceRecord(rec));
}

// ---------- Collision-aware first-person navigation on imported IFC geometry ----------
const eyeHeight=1.64;
const visitorRadius=.32; // comfortable minimum wall clearance in real IFC metres
const axisDown=new THREE.Vector3(0,-1,0);
const normalMatrix=new THREE.Matrix3();
const candidatePos=new THREE.Vector3();
function nearby(list,x,y,z,dist=1.8){
 // During initial source correction/setup, geometry bounds may still
 // change. Once installed, the broad phase uses immutable source boxes.
 if(state.initialReady&&(list===state.solids||list===state.floors)){
  let entry=phase10Indexes.get(list);
  if(!entry||entry.count!==list.length){
   entry={count:list.length,index:createPhase10SpatialIndex(list)};
   phase10Indexes.set(list,entry);
  }
  return entry.index.query(x,y,z,dist,isRecordVisible);
 }
 return list.filter(record=>{
  if(!isRecordVisible(record))return false;
  const b=record.box;
  return x>=b.min.x-dist && x<=b.max.x+dist &&
   z>=b.min.z-dist && z<=b.max.z+dist &&
   y>=b.min.y-2 && y<=b.max.y+3;
 });
}
// Stage 2 ceiling treatments are permitted only under actual IFC slab triangles.
const upcaster=new THREE.Raycaster();
const upVector=new THREE.Vector3(0,1,0);
function sampleSourceCeiling(x,z,datum){
 const start=datum+2.24,limit=datum+3.64;
 const candidates=state.meshes.filter(r=>
  r.category==='slabs'&&isResidenceRecord(r)&&r.mesh.visible&&
  r.box.min.x<=x+.04&&r.box.max.x>=x-.04&&
  r.box.min.z<=z+.04&&r.box.max.z>=z-.04&&
  r.box.max.y>=datum+2.38&&r.box.min.y<=limit).map(r=>r.mesh);
 if(!candidates.length)return null;
 upcaster.set(new THREE.Vector3(x,start,z),upVector);
 upcaster.far=limit-start;
 const hits=upcaster.intersectObjects(candidates,false);
 const hit=hits.find(h=>h.point.y>=datum+2.38&&h.point.y<=limit);
 return hit?{y:hit.point.y,
  sourceIFCGuid:hit.object.userData?.ifc?.guid??null}:null;
}
function sampleGround(x,z,targetY,maxRise=.9,maxFall=1.25){
 const starts=new THREE.Vector3(x,targetY+maxRise,z);
 downcaster.set(starts,axisDown);
 downcaster.far=maxRise+maxFall;
 const candidates=nearby(state.floors,x,targetY,z,.15)
  .filter(isWalkableSourceSurface).map(r=>r.mesh);
 const outdoor=()=>state.mode==='walk'?
  state.siteWalk?.sample(x,z,targetY,maxRise,maxFall)??null:null;
 const stairDeck=state.stairSafety?.transitionDeck;
 const stairBox=state.stairSafety?.walkSurfaceBox;
 if(state.stairSafety?.root?.visible&&stairDeck?.visible&&stairBox&&
   x>=stairBox.min.x-.02&&x<=stairBox.max.x+.02&&
   z>=stairBox.min.z-.02&&z<=stairBox.max.z+.02)candidates.push(stairDeck);
 if(!candidates.length)return outdoor();
 const hits=phase18Collision?phase18Collision.query(downcaster,candidates):downcaster.intersectObjects(candidates,false);
 for(const h of hits){
  const y=h.point.y;
  const rise=y-targetY;
  if(rise>maxRise-.02 || rise<-maxFall)continue;
  if(h.face){
   normalMatrix.getNormalMatrix(h.object.matrixWorld);
   const n=h.face.normal.clone().applyMatrix3(normalMatrix);
   if(Math.abs(n.y)<.56)continue;
  }
  return {x:h.point.x,z:h.point.z,y,object:h.object};
 }
 const seam=sourceSlabSeamSupport(state.floors,x,z,targetY,maxRise,maxFall,isRecordVisible);
 if(seam)return {x,z,y:seam.y,object:seam.record.mesh,sourceSlabSeam:true};
 return outdoor();
}
function findSpawn(level=0,x=null,z=null,nearFurniture=false){
 const bounds=bestArchitecturalBounds('all');
 const mid=bounds.getCenter(new THREE.Vector3());
 // The central IFC doorway cluster provides a more useful starting viewpoint
 // than the midpoint between multiple geographically separated source groups.
 const point=level>=3.0?[114.1,-11.1]:[111.68,-7.10];
 const xx=x??(point[0]-state.origin.x),zz=z??(point[1]-state.origin.z);
 const offsets=nearFurniture?[[1.8,0],[-1.8,0],[0,1.8],[0,-1.8],[2.3,0],[-2.3,0],[0,2.3],[0,-2.3],[2,1.1],[-2,1.1],[2,-1.1],[-2,-1.1],[1.4,1.7],[-1.4,1.7],[1.4,-1.7],[-1.4,-1.7]]:
 [[0,0],[1.2,0],[-1.2,0],[0,1.2],[0,-1.2],[2,1],[-2,0],[0,3],[0,-3],[4,0],[-4,0],[3,-3],[-3,3],[5,4],[-5,-4],[6,0],[-6,0],[0,6],[0,-6],[8,3],[-8,-3]];
 let best=null,bestScore=-Infinity;
 for(const [a,b] of offsets){
  const candidate=sampleGround(xx+a,zz+b,level,2.4,2.0);
  if(!candidate || Math.abs(candidate.y-level)>1.45)continue;
  if(nearFurniture&&!insidePolygon([candidate.x+state.origin.x,candidate.z+state.origin.z],nearFurniture.outline))continue;
  const hazard=nearby(state.solids,candidate.x,candidate.y+1,candidate.z,.65)
   .filter(r=>{
    if(!r.mesh.visible)return false;
    if(!['walls','columns','doors','furniture','proxies'].includes(r.category))return false;
    const name=String(r.mesh.userData.ifc?.name||'').toUpperCase();
    if(r.category==='proxies'&&(/TREAD|STAIR|SLA -|LANDING|STEP/.test(name)))return false;
    const b=r.box;
    if(candidate.y+.28>b.max.y||candidate.y+1.56<b.min.y)return false;
    return candidate.x>b.min.x-visitorRadius&&candidate.x<b.max.x+visitorRadius&&candidate.z>b.min.z-visitorRadius&&candidate.z<b.max.z+visitorRadius;
   });
  if(hazard.length||state.phase15?.blocks(candidate.x,candidate.z,candidate.y,visitorRadius))continue;
  if(state.dining?.root.visible&&state.dining.collisionBoxes.some(b=>
   candidate.y+1.2>b.min.y&&candidate.y+.2<b.max.y &&
   candidate.x>b.min.x-.3 && candidate.x<b.max.x+.3 &&
   candidate.z>b.min.z-.3 && candidate.z<b.max.z+.3))continue;
  if(state.decor?.group.visible&&state.decor.collisionBoxes.some(b=>{
   return candidate.y+1.45>b.min.y && candidate.y+.22<b.max.y &&
    candidate.x>b.min.x-visitorRadius && candidate.x<b.max.x+visitorRadius &&
    candidate.z>b.min.z-visitorRadius && candidate.z<b.max.z+visitorRadius;
  }))continue;
  const position=new THREE.Vector3(candidate.x,candidate.y,candidate.z);
  if(!nearFurniture)return position;
  // Choose the widest confirmed open area around original furniture rather than a closet corner.
  let wallClearance=3;
  for(const r of nearby(state.solids,candidate.x,candidate.y+1,candidate.z,3)){
   if(!['walls','columns','doors'].includes(r.category))continue;
   const b=r.box;
   if(candidate.y+1.3<b.min.y || candidate.y+.3>b.max.y)continue;
   const dx=Math.max(b.min.x-candidate.x,0,candidate.x-b.max.x);
   const dz=Math.max(b.min.z-candidate.z,0,candidate.z-b.max.z);
   wallClearance=Math.min(wallClearance,Math.hypot(dx,dz));
  }
  const score=Math.min(wallClearance,2.2) - Math.abs(Math.hypot(a,b)-2.1)*.25;
  if(score>bestScore){bestScore=score;best=position;}
 }
 return best; // No safe floor points are fabricated.
}
function setWalkCamera(position){
 state.footY=position.y;
 camera.position.set(position.x,position.y+eyeHeight,position.z);
 camera.rotation.set(0,Math.PI,0,'YXZ');
 camera.fov=73;camera.updateProjectionMatrix();
 orbit.target.copy(new THREE.Vector3(position.x,position.y+eyeHeight,position.z-3));
}
function enterWalk(position=null,lookTarget=null){
 if(state.layers.size===0){toast('Architectural geometry is still loading.');return;}
 const elevation=sourceLevels[state.floor]??0;
 let spawn=position??findSpawn(elevation);
 if(!spawn){toast('No verified walkable floor found here. Select a modelled floor or double-click a floor slab.');return;}
 setWalkCamera(spawn);
 if(lookTarget)camera.lookAt(new THREE.Vector3(lookTarget.x,spawn.y+eyeHeight-.12,lookTarget.z));
 state.mode='walk';state.walkEnabled=true;orbit.enabled=false;
 state.showSurroundings=true;
 $('surroundingsToggle').checked=true;
 refreshVisibility(); // restore entire roof and source ceiling for full-height first person
 $('walkBtn').textContent='✕ EXIT WALK';
 if(!matchMedia('(pointer:coarse)').matches)fps.lock();
 $('crosshair').classList.remove('hidden');
 $('locationText').textContent='INTERACTIVE WALKTHROUGH';
 updateDoorHint();
 toast('Walk with WASD · look around with your mouse · Esc releases the pointer.');
}
function enterOutdoorWalk(){
 if(!state.initialReady||!state.siteWalk){toast('Compound geometry is still loading.');return null;}
 const spawn=state.siteWalk.outdoorSpawn();
 if(!spawn){toast('No verified open outdoor standing area was found.');return null;}
 const house=state.siteContext.house;
 enterWalk(spawn,new THREE.Vector3(
  (house.minX+house.maxX)/2-state.origin.x,2.15,
  (house.minZ+house.maxZ)/2-state.origin.z));
 state.walkZone='compound';
 $('levelText').textContent='COMPOUND';
 $('locationText').textContent='FIRST PERSON · WALK OUTSIDE';
 toast('Outdoor walk active · WASD around the house · use the entrance door to walk inside.');
 return spawn;
}
function exitWalk(){
 if(state.mode!=='walk')return;
 state.mode='orbit';state.walkEnabled=false;
 camera.fov=66;camera.updateProjectionMatrix();
 refreshVisibility();
 $('walkBtn').textContent='⌖ WALK INSIDE';
 fps.unlock();
 orbit.enabled=true;
 const dir=new THREE.Vector3();camera.getWorldDirection(dir);
 orbit.target.copy(camera.position.clone().addScaledVector(dir,4));
 orbit.update();
 $('crosshair').classList.add('hidden');
 $('locationText').textContent='SOURCE MODEL · ORBIT';
 updateDoorHint();
}
fps.addEventListener('unlock',()=>{
 if(state.mode==='walk'&&!matchMedia('(pointer:coarse)').matches){
  toast('Mouse released. Click the house again to continue walking, or select a floor.');
 }
});
renderer.domElement.addEventListener('click',()=>{
 if(state.mode==='walk'&&!fps.isLocked&&!matchMedia('(pointer:coarse)').matches)fps.lock();
});
function detectObstacle(oldX,oldZ,nextX,nextZ,footY){
 if(!phase18Diag?.active)return detectObstacleCore(oldX,oldZ,nextX,nextZ,footY);
 const t=performance.now();try{return detectObstacleCore(oldX,oldZ,nextX,nextZ,footY);}finally{phase18Diag.sample('collision',performance.now()-t);}
}
function detectObstacleCore(oldX,oldZ,nextX,nextZ,footY){
 state.lastCollisionBlocker=null;
 const diff=new THREE.Vector3(nextX-oldX,0,nextZ-oldZ);
 const distance=diff.length();
 if(distance<.0001)return false;
 const direction=diff.clone().normalize();
 const passageDoor=state.doorSystem?.nearest(
  new THREE.Vector3(nextX,footY+1,nextZ),footY,1.1);
 const narrowOpenDoorRadius=passageDoor?.current>.85?
   Math.min(visitorRadius,Math.max(.16,passageDoor.width/2-.10)):visitorRadius;
 if(state.mode==='walk'&&state.siteWalk?.blocksTraversal(oldX,oldZ,nextX,nextZ,footY)){
  state.lastCollisionBlocker={kind:'S1 site boundary or fixed compound obstacle'};return true;
 }
 if(state.planCirculation?.kitchenDoor?.blocksTraversal(
  new THREE.Vector3(oldX,footY+1,oldZ),
  new THREE.Vector3(nextX,footY+1,nextZ),footY,visitorRadius)){
  state.lastCollisionBlocker={kind:'closed kitchen/dining door'};return true;
 }
 if(state.doorSystem?.blocksTraversal(
  new THREE.Vector3(oldX,footY+1,oldZ),
  new THREE.Vector3(nextX,footY+1,nextZ),footY,visitorRadius))return true;
 if(state.windows?.blocksTraversal(
  new THREE.Vector3(oldX,footY+1,oldZ),
  new THREE.Vector3(nextX,footY+1,nextZ),footY,narrowOpenDoorRadius)){
  state.lastCollisionBlocker={kind:'solid glazed window'};return true;
 }
 if(state.facadeAudit?.blocksTraversal(
  new THREE.Vector3(oldX,footY+1,oldZ),
  new THREE.Vector3(nextX,footY+1,nextZ),footY,visitorRadius)){
  state.lastCollisionBlocker={kind:'fixed facade glass'};return true;
 }
 if(state.showStairSafety&&state.stairSafety?.blocksTraversal(
  new THREE.Vector3(oldX,footY+1,oldZ),
  new THREE.Vector3(nextX,footY+1,nextZ),footY,visitorRadius)){
  state.lastCollisionBlocker={kind:'protected staircase guard'};return true;
 }
 if(state.showBalconies&&state.balconies?.blocksTraversal(
  new THREE.Vector3(oldX,footY+1,oldZ),
  new THREE.Vector3(nextX,footY+1,nextZ),footY,visitorRadius)){
  state.lastCollisionBlocker={kind:'balcony glass guard'};return true;
 }
 if(state.phase15?.blocks(nextX,nextZ,footY,visitorRadius)){state.lastCollisionBlocker={kind:'Phase 15H living/dining furniture'};return true;}
 if(state.stage3Kitchen?.blocks?.(nextX,nextZ,footY,visitorRadius)){state.lastCollisionBlocker={kind:'Phase 14D kitchen furniture'};return true;}
 const candidates=nearby(state.solids,nextX,footY+1.05,nextZ,1.3);
 const rayMeshes=candidates.filter(r=>{
  if(!r.mesh.visible||r.mesh.userData.functionallyReplacedDoorId)return false;
  // The source SW-004 face crosses both storeys. Preserve its upstairs wall
  // while ignoring its selectively concealed ground-floor half in collisions.
  if(r.mesh.userData.clientStairKitchenGroundFaceClipped&&footY<1.55)return false;
  const type=r.category;
  if(type==='railings')return true;
  if(type==='proxies'){
   const name=String(r.mesh.userData.ifc?.name||'').toUpperCase();
   if(name.includes('TREAD')||name.includes('SLAB')||name.startsWith('SLA'))return false;
  }
  return true;
 }).map(r=>r.mesh);
 if(state.doorSystem)rayMeshes.push(...state.doorSystem.collisionMeshes());
 if(state.enhancedFurniture&&state.showFurniture&&state.decor){
  // Optional detailed beds retain real-geometry physical obstructions.
  for(const b of state.decor.collisionBoxes??[]){
   if(footY+1.45<b.min.y||footY+.25>b.max.y)continue;
   if(nextX>b.min.x-visitorRadius && nextX<b.max.x+visitorRadius &&
      nextZ>b.min.z-visitorRadius && nextZ<b.max.z+visitorRadius){
      state.lastCollisionBlocker={kind:'resized bedroom furniture',bounds:[b.min.toArray(),b.max.toArray()]};
      return true;
    }
  }
 }
 if(state.dining?.root.visible){
  const boxes=state.dining.collisionBoxes;
  if(boxes.some(b=>footY+.9>b.min.y&&footY+.22<b.max.y &&
   nextX>b.min.x-visitorRadius && nextX<b.max.x+visitorRadius &&
   nextZ>b.min.z-visitorRadius && nextZ<b.max.z+visitorRadius)){
   state.lastCollisionBlocker={kind:'six-seat dining furniture'};
   return true;
  }
 }
 if(!rayMeshes.length)return false;
 const headHeights=[.37,.86,1.35,1.57];
 // Narrow source door leaves can be only ~0.57 m across. Briefly tighten the
 // visitor's collision envelope while crossing an OPEN door; retain normal
 // comfortable clearance everywhere else without changing architect dimensions.
 const clearanceRadius=narrowOpenDoorRadius;
 const cast=new THREE.Raycaster();
 cast.far=distance+.29;
 const sideways=new THREE.Vector3(-direction.z,0,direction.x);
 for(const h of headHeights)for(const offset of [-clearanceRadius,0,clearanceRadius]){
  const origin=new THREE.Vector3(oldX,footY+h,oldZ).addScaledVector(sideways,offset);
  cast.set(origin,direction);
  const hits=phase18Collision?phase18Collision.query(cast,rayMeshes):cast.intersectObjects(rayMeshes,false);
  const blocking=hits.find(hit=>{
   if(hit.distance>=distance+.19)return false;
   // An open IFC door is genuinely passable only through a wall aperture tied
   // to THAT door's source location. Do not ignore arbitrary furniture or walls.
   if(hit.object.userData.doorId)return true;
   if(state.repairDoorApertures &&
      state.doorApertureAudit?.permitsOpenDoorWallHit(hit,footY))return false;
   return true;
  });
  if(blocking){
    state.lastCollisionBlocker={kind:'IFC source mesh',doorId:blocking.object?.userData?.doorId,name:blocking.object?.userData?.ifc?.name??blocking.object?.name??null,
      guid:blocking.object?.userData?.ifc?.guid??null,
      point:blocking.point.toArray().map(x=>+x.toFixed(3)),distance:+blocking.distance.toFixed(3)};
    return true;
  }
 }
 return false;
}
function advanceWalk(dt){
 if(state.mode!=='walk')return;
 const mobile=matchMedia('(pointer:coarse)').matches;
 if(!mobile && !fps.isLocked)return;
 let ahead=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-state.joyY;
 let sideways=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+state.joyX;
 const magnitude=Math.hypot(ahead,sideways);
 if(magnitude<.05)return;
 const speed=(keys.ShiftLeft||keys.ShiftRight)?4.4:2.7;
 const scale=speed*Math.min(.05,dt)/Math.max(1,magnitude);
 ahead*=scale;sideways*=scale;
 const beforeX=camera.position.x,beforeZ=camera.position.z;
 function trial(kind,value){
  const x=camera.position.x,z=camera.position.z;
  if(kind==='forward')fps.moveForward(value);
  else fps.moveRight(value);
  if(detectObstacle(x,z,camera.position.x,camera.position.z,state.footY)){
   camera.position.x=x;camera.position.z=z;return;
  }
  const ground=sampleGround(camera.position.x,camera.position.z,state.footY,.27,.67);
  if(!ground){
   // No source-derived walkable surface: do not silently float out of the building.
   camera.position.x=x;camera.position.z=z;return;
  }
  if(ground.y-state.footY<=.26 && state.footY-ground.y<=.67)state.footY=ground.y;
  else{camera.position.x=x;camera.position.z=z;}
 }
 if(ahead)trial('forward',ahead);
 if(sideways)trial('right',sideways);
 // Vertically follow the real floor and tread elevations; avoid camera jumps.
 const targetY=state.footY+eyeHeight;
 camera.position.y=THREE.MathUtils.lerp(camera.position.y,targetY,Math.min(1,dt*15));
 if(Math.hypot(camera.position.x-beforeX,camera.position.z-beforeZ)>.01){
  const alt=state.footY;
  $('levelText').textContent=state.walkZone==='compound'?'COMPOUND':
   alt<1.5?'GROUND FLOOR':alt<4.75?'FIRST FLOOR':'ROOF LEVEL';
  $('locationText').textContent=state.walkZone==='compound'?
    'FIRST PERSON · OUTDOOR WALK':'FIRST PERSON · ACTUAL GEOMETRY';
 }
}
function nearestInteractiveDoor(){
 const kitchen=state.planCirculation?.kitchenDoor;
 const planDoor=kitchen?.near(camera.position,state.footY,1.75)?kitchen:null;
 const sourceDoor=state.doorSystem?.nearest(camera.position,state.footY,2.0);
 if(planDoor && (!sourceDoor||planDoor.distanceTo(camera.position)<
   Math.hypot(camera.position.x-sourceDoor.position.x,
              camera.position.z-sourceDoor.position.z)))return {kind:'kitchen',door:planDoor};
 return sourceDoor?{kind:'ifc',door:sourceDoor}:
   planDoor?{kind:'kitchen',door:planDoor}:null;
}
function toggleNearestDoor(){
 const candidate=nearestInteractiveDoor();
 if(!candidate){toast('Move closer to an actual door.');return;}
 if(candidate.kind==='kitchen'){
  const result=candidate.door.toggle(camera.position,state.footY);
  if(!result.ok){toast(result.reason);return;}
  toast((result.open?'Opening':'Closing')+' Kitchen–Dining door');
 }else{
  const targeted=state.doorSystem.raycastDoorFromCamera(camera,2.8);
  const chosen=(targeted&&Math.abs(state.footY-targeted.groundY)<1.24)?
   targeted:candidate.door;
  const result=state.doorSystem.toggle(chosen,camera.position);
  if(!result.ok){toast(result.reason);return;}
  toast((result.open?'Opening':'Closing')+' '+
   (result.door.style==='slide'?'sliding':'hinged')+' door '+result.door.id);
 }
 updateDoorHint();
}
function updateDoorHint(){
 const container=$('doorInteract');
 if(state.mode!=='walk'||!state.doorSystem){
  container.classList.add('hidden');return;
 }
 const candidate=nearestInteractiveDoor();
 if(!candidate){container.classList.add('hidden');return;}
 const door=candidate.door,open=door.target>.5;
 container.classList.remove('hidden');
 $('doorHint').textContent=candidate.kind==='kitchen'?
  'Kitchen–Dining door · '+(open?'Open':'Closed')+' · Press E to '+(open?'close':'open')+' · hinged':
  'Door '+door.id+' · '+(open?'Open':'Closed')+' · Press E to '+
   (open?'close':'open')+' · '+(door.style==='slide'?'sliding':door.style==='double'?'double':'hinged');
 $('doorActionBtn').textContent=open?'CLOSE DOOR':'OPEN DOOR';
}

function diagnoseRouteGridPassages(){
 if(!state.initialReady||!state.planCirculation)return [];
 const saved=state.doorSystem?.doors.map(d=>({d,current:d.current,target:d.target}))??[];
 const prev={floor:state.floor,section:state.sectionEnabled};
 try{
  state.floor='all';state.sectionEnabled=false;refreshVisibility();
  for(const {d} of saved){d.current=1;d.target=1;}
  state.doorSystem?.update(.01);
  const step=.16,result=[];
  for(const opening of state.planCirculation.apertures){
   const points=[];
   const localX=opening.cx;
   for(let iz=-6;iz<=6;iz++){
    const z=Math.round((opening.cz+iz*.08)/step)*step;
    const checks=[];
    for(let ix=-4;ix<=4;ix++){
     const x=Math.round((localX+ix*.16)/step)*step;
     const flo=sampleGround(x,z,0,.40,.68);
     const next=sampleGround(x+step,z,0,.40,.68);
     const blocked=Boolean(flo&&next&&detectObstacle(x,z,x+step,z,flo.y));
     checks.push({x:+(x+state.origin.x).toFixed(2),
       a:!!flo,b:!!next,blocked,
       reason:blocked?state.lastCollisionBlocker?.kind:null,
       detail:blocked?state.lastCollisionBlocker?.name:null});
    }
    if(!points.some(p=>Math.abs(p.z-(z+state.origin.z))<.001)){
      points.push({z:+(z+state.origin.z).toFixed(2),checks});
    }
   }
   result.push({id:opening.id,points});
  }
  return result;
 }finally{
  for(const {d,current,target} of saved){d.current=current;d.target=target;}
  state.doorSystem?.update(.01);state.floor=prev.floor;state.sectionEnabled=prev.section;refreshVisibility();
 }
}
function diagnoseS1Openings(){
 if(!state.planCirculation||!state.initialReady)return [];
 const saved=state.doorSystem?.doors.map(d=>({d,current:d.current,target:d.target}))??[];
 for(const {d} of saved){d.current=1;d.target=1;}
 state.doorSystem.update(.02);
 const result=[];
 for(const p of state.planCirculation.apertures){
  const z=p.cz,x=p.cx;
  const steps=[];
  let footY=0;
  for(let i=0;i<=16;i++){
   const atX=x-.75+i*.10;
   const floor=sampleGround(atX,z,footY,.40,.7);
   const to=atX+.075;
   const isBlocked=detectObstacle(atX,z,to,z,footY);
   const item={x:+(atX+state.origin.x).toFixed(3),z:+(z+state.origin.z).toFixed(3),
    floor:floor?+floor.y.toFixed(3):null,
    blocked:isBlocked,reason:isBlocked?state.lastCollisionBlocker:null};
   steps.push(item);
   if(floor&&Math.abs(floor.y-footY)<.5)footY=floor.y;
  }
  result.push({id:p.id,sourceWallGuids:p.sourceWallGuids,steps});
 }
 for(const {d,current,target} of saved){d.current=current;d.target=target;}
 state.doorSystem.update(.02);
 return result;
}
// S1 route verification: sample real source floor surfaces, obey actual
// walls, doors, furniture and balcony guards. No teleport or invented path.
function checkPlanCirculation(targets=PLAN_ROUTE_TARGETS){
 if(!state.initialReady||!state.doorSystem)return {error:'IFC source not loaded'};
 if(state.mode==='walk')exitWalk();
 const prev={floor:state.floor,section:state.sectionEnabled};
 const saved=state.doorSystem.doors.map(d=>({d,current:d.current,target:d.target}));
 const kitchen=state.planCirculation?.kitchenDoor;
 const kitchenWasOpen=kitchen?.target>.5;
 try{
  kitchen?.setOpenForQA(true);
  state.floor='all';state.sectionEnabled=false;refreshVisibility();
  for(const {d} of saved){d.current=1;d.target=1;}
  state.doorSystem.update(.01);
  const bedroomProbe=targets!==PLAN_ROUTE_TARGETS;
  const portals=[...(state.planCirculation?.apertures??[])];
  if(bedroomProbe)for(const d of state.doorSystem.doors){
   if(!d.removedFromPlan||d.permanentOpening)portals.push({id:d.id,cx:d.position.x,cz:d.position.z,alongX:d.alongX,groundY:d.groundY});
  }
  const result=targets.map(t=>{
    const xy=a=>[a[0]-state.origin.x,a[1]-state.origin.z];
    if(t.openDoors){
     for(const d of state.doorSystem.doors){
      d.current=d.target=Number(d.source.some(o=>t.openDoors.includes(o.mesh.userData.ifc?.guid)));
     }
     state.doorSystem.update(.01);
    }
    const start=xy(t.start),end=xy(t.end);
    const route=findPhysicalRoute({
      start,end,level:t.level,gridStep:bedroomProbe ? .12 : .24,maxVisited:bedroomProbe?6500:3500,portals,
      ground:(x,z,y)=>sampleGround(x,z,y,.40,.68),
      blocked:(x,z,nx,nz,y)=>detectObstacle(x,z,nx,nz,y)
    });
    return {id:t.id,label:t.label,drawing:t.drawing,...route};
  });
  return {routes:result,passed:result.filter(r=>r.ok).length,total:result.length,
    sourceGeometryUnchanged:true};
 }finally{
  for(const {d,current,target} of saved){d.current=current;d.target=target;}
  state.doorSystem.update(.01);
  kitchen?.setOpenForQA(kitchenWasOpen);
  state.floor=prev.floor;state.sectionEnabled=prev.section;refreshVisibility();
 }
}
// ---------- Controls, references and interface ----------
function updateStudioAnnePreview(scheme=state.designScheme){
 state.designScheme=scheme;
 state.designSchemeSummary=applyStudioAnneScheme(mat,state.meshes,scheme);
 state.floorPreviewSummary=applyStudioAnneFloorPreview(mat.floor,maps,state.floorPreview);
 const label=STUDIO_ANNE_SCHEMES[scheme]?.label??'Original house preview';
 const status=$('designStudioStatus');
 if(status)status.textContent=label+' · preview only · ambient / task / accent controls separate · IFC unchanged';
 return state.designSchemeSummary;
}
function updateStage2RoomFinish(){
 if(!state.stage2Finishes)return {pending:true};
 const detail=state.stage2Finishes.choose(state.stage2Room,state.stage2Floor);
 state.stage2Finishes.updateVisibility(state.floor,state.mode==='walk');
 const label=$('stage2FinishStatus');
 if(label)label.textContent=detail.style==='source'?
  'Original IFC floor shown · no additional room materials':
  detail.placedTiles+' source-snapped non-colliding tile pieces · '+
  detail.sampledAreaM2.toFixed(1)+' m² sample · room boundary provisional · Studio Anne p. 7';
 return detail;
}

function updateFullStage2Controls(roomId=state.stage2FullRoom){
 const status=$('stage2FullStatus'),system=state.stage2SurfaceSystem;
 if(!system)return {ready:false};
 const detail=system.roomStatus(roomId),summary=system.summary();
 $('stage2FullRoom').value=roomId;
 $('stage2FullPalette').value=detail.selection.palette;
 $('stage2FullFloor').value=detail.selection.floor;
 $('stage2FullWall').value=detail.selection.wall;
 $('stage2FullCeiling').value=detail.selection.ceiling;
 $('stage2FullSkirting').checked=detail.selection.skirting;
 status.textContent=summary.enhancedRooms+' / 10 rooms have proposed finishes · '+
  summary.tiles+' source-floor-backed tile pieces · '+
  summary.finishedSourceWallParts+' existing wall segments · '+
  summary.ceilingPanels+' overhead source-slab panels · '+
  summary.skirtingPieces+' source-wall skirting pieces · '+
  'No client approval is implied.';
 return {...detail,summary};
}
function applyFullStage2Room(){
 const roomId=$('stage2FullRoom').value;
 state.stage2FullRoom=roomId;
 const detail=state.stage2SurfaceSystem.setRoom(roomId,{
  palette:$('stage2FullPalette').value,
  floor:$('stage2FullFloor').value,
  wall:$('stage2FullWall').value,
  ceiling:$('stage2FullCeiling').value,
  skirting:$('stage2FullSkirting').checked
 });
 state.stage2SurfaceSystem.updateVisibility(state.floor,state.mode==='walk',
  state.sectionEnabled&&state.mode==='orbit');
 updateFullStage2Controls(roomId);
 return detail;
}


function renderStage3Status(){
 const info=state.stage3Kitchen?.status();
 if(!info)return {pending:true};
 const target=$('stage3Status');
 if(target)target.textContent=!info.sourceWorktopVerified?
  'No eligible source kitchen worktop found. No speculative cabinets will be rendered.':
  !info.enabled?
   'Source kitchen preserved · '+info.baseCabinetPanels+' eligible source-backed cabinet fronts available · preview off.':
   info.baseCabinetPanels+' cabinet fronts · '+info.appliancePieces+
   ' appliance components · '+info.storageFixtures+' pull-out details · '+
   info.ledStrips+' task LED strips · SOURCE WORKTOP PRESERVED. Pantry and measured clearances pending.';
 const button=$('stage3OpenStorage');
 if(button){
  button.setAttribute('aria-pressed',String(info.storageOpen));
  button.textContent=info.storageOpen?'Close sample drawers':'Open sample drawers';
 }
 return info;
}
function enableStage3Kitchen(enabled=true){
 const out=state.stage3Kitchen?.enable(enabled);
 state.stage3Kitchen?.updateVisibility(state.floor,state.mode==='walk',
  state.showFurniture,state.lightLayers.task,state.houseLightsOn);
 renderStage3Status();
 return out;
}

function updatePhase15Visibility(){
 state.phase15?.update({floor:state.floor,walking:state.mode==='walk',furnitureVisible:state.showFurniture,sectionEnabled:state.sectionEnabled,night:state.night,enabled:state.houseLightsOn,lightLayers:state.lightLayers,footY:state.footY});
}
function toggleStudioAnneLayer(layer,enabled){
 state.lightLayers[layer]=enabled;
 state.lightingSystem?.update({layers:state.lightLayers});
 state.stage3Kitchen?.updateVisibility(state.floor,state.mode==='walk',state.showFurniture,state.lightLayers.task,state.houseLightsOn);
 state.stage4LivingDining?.update({lightLayers:state.lightLayers});
 updatePhase15Visibility();
 state.stage5BedroomsStudy?.update({lightLayers:state.lightLayers});
 state.stage6WetAreas?.update({lightLayers:state.lightLayers});
 state.stage7StairsBalconiesLighting?.update({lightLayers:state.lightLayers});
 state.stage8ExteriorLandscape?.update({lightLayers:state.lightLayers});
 const status=$('designStudioStatus');
 if(status)status.textContent='Studio Anne lighting: '+Object.entries(state.lightLayers)
  .map(([key,on])=>key+' '+(on?'on':'off')).join(' · ')+' · preview only';
}
function toggleLighting(){
 state.night=!state.night;
 hemi.intensity=state.night?.22:1.55;
 sun.intensity=state.night?.08:2.25;
 fill.intensity=state.night?.15:.55;
 scene.background.set(state.night?'#18323c':'#bcd8dd');
 scene.fog.color.set(state.night?'#18323c':'#bcd8dd');
 renderer.toneMappingExposure=state.night?1.08:1.02;
 state.lightingSystem?.update({night:state.night});
 state.stage4LivingDining?.update({night:state.night});
 updatePhase15Visibility();
 state.stage5BedroomsStudy?.update({night:state.night});
 state.stage6WetAreas?.update({night:state.night});
 state.stage7StairsBalconiesLighting?.update({night:state.night});
 state.stage8ExteriorLandscape?.update({night:state.night});
 $('lightBtn').querySelector('.long').textContent=state.night?'Night':'Daylight';
 $('lightBtn').setAttribute('aria-pressed',String(state.night));
 toast(state.night?'Night environment · house lights '+(state.houseLightsOn?'on':'off'):'Daylight restored');
}
function toggleHouseLights(){
 state.houseLightsOn=!state.houseLightsOn;
 state.lightingSystem?.update({enabled:state.houseLightsOn});
 state.stage4LivingDining?.update({enabled:state.houseLightsOn});
 updatePhase15Visibility();
 state.stage5BedroomsStudy?.update({enabled:state.houseLightsOn});
 state.stage6WetAreas?.update({enabled:state.houseLightsOn});
 state.stage7StairsBalconiesLighting?.update({enabled:state.houseLightsOn});
 state.stage8ExteriorLandscape?.update({enabled:state.houseLightsOn});
 state.stage3Kitchen?.updateVisibility(state.floor,state.mode==='walk',state.showFurniture,state.lightLayers.task,state.houseLightsOn);
 $('houseLightsBtn').setAttribute('aria-pressed',String(state.houseLightsOn));
 $('houseLightsBtn').querySelector('.long').textContent=state.houseLightsOn?'Lights on':'Lights off';
 $('houseLightsBtn').querySelector('.symbol').textContent=state.houseLightsOn?'✹':'○';
 toast(state.houseLightsOn?'House lighting switched on':'House lighting switched off');
}
const clientDrawings=[
 {label:'Ground-floor plan',file:'Home-Ground-plan.jpg',floor:'ground'},
 {label:'First-floor plan',file:'Home-First-plan.jpg',floor:'first'},
 {label:'Roof plan',file:'Home-Roof-plan.jpg',floor:'second'},
 {label:'Site layout',file:'Home-Site-plan.jpg',floor:null},
 {label:'Building elevations',file:'Home-Elevations.jpg',floor:null}
];
function updateArchitecturalDrawing(){
 const d=clientDrawings[state.drawingIndex];
 $('drawingTitle').textContent=d.label;
 $('drawingImage').src=assetURL('/architectural-drawings/'+d.file);
 $('drawingCount').textContent=(state.drawingIndex+1)+' / '+clientDrawings.length;
 if(d.floor)applyFloorSelection(d.floor);
}
function showArchitecturalDrawing(open=!state.drawingsOpen){
 state.drawingsOpen=open;
 $('drawingPanel').classList.toggle('hidden',!open);
 if(open){showReference(false);toggleMap(false);updateArchitecturalDrawing();}
}
function changeArchitecturalDrawing(direction){
 state.drawingIndex=(state.drawingIndex+direction+clientDrawings.length)%clientDrawings.length;
 updateArchitecturalDrawing();
}
function showReference(open=!state.referenceOpen){
 state.referenceOpen=open;
 $('renderPanel').classList.toggle('hidden',!open);
 if(open)updateReference();
}
function updateReference(){
 const [id,name]=refs[state.referenceIndex];
 $('referenceTitle').textContent=name;
 $('referenceImage').src=assetURL('/house-references/'+id+'.png');
 $('referenceCount').textContent=state.referenceIndex+1+' / '+refs.length;
}
function changeReference(delta){
 state.referenceIndex=(state.referenceIndex+delta+refs.length)%refs.length;
 updateReference();
}
function toggleMap(open=!state.mapOpen){
 state.mapOpen=open;
 $('mapPanel').classList.toggle('hidden',!open);
 if(open)mapDraw();
}
$('floorButtons').addEventListener('click',ev=>{
 const b=ev.target.closest('button[data-floor]');
 if(b)applyFloorSelection(b.dataset.floor);
});
$('detailsToggle').addEventListener('change',e=>{state.showDetails=e.target.checked;refreshVisibility();toast(state.showDetails?'All built-in details visible':'Built-in details hidden to improve speed');});
$('furnitureToggle').addEventListener('change',e=>{state.showFurniture=e.target.checked;refreshVisibility();toast(state.showFurniture?'Furniture visible':'Furniture hidden');});
$('surroundingsToggle').addEventListener('change',e=>{
 clearStairHighlight();
 state.showSurroundings=e.target.checked;
 refreshVisibility();
 if(state.mode==='orbit')frameBuilding();
 toast(state.showSurroundings?'Approved site-plan context shown; floating IFC fragments hidden':'Main residence isolated; compound preserved');
});
$('sectionToggle').addEventListener('change',e=>{
 state.sectionEnabled=e.target.checked;
 if(state.sectionEnabled&&state.floor==='all'){
  state.floor='ground';
  for(const b of document.querySelectorAll('#floorButtons button'))b.classList.toggle('active',b.dataset.floor==='ground');
 }
 refreshVisibility();
 if(state.mode==='orbit')frameBuilding(state.floor);
 toast(state.sectionEnabled?'Architectural section enabled: roof and upper floors cut away':'Complete structure restored');
});
$('lightBtn').addEventListener('click',toggleLighting);
 for(const input of document.querySelectorAll('[data-phase15-zone][data-phase15-layer]')){
  input.addEventListener('input',()=>{state.phase15?.setDimmer(input.dataset.phase15Zone,input.dataset.phase15Layer,Number(input.value)/100);input.nextElementSibling.textContent=input.value+'%';});
 }
$('houseLightsBtn').addEventListener('click',toggleHouseLights);
$('stage1AuditBtn').addEventListener('click',()=>{
 const panel=$('stage1AuditPanel'),open=panel.classList.toggle('hidden')===false;
 $('stage1AuditBtn').setAttribute('aria-expanded',String(open));
 if(!open)clearStage1Outline();
});
$('designStudioBtn').addEventListener('click',()=>{
 const panel=$('designStudioPanel'),open=!panel.classList.toggle('hidden');
 $('designStudioBtn').setAttribute('aria-expanded',String(open));
 $('stage2MobileBtn').setAttribute('aria-expanded',String(open));
 document.querySelector('.sidebar').classList.toggle('stage2Expanded',
  open&&window.innerWidth<=680);
});
const phase18Sidebar=installImmersiveSidebar({app:$('app'),sidebar:$('exploreSidebar'),mobileButton:$('mobileExploreBtn')});
$('stage2MobileBtn').addEventListener('click',()=>{phase18Sidebar.revealForStudio();$('designStudioBtn').click();});
// Mobile production navigation shows every useful room/ground control without
// requiring a finishes studio or exposing engineering diagnostics.
function closeMobileExplore(){
 $('exploreSidebar').classList.remove('mobileExpanded');
 $('mobileExploreBtn').setAttribute('aria-expanded','false');
}
$('mobileExploreBtn').addEventListener('click',()=>{
 const expanded=$('exploreSidebar').classList.toggle('mobileExpanded');
 $('mobileExploreBtn').setAttribute('aria-expanded',String(expanded));
});
$('exploreSidebar').addEventListener('click',event=>{
 if(event.target.closest('button[data-floor], #stairFocusBtn, #gateBtn, #measureBtn, #bedroomsBtn, #doorNavigatorBtn, #diningBtn'))
  closeMobileExplore();
});
$('stage3Preview').addEventListener('click',()=>{
 const status=enableStage3Kitchen(true);
 toast(status?.enabled?'Stage 3: source-worktop kitchen comparison enabled':
  'Kitchen source/floor evidence missing; no cabinet geometry invented');
});
$('stage3Focus').addEventListener('click',()=>inspectStage1Room('G-KITCHEN'));
$('stage3Restore').addEventListener('click',()=>{
 state.stage3Kitchen?.openStorage(false);
 enableStage3Kitchen(false);
 toast('Stage 3 kitchen visualization cleared; source worktops preserved');
});
$('stage3OpenStorage').addEventListener('click',()=>{
 if(!state.stage3Kitchen?.status().enabled)enableStage3Kitchen(true);
 state.stage3Kitchen?.openStorage(!state.stage3Kitchen.status().storageOpen);
 renderStage3Status();
});
for(const [id,key] of Object.entries({
 stage3Cabinetry:'cabinetry',stage3Appliances:'appliances',
 stage3Storage:'storage',stage3TaskLighting:'lighting'
})){
 $(id).addEventListener('change',e=>{
  state.stage3Kitchen?.setOptions({[key]:e.target.checked});
  state.stage3Kitchen?.updateVisibility(state.floor,state.mode==='walk',
   state.showFurniture,state.lightLayers.task,state.houseLightsOn);
  renderStage3Status();
 });
}
$('designScheme').addEventListener('change',e=>{
 const result=updateStudioAnnePreview(e.target.value);
 toast('Studio Anne · '+result.label+' · comparison only');
});
$('stage2FullRoom').addEventListener('change',e=>{
 state.stage2FullRoom=e.target.value;
 updateFullStage2Controls(e.target.value);
});
$('stage2ApplyRoom').addEventListener('click',()=>{
 const result=applyFullStage2Room();
 toast('Stage 2 · '+result.enhancedRooms+' rooms in proposed finish review · original IFC recoverable');
});
$('stage2ApplyProposal').addEventListener('click',()=>{
 const result=state.stage2SurfaceSystem.applyProposal();
 state.stage2SurfaceSystem.updateVisibility(state.floor,state.mode==='walk',
  state.sectionEnabled&&state.mode==='orbit');
 updateFullStage2Controls();
 toast('Studio Anne draft · '+result.enhancedRooms+' rooms · proposal only');
});
$('stage2ClearRoom').addEventListener('click',()=>{
 state.stage2SurfaceSystem.setRoom(state.stage2FullRoom,{
  floor:'source',wall:'source',ceiling:'source',palette:'source',skirting:false
 });
 state.stage2SurfaceSystem.updateVisibility(state.floor,state.mode==='walk',
  state.sectionEnabled&&state.mode==='orbit');
 updateFullStage2Controls();
 toast('Stage 2 · chosen room restored to IFC presentation');
});
$('stage2RestoreAll').addEventListener('click',()=>{
 state.stage2SurfaceSystem.restoreAll();
 state.stage2Finishes?.choose('G-DINING','source');
 $('stage2Room').value='G-DINING';$('stage2Floor').value='source';
 state.stage2Room='G-DINING';state.stage2Floor='source';
 $('designScheme').value='source';$('designFloor').value='source';
 state.designScheme='source';state.floorPreview='source';updateStudioAnnePreview();
 state.stage2SurfaceSystem.updateVisibility(state.floor,state.mode==='walk',
  state.sectionEnabled&&state.mode==='orbit');
 updateFullStage2Controls();
 toast('All room and whole-house material samples removed · IFC preview restored');
});
$('stage2Room').addEventListener('change',e=>{
 state.stage2Room=e.target.value;updateStage2RoomFinish();
});
$('stage2Floor').addEventListener('change',e=>{
 state.stage2Floor=e.target.value;
 const detail=updateStage2RoomFinish();
 toast(detail.placedTiles?
  'Stage 2: '+detail.placedTiles+' sample tiles, no IFC change':
  'Stage 2: original source floor restored or no source floor found');
});
$('designFloor').addEventListener('change',e=>{
 state.floorPreview=e.target.value;
 updateStudioAnnePreview();
 toast('Studio Anne · '+state.floorPreviewSummary.label+' · visual flooring sample');
});
for(const [id,layer] of [
 ['designAmbientToggle','ambient'],
 ['designTaskToggle','task'],
 ['designAccentToggle','accent']
])$(id).addEventListener('change',e=>toggleStudioAnneLayer(layer,e.target.checked));
$('balconyToggle').addEventListener('change',e=>{
 state.showBalconies=e.target.checked;refreshVisibility();
 toast(state.showBalconies?'Plan-supported glazed balconies restored':'Comparing unmodified IFC balcony edges');
});
$('circulationBtn').addEventListener('click',()=>{
 const button=$('circulationBtn'),status=$('circulationStatus');
 button.disabled=true;
 status.textContent='Checking real walkable floors and doorways from both stair landings...';
 setTimeout(()=>{
  try{
   const report=checkPlanCirculation();
   state.lastRouteReport=report;
   if(report.error){status.textContent=report.error;return;}
   const missing=report.routes.filter(r=>!r.ok).map(r=>r.label);
   status.textContent='Continuous paths: '+report.passed+'/'+report.total+
     (missing.length?' · Review: '+missing.join('; '):' · All source-backed routes connected');
  }catch(e){
   status.textContent='Route check error: '+e.message;
   console.error('[Plan route verification]',e);
  }finally{button.disabled=false;}
 },20);
});
$('referenceBtn').addEventListener('click',()=>{showArchitecturalDrawing(false);showReference();});
$('drawingsBtn').addEventListener('click',()=>showArchitecturalDrawing());
$('closeDrawings').addEventListener('click',()=>showArchitecturalDrawing(false));
$('previousDrawing').addEventListener('click',()=>changeArchitecturalDrawing(-1));
$('nextDrawing').addEventListener('click',()=>changeArchitecturalDrawing(1));
$('closeRef').addEventListener('click',()=>showReference(false));
$('prevRef').addEventListener('click',()=>changeReference(-1));
$('nextRef').addEventListener('click',()=>changeReference(1));
$('mapBtn').addEventListener('click',()=>toggleMap());
$('closeMap').addEventListener('click',()=>toggleMap(false));
$('recenterBtn').addEventListener('click',()=>{
 clearStairHighlight();
 state.showSurroundings=true;
 $('surroundingsToggle').checked=true;
 state.sectionEnabled=false;
 $('sectionToggle').checked=false;
 state.floor='all';
 for(const b of document.querySelectorAll('#floorButtons button'))b.classList.toggle('active',b.dataset.floor==='all');
 refreshVisibility();frameBuilding('all');
});
$('coreFocusBtn').addEventListener('click',()=>{clearStairHighlight();focusMainBuilding();});
$('stairFocusBtn').addEventListener('click',focusSourceStairs);
$('stairSafetyToggle').addEventListener('change',e=>{
 state.showStairSafety=e.target.checked;
 refreshVisibility();
 toast(state.showStairSafety?'Stair guardrails and wall handrails shown · architectural concept':'Original IFC staircase without the proposed safety treatment');
});
$('measureBtn').addEventListener('click',beginMeasure);
renderer.domElement.addEventListener('click',measureSourceClick);
$('gateBtn').addEventListener('click',focusGatePreview);
$('styledBedsToggle').addEventListener('change',ev=>{state.enhancedFurniture=ev.target.checked;refreshVisibility();toast(state.enhancedFurniture?'3D bedroom furniture improvements shown':'Original IFC furniture restored');});
$('diningBtn').addEventListener('click',()=>{
 if(!state.dining){toast('Dining room geometry still loading');return;}
 if(state.mode==='walk')exitWalk();
 applyFloorSelection('ground');
 const target=state.dining.root.position.clone();
 let spawn=null;
 for(const delta of [[0,2.65],[-2.5,0],[2.5,0],[0,-2.65],[-2,2],[2,2]]){
  spawn=findSpawn(0,target.x+delta[0],target.z+delta[1]);
  if(spawn)break;
 }
 if(!spawn){toast('Safe dining entry not yet verified. Viewing the area overhead.');orbit.target.copy(target);camera.position.copy(target.clone().add(new THREE.Vector3(3,4,3)));orbit.update();return;}
 enterWalk(spawn,target);
 toast('Dining preview: six modelled 3D chairs and a timber dining table.');
});
$('bedroomsBtn').addEventListener('click',()=>{$('bedroomPanel').classList.toggle('hidden');$('doorPanel').classList.add('hidden');state.roomListVisible=!$('bedroomPanel').classList.contains('hidden');});
$('doorNavigatorBtn').addEventListener('click',()=>{$('doorPanel').classList.toggle('hidden');$('bedroomPanel').classList.add('hidden');});
$('doorRevealToggle').addEventListener('change',e=>{
 state.repairDoorApertures=e.target.checked;
 state.planCirculation?.kitchenCounterRepair?.setEnabled(e.target.checked);
 if(e.target.checked){
  state.doorApertureAudit=revealObstructedDoors(mat.wall,state.doorSystem,state.meshes,isResidenceRecord,state.windows,state.facadeAudit,state.planCirculation);
  updateStudioAnnePreview();
 }else if(state.doorApertureAudit){
  state.doorApertureAudit.restore();
 }
 const count=state.doorApertureAudit?.obstructedCount||0;
 toast(e.target.checked?'Revealing '+count+' occluded IFC door locations':'Original wall appearance restored');
});
$('closeDoorPanel').addEventListener('click',()=>{$('doorPanel').classList.add('hidden');});
$('closeBedroomPanel').addEventListener('click',()=>{$('bedroomPanel').classList.add('hidden');state.roomListVisible=false;});
$('walkBtn').addEventListener('click',()=>state.mode==='walk'?exitWalk():enterWalk());
$('walkOutsideBtn').addEventListener('click',enterOutdoorWalk);
$('doorActionBtn').addEventListener('click',toggleNearestDoor);
renderer.domElement.addEventListener('click',()=>{
 if(state.mode!=='walk'||!fps.isLocked||!state.doorSystem)return;
 const kitchen=state.planCirculation?.kitchenDoor;
 if(kitchen?.near(camera.position,state.footY,1.75)){
  const direction=new THREE.Vector3();camera.getWorldDirection(direction);
  const ray=new THREE.Raycaster(camera.position,direction,0,2.65);
  if(ray.intersectObject(kitchen.root,true).length){toggleNearestDoor();return;}
 }
 const target=state.doorSystem.raycastDoorFromCamera(camera,2.4);
 if(target&&Math.abs(state.footY-target.groundY)<1.24)toggleNearestDoor();
});
$('fullscreenBtn').addEventListener('click',()=>{
 if(document.fullscreenElement)document.exitFullscreen?.();
 else document.documentElement.requestFullscreen?.().catch(()=>toast('Fullscreen is unavailable.'));
});
$('enterBtn').addEventListener('click',()=>{
 $('intro').classList.add('hidden');
 enterWalk();
});
$('orbitBtn').addEventListener('click',()=>{
 $('intro').classList.add('hidden');
 focusMainBuilding();
});
renderer.domElement.addEventListener('dblclick',ev=>{
 if(state.mode!=='orbit')return;
 const bounds=renderer.domElement.getBoundingClientRect();
 const p=new THREE.Vector2((ev.clientX-bounds.left)/bounds.width*2-1,-((ev.clientY-bounds.top)/bounds.height*2-1));
 raycaster.setFromCamera(p,camera);
 const visibleFloors=state.floors.filter(isRecordVisible).map(x=>x.mesh);
 const hits=raycaster.intersectObjects(visibleFloors,false);
 const hit=hits.find(h=>h.face&&Math.abs(h.face.normal.y)>.3)??hits[0];
 if(!hit){toast('Double-click a floor surface to enter there.');return;}
 enterWalk(new THREE.Vector3(hit.point.x,hit.point.y,hit.point.z));
});
document.addEventListener('keydown',ev=>{
 if(ev.code==='Escape'&&phase18Sidebar.isImmersive()){phase18Sidebar.exitImmersive();return;}
 if(ev.target?.closest?.('input,select,textarea,[contenteditable="true"]'))return;
 if(ev.code==='KeyM'&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){if(!ev.repeat){ev.preventDefault();if(ev.shiftKey)toggleMap();else phase18Sidebar.toggle();}return;}
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(ev.code))ev.preventDefault();
 keys[ev.code]=true;
 if(ev.repeat)return;
 if(ev.code==='KeyE'&&state.mode==='walk')toggleNearestDoor();
 else if(ev.code==='KeyV')beginMeasure();
 else if(ev.code==='KeyR')showReference();
 else if(ev.code==='KeyL')toggleLighting();
 else if(ev.code==='KeyF'){if(state.mode==='walk')exitWalk();else enterWalk();}
 else if(ev.code==='KeyH')frameBuilding();
 else if(ev.code==='Digit0')applyFloorSelection('all');
 else if(ev.code==='Digit1')applyFloorSelection('ground');
 else if(ev.code==='Digit2')applyFloorSelection('first');
 else if(ev.code==='Digit3')applyFloorSelection('second');
});
document.addEventListener('keyup',ev=>keys[ev.code]=false);
window.addEventListener('blur',()=>Object.keys(keys).forEach(k=>keys[k]=false));

// ---------- Touch controls and render loop ----------
const touchJoystick=$('touchJoystick'),touchThumb=$('touchThumb');
let joyPointer=null,lookPointer=null,lastLookX=0,lastLookY=0;
touchJoystick.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse')return;
 joyPointer=e.pointerId;touchJoystick.setPointerCapture(e.pointerId);
 e.preventDefault();
});
touchJoystick.addEventListener('pointermove',e=>{
 if(joyPointer!==e.pointerId)return;
 const b=touchJoystick.getBoundingClientRect();
 const centerX=b.left+b.width/2,centerY=b.top+50;
 const dx=e.clientX-centerX,dy=e.clientY-centerY;
 const distance=Math.max(1,Math.hypot(dx,dy)),len=Math.min(distance,35);
 state.joyX=dx/distance*len/35;
 state.joyY=dy/distance*len/35;
 touchThumb.style.transform='translate('+Math.round(state.joyX*35)+'px,'+Math.round(state.joyY*35)+'px)';
});
function releaseJoystick(){
 joyPointer=null;state.joyX=state.joyY=0;touchThumb.style.transform='translate(0,0)';
}
touchJoystick.addEventListener('pointerup',releaseJoystick);
touchJoystick.addEventListener('pointercancel',releaseJoystick);
renderer.domElement.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||state.mode!=='walk'||lookPointer!==null)return;
 lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;
 renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove',e=>{
 if(e.pointerId!==lookPointer)return;
 const dx=e.clientX-lastLookX,dy=e.clientY-lastLookY;
 lastLookX=e.clientX;lastLookY=e.clientY;
 const rotation=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');
 rotation.y-=dx*.004;
 rotation.x=THREE.MathUtils.clamp(rotation.x-dy*.004,-1.44,1.44);
 camera.quaternion.setFromEuler(rotation);
});
renderer.domElement.addEventListener('pointerup',e=>{if(e.pointerId===lookPointer)lookPointer=null;});
renderer.domElement.addEventListener('pointercancel',e=>{if(e.pointerId===lookPointer)lookPointer=null;});
let viewportWidth=innerWidth,viewportHeight=innerHeight,viewportDpr=renderer.getPixelRatio();
function syncViewport(){
 const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight);
 const dpr=qaPage&&phase12ReferenceCapture?limitDevicePixelRatio(productionPixelRatio(devicePixelRatio||1,width),width,height,phase18Gpu):phase18PixelRatio(devicePixelRatio||1,width,height);
 if(width===viewportWidth&&height===viewportHeight&&dpr===viewportDpr)return;
 camera.aspect=width/height;camera.updateProjectionMatrix();
 if(dpr!==viewportDpr)renderer.setPixelRatio(dpr);
 renderer.setSize(width,height);
 viewportWidth=width;viewportHeight=height;viewportDpr=dpr;
}
function animate(scheduled){
 const scheduledFrame=scheduled&&typeof scheduled==='object'?scheduled:null;
 const dt=scheduledFrame?scheduledFrame.dt:Math.min(clock.getDelta(),.06);
 // Avoid GPU drawing for hidden tabs; the clock still consumes elapsed time.
 if(document.hidden||phase18ContextLost){phase12Graphics.suspend();if(phase18Diag?.active)phase18Diag.suspend();return;}
 if(!state.initialReady){phase12Graphics.suspend();return;} // No unnecessary GPU uploads under the loading overlay.
 if(!(qaPage&&phase12ReferenceCapture)){
  if(!phase18Modes||phase18Modes.status().automatic){
   if(!scheduledFrame||scheduledFrame.measure)phase12Graphics.tick(performance.now());else phase12Graphics.suspend();
  }else{
   phase12Graphics.suspend();const t=performance.now();if(lastModeSample!==null)phase18Modes.sample(t-lastModeSample);lastModeSample=t;
  }
  if(phase18Modes){const level=phase18Modes.status().level;if(level!==lastModeLevel){lastModeLevel=level;phase18ModesUI?.update();}}
 }
 syncViewport(); // Reconcile even if the browser coalesces/delays resize events.
 const doorsMoving=state.doorSystem?.doors.some(d=>!d.removedFromPlan&&d.current!==d.target)??false;
 if(state.doorSystem&&(!scheduledFrame||doorsMoving))state.doorSystem.update(dt);
 state.planCirculation?.kitchenDoor?.update(dt);
 if(!scheduledFrame||state.stage3Kitchen?.isAnimating?.())state.stage3Kitchen?.update(dt);
 const before=scheduledFrame?camera.matrixWorld.clone():null;
 if(state.mode==='walk')advanceWalk(dt);
 else if(orbit.enabled)orbit.update();
 if(scheduledFrame)camera.updateMatrixWorld();
 const cameraChanged=before?before.elements.some((v,i)=>Math.abs(v-camera.matrixWorld.elements[i])>1e-6):false;
 state.decor?.focus(camera.position);
 if(state.mapOpen){lastMapUpdate+=dt;if(lastMapUpdate>.12){mapDraw();lastMapUpdate=0;}}
 if(state.mode==='walk'){
  lastHudUpdate+=dt;
  if(lastHudUpdate>.35){
   $('locationText').textContent='FIRST-PERSON · ACTUAL GEOMETRY';
   updateDoorHint();
   lastHudUpdate=0;
  }
 }
 // Local acceptance captures explicitly render each requested frame. Avoid
 // saturating the software GPU with continuous duplicate reference frames.
 // This never affects public rendering or the preceding live adaptation tests.
 if(qaPage&&phase12ReferenceCapture)return false;
 const diagStart=phase18Diag?.active?performance.now():null;
 const cinematic=phase18Modes?.status().effective==='cinematic';
 const draw=()=>{if(phase10Renderer)phase10Renderer.render(renderer,camera,{allowLod:!cinematic});else renderer.render(scene,camera);};
 if(!cinematic&&phase18Visibility&&state.mode==='walk'&&state.walkZone==='house'&&!state.sectionEnabled){
  const floor=state.footY>=2.5?'first':'ground';
  phase18Visibility.run({scene,camera,renderer,render:draw,roomContext:roomVisibilityContext({x:camera.position.x+state.origin.x,z:camera.position.z+state.origin.z,floor})});
 }else draw();
 if(diagStart!==null){const end=performance.now();phase18Diag.sample('render',end-diagStart);phase18Diag.frame(end);}
 if(scheduledFrame){
  const walking=state.mode==='walk'&&(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k=>keys[k])||Math.hypot(state.joyX,state.joyY)>.05);
  return Boolean(walking||cameraChanged||state.doorSystem?.doors.some(d=>!d.removedFromPlan&&d.current!==d.target)||state.stage3Kitchen?.isAnimating?.());
 }
}
// Browser-only acceptance diagnostics. Available only on a locally hosted ?qa preview.
// This is intentionally not installed on public review URLs or normal client sessions.
function qaDoorWalk(door,side=1,opened=true,lateral=0){
 const prev={current:door.current,target:door.target};
 const floorY=door.level==='first'?3.3:0;
 try{
  door.current=opened?1:0;door.target=door.current;
  state.doorSystem.update(.016);
  door.visual.updateWorldMatrix(true,false);
  const distanceFromOpening=.56;
  const start=door.visual.localToWorld(new THREE.Vector3(lateral,0,-side*distanceFromOpening));
  const finish=door.visual.localToWorld(new THREE.Vector3(lateral,0,side*distanceFromOpening));
  let footY=floorY;
  const startFloor=sampleGround(start.x,start.z,floorY,.75,1.15);
  if(!startFloor)return {ok:false,reason:'start has no source floor',side,opened};
  footY=startFloor.y;
  let oldX=start.x,oldZ=start.z;
  for(let i=1;i<=24;i++){
   const t=i/24;
   const nextX=THREE.MathUtils.lerp(start.x,finish.x,t);
   const nextZ=THREE.MathUtils.lerp(start.z,finish.z,t);
   if(detectObstacle(oldX,oldZ,nextX,nextZ,footY)){
    return {ok:false,reason:'source or leaf collision',blocker:state.lastCollisionBlocker,side,opened,progress:+t.toFixed(3),position:[+nextX.toFixed(3),+nextZ.toFixed(3)]};
   }
   const ground=sampleGround(nextX,nextZ,footY,.32,.70);
   if(!ground)return {ok:false,reason:'floor missing in crossing',side,opened,progress:+t.toFixed(3),
     x:nextX,z:nextZ,footY,
     nearbyFloorSlabs:nearby(state.floors,nextX,footY,nextZ,.32).slice(0,7)
       .map(r=>({name:r.mesh.userData.ifc?.name,category:r.category,
         y:[+r.box.min.y.toFixed(3),+r.box.max.y.toFixed(3)],
         x:[+r.box.min.x.toFixed(2),+r.box.max.x.toFixed(2)],
         z:[+r.box.min.z.toFixed(2),+r.box.max.z.toFixed(2)]}))};
   if(ground.y-footY>.30 || footY-ground.y>.7){
    return {ok:false,reason:'floor height discontinuity',side,opened,progress:+t.toFixed(3),height:ground.y};
   }
   footY=ground.y;oldX=nextX;oldZ=nextZ;
  }
  return {ok:true,side,opened,arrivalFootY:+footY.toFixed(3)};
 }finally{
  door.current=prev.current;door.target=prev.target;state.doorSystem.update(.016);
 }
}
const isLocalQA=qaPage;
if(isLocalQA){
 window.__AutoMindsQA={
  auditNov21ClientAreas:()=>{
   scene.updateMatrixWorld(true);
   const offset=state.origin;
   const toWorldBox=r=>({
    x:[+(r.box.min.x+offset.x).toFixed(3),+(r.box.max.x+offset.x).toFixed(3)],
    y:[+r.box.min.y.toFixed(3),+r.box.max.y.toFixed(3)],
    z:[+(r.box.min.z+offset.z).toFixed(3),+(r.box.max.z+offset.z).toFixed(3)]});
   const ds=state.doorSystem?.doors.map(d=>({
    id:d.id,level:d.level,style:d.style,removed:!!d.removedFromPlan,
    x:+(d.position.x+offset.x).toFixed(3),z:+(d.position.z+offset.z).toFixed(3),
    width:+d.width.toFixed(3),
    sources:d.source.map(q=>({guid:q.mesh.userData.ifc?.guid,name:q.mesh.userData.ifc?.name}))
   }))??[];
   const entry=ds.find(d=>d.id===27);
   const pick=r=>{
    if(r.layer?.level!=='ground'||r.box.min.y>3.4||r.box.max.y<0.3)return false;
    const p=toWorldBox(r),name=r.mesh.userData.ifc?.name??'';
    const nearEntry=entry&&p.x[0]<entry.x+3.4&&p.x[1]>entry.x-3.4&&
     p.z[0]<entry.z+3.4&&p.z[1]>entry.z-3.4;
    const nearStair=p.x[0]<114.8&&p.x[1]>110.2&&
     p.z[0]<-5.2&&p.z[1]>-10.2;
    const nearKitchen=p.x[0]<114.1&&p.x[1]>110.3&&
     p.z[0]<1.55&&p.z[1]>-5.9;
    const structural=['walls','columns','railings','doors'].includes(r.category);
    const skinny=Math.min(p.x[1]-p.x[0],p.z[1]-p.z[0])<.38;
    const proxyPanel=(r.category==='proxies'||r.category==='slabs')&&
       skinny&&(p.y[1]-p.y[0]>.44);
    return (structural||proxyPanel)&&(nearEntry||nearStair||nearKitchen);
   };
   const records=state.meshes.filter(pick).map(r=>{
    const b=toWorldBox(r);
    return {name:r.mesh.userData.ifc?.name,guid:r.mesh.userData.ifc?.guid,
     category:r.category,visible:r.mesh.visible,
     dims:[b.x[1]-b.x[0],b.y[1]-b.y[0],b.z[1]-b.z[0]].map(v=>+v.toFixed(2)),
     box:b};
   });
   const generated=[];
   state.stairSafety?.root?.traverse(o=>{
    if(!o.isMesh)return;
    const b=new THREE.Box3().setFromObject(o);
    const dims=b.getSize(new THREE.Vector3());
    generated.push({name:o.name,visible:o.visible,center:{
     x:+(b.min.x+b.max.x+2*offset.x).toFixed(2)/2,
     z:+(b.min.z+b.max.z+2*offset.z).toFixed(2)/2,
     y:+((b.min.y+b.max.y)/2).toFixed(2)
    },dimensions:[dims.x,dims.y,dims.z].map(v=>+v.toFixed(2))});
   });
   return {doors:ds,entry,source:records,stairGenerated:generated.filter(x=>
    /POST|HANDRAIL|GUARD|BALUSTER|TRANSITION/i.test(x.name)).slice(0,120)};
  },
  auditOpenConceptGeometry:()=>{
   const zones=[
    {name:'stair_sitting',x:[107.5,114.3],z:[-9.52,-5.48],y:[-.1,3.35]},
    {name:'kitchen_dining',x:[111.5,112.55],z:[-5.57,.68],y:[-.1,3.35]},
    {name:'dining_sitting',x:[112.30,117.76],z:[-4.56,-4.20],y:[-.1,3.35]},
    {name:'kitchen_external',x:[107.45,112.55],z:[.30,.87],y:[-.1,3.35]}
   ];
   const entries=[];
   const records=new Map(state.meshes.map(r=>[r.mesh,r]));
   scene.updateMatrixWorld(true);
   scene.traverse(o=>{
    if(!o.isMesh)return;
    for(let p=o;p;p=p.parent){if(!p.visible)return;}
    const b=new THREE.Box3().setFromObject(o);
    const min=[b.min.x+state.origin.x,b.min.y,b.min.z+state.origin.z];
    const max=[b.max.x+state.origin.x,b.max.y,b.max.z+state.origin.z];
    const matches=zones.filter(z=>max[0]>z.x[0]&&min[0]<z.x[1]&&max[2]>z.z[0]&&min[2]<z.z[1]&&max[1]>z.y[0]&&min[1]<z.y[1]);
    if(!matches.length)return;
    const rec=records.get(o);
    entries.push({zone:matches.map(x=>x.name),name:o.name,sourceName:o.userData?.ifc?.name??null,
     category:rec?.category??'generated',level:rec?.layer?.level??null,
     parent:o.parent?.name??null,grandparent:o.parent?.parent?.name??null,
     transparent:!!o.material?.transparent,opacity:o.material?.opacity??null,
     box:[min,max].map(a=>a.map(v=>+v.toFixed(3)))});
   });
   return {entries,counts:Object.fromEntries(zones.map(z=>[z.name,entries.filter(e=>e.zone.includes(z.name)).length])),
    runtime:{
     windowSummary:state.windows?.summary,
     windows:state.windows?.windows.map(w=>({x:w.position.x+state.origin.x,
       z:w.position.z+state.origin.z,y:w.position.y,width:w.width,height:w.height,
       level:w.level,source:w.source.map(r=>({guid:r.mesh.userData.ifc?.guid,name:r.mesh.userData.ifc?.name}))})),
     dividerSelected:state.planCirculation?.kitchenCounterRepair?.selected.map(r=>({
       guid:r.mesh.userData.ifc?.guid,name:r.mesh.userData.ifc?.name,
       flagged:r.mesh.userData.clientKitchenDiningDividerRemoved,visible:r.mesh.visible,
       inScene:state.meshes.includes(r)})),
     matches:state.meshes.filter(r=>['1u1fK$zsPDMxAPstkxZ1sp',
       '0$U3BhYYLFWRl7EzZZ9tud','2Quhv0cYjC68LUGFv3TDMx'].includes(r.mesh.name))
       .map(r=>({name:r.mesh.name,visible:r.mesh.visible,flagged:r.mesh.userData.clientKitchenDiningDividerRemoved})),
     cutSummary:state.doorApertureAudit?.summary
    }};

  },
  summary:()=>({meshes:state.meshes.length,loaded:state.loadedLayers,expected:state.totalLayers,
    doorCount:state.doorSystem?.doors.length??0,apertures:state.doorApertureAudit?.obstructedCount??0,
    siteContext:state.siteContext?.summary??null,sourceContextAudit:state.sourceContextAudit??null,
    windows:state.windows?.summary??null,
    verifiedFacadeGlazing:state.facadeAudit?.summary??null,
    sittingRoomFurniture:state.movedSofa?.summary??null,
    bedCirculationAdjustments:state.decor?.circulationCorrections??[],
    bedCirculationReviews:state.decor?.circulationReviews??[],
    stairSafety:state.stairSafety?.summary??null,
    balconies:state.balconies?.summary??null,
    planCirculation:state.planCirculation?.summary??null,
    stairLivingWall:state.planCirculation?.openStairWall
      ?{removedParts:state.planCirculation.openStairWall.count,
        sourceGuids:state.planCirculation.openStairWall.sourceGuids,
        sourceIFCUnmodified:true}:null,
    maidAccess:state.maidAccess?.summary??null,
    mainDoorEnclosure:state.mainDoorEnclosure?.summary??null,
    activeDoorCount:state.doorSystem?.doors.filter(d=>!d.removedFromPlan).length??null,
    kitchenDoor:state.planCirculation?.kitchenDoor?.status()??null,
    outdoorWalk:state.siteWalk?.summary??null,
    lighting:state.lightingSystem?.status()??null,
    studioAnne:state.designSchemeSummary??null,
    studioAnneFloor:state.floorPreviewSummary??null,
    stage1Audit:state.stage1RoomAudit?{
     namedSpaces:state.stage1RoomAudit.plan.namedSpaceCount,
     verifiedPolygons:state.stage1RoomAudit.plan.measuredRoomPolygons,
     sourceExclusions:state.stage1RoomAudit.source.unavailableSourceBatchCount,
     signedOff:state.stage1RoomAudit.readiness.stage1SignedOff}:null,
    circulation:state.lastRouteReport?{passed:state.lastRouteReport.passed,total:state.lastRouteReport.total}:null,
    stairSafetyShown:state.stairSafety?.root?.visible??false,
    repairedWindowApertures:state.doorApertureAudit?.windowObstructedCount??0,
    openingRegistry:state.doorApertureAudit?.summary??null,
    blockedCuts:state.doorApertureAudit?.occlusionDetails??[]}),
  bedroomReport:()=>[...state.decor.rooms.values()].map(({r,bed,wardrobes,wardrobeHeights,lamps})=>({
   id:r.id,level:r.level,location:bed.position.clone().add(state.origin).toArray(),angle:r.angle,sides:r.sides,wardrobes,wardrobeHeights,
   lamps:lamps.map(l=>l.key),controls:{...state.decor.rooms.get(r.id).controls},suppressed:[...state.decor.sourceSet].every(rec=>!rec.mesh.visible)
  })),
  bedroomRoutes:targets=>checkPlanCirculation(targets),
  claraRevision:()=>state.claraRooms?.status(),
  masterSuiteRevision:()=>{
   const room=state.decor.rooms.get('F-MASTER'),d=state.masterClosetOpening;
   const point=name=>{const o=room?.zone.getObjectByName(name);return o?o.getWorldPosition(new THREE.Vector3()).add(state.origin).toArray():null;};
   const bed=room?.bed.position.clone().add(state.origin).toArray();
   return {bed,tv:point('master television'),chair:point('master compact ivory chair'),closetId:d?.id,open:!!d?.permanentOpening&&!d.visual.visible,
    sourceRetained:!!d?.source.length&&d.source.every(s=>!s.mesh.visible),
    aperture:state.doorApertureAudit?.visualCuts.some(c=>c.kind==='door'&&c.id===13),
    front:qaDoorWalk(d,1,false),back:qaDoorWalk(d,-1,false)};
  },
  bedroomFrame:()=>{
   syncViewport();phase10Renderer.render(renderer,camera,{allowLod:false});
   return {jpeg:renderer.domElement.toDataURL('image/jpeg',.91),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  },
  bedroomView:(id,eye,target,night,section)=>{
   const room=state.decor.rooms.get(id);if(!room)return false;
   phase12ReferenceCapture=true;phase12Graphics.suspend();
   if(state.mode==='walk')exitWalk();
   state.floor=room.r.level;state.sectionEnabled=section;state.showFurniture=true;
   if(state.night!==night)toggleLighting();refreshVisibility();
   orbit.minDistance=.1;camera.position.set(eye[0]-state.origin.x,eye[1],eye[2]-state.origin.z);
   orbit.target.set(target[0]-state.origin.x,target[1],target[2]-state.origin.z);
   camera.lookAt(orbit.target);orbit.update();state.decor.focus(camera.position);return true;
  },
  phase15Status:()=>state.phase15?.status()??null,
  phase15View:(eye,target,section=false)=>{
   if(!state.initialReady||!qaPage||!state.phase15)return null;
   if(state.mode==='walk')exitWalk();
   state.floor='ground';state.sectionEnabled=Boolean(section);state.showFurniture=true;refreshVisibility();
   camera.position.set(eye[0]-state.origin.x,eye[1],eye[2]-state.origin.z);orbit.target.set(target[0]-state.origin.x,target[1],target[2]-state.origin.z);
   camera.lookAt(orbit.target);orbit.update();state.phase15.forceReflection();return state.phase15.status();
  },
  phase14dKitchenView:(eye,target)=>{
   if(!state.initialReady||!qaPage)return null;
   if(state.mode==='walk')exitWalk();
   state.floor='ground';state.sectionEnabled=false;state.showFurniture=true;
   refreshVisibility();
   camera.position.set(eye[0]-state.origin.x,eye[1],eye[2]-state.origin.z);
   orbit.target.set(target[0]-state.origin.x,target[1],target[2]-state.origin.z);
   camera.lookAt(orbit.target);orbit.update();
   const k=state.stage3Kitchen;
   // Settle the real drawer animation before QA capture, independent of software GPU frame rate.
   for(let i=0;i<30;i++)k?.update(.1);
   return {status:k?.status(),visibleLegacy:[...(k?.sourceSet??[])].filter(r=>r.mesh.visible).length,sourceCount:k?.sourceSet?.size??0};
  },
  captureStage9CanvasFrame:()=>{
   if(!state.initialReady)return null;
   syncViewport();
   // Rendering and serialization in the SAME JS task avoids blank WebGL
   // screenshots on Chrome's SwiftShader software renderer.
   state.phase15?.forceReflection();
   if(phase10Renderer)phase10Renderer.render(renderer,camera,{allowLod:false});
   else renderer.render(scene,camera);
   return renderer.domElement.toDataURL('image/png');
  },
  phase10PerformanceAudit:()=>{
   if(!phase10Renderer)return null;
   const metrics=()=>({drawCalls:renderer.info.render.calls,
    triangles:renderer.info.render.triangles,
    geometries:renderer.info.memory.geometries,
    textures:renderer.info.memory.textures});
   const visibility=state.meshes.map(r=>r.mesh.visible);
   phase10Renderer.render(renderer,camera,{optimized:false});
   const baseline=metrics();
   phase10Renderer.render(renderer,camera,{allowLod:false});
   const optimized=metrics();
   const unchanged=state.meshes.every((r,i)=>r.mesh.visible===visibility[i]);
   const broadPhase=[...phase10Indexes.values()].map(e=>e.index.status());
   return {baseline,optimized,batching:phase10Renderer.status(),broadPhase,
    visibilityRestored:unchanged,
    reductionPercent:baseline.drawCalls>0?
      100*(baseline.drawCalls-optimized.drawCalls)/baseline.drawCalls:0};
  },
  phase11Status:()=>({loading:phase11Loading,residency:phase10Renderer?.status().residency??null,sourceLayers:state.layers.size,expectedLayers:state.totalLayers,automatic:true}),
  phase11GpuRoundTrip:()=>{
   if(!phase10Renderer)return null;
   const sample=()=>({geometries:renderer.info.memory.geometries,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,residency:phase10Renderer.status().residency});
   const visibility=state.meshes.map(r=>r.mesh.visible);
   // Local QA only: accelerate the inactivity clock, but use real WebGL
   // disposal, rendering and re-upload. Never move the visitor's camera.
   const away=camera.clone();
   away.position.set(1000,1000,1000);away.lookAt(1100,1100,1100);
   away.updateMatrixWorld(true);
   phase10Renderer.render(renderer,camera,{allowLod:false});
   const before=sample();
   phase11QAClockOffset+=21000;
   let inactive,returned;
   try{
    phase10Renderer.render(renderer,away,{allowLod:false});
    inactive=sample();
   }finally{
    phase10Renderer.render(renderer,camera,{allowLod:false});
    returned=sample();
   }
   return {before,inactive,returned,visibilityRestored:state.meshes.every((r,i)=>r.mesh.visible===visibility[i]),
    webglResponsive:!renderer.getContext().isContextLost()};
  },
  phase12AdaptiveAudit:()=>{
   if(!state.initialReady)return null;
   const visibility=state.meshes.map(r=>r.mesh.visible);
   const sourceBefore=state.layers.size;
   const active=phase12Graphics.status();
   // Feed controlled frame durations into the actual production controller,
   // then apply its resulting resolution to the actual WebGL canvas.
   // This local-only QA is not a real-device benchmark.
   const metrics=()=>({profile:phase12Graphics.status().profile,level:phase12Graphics.status().level,
    dpr:renderer.getPixelRatio(),width:renderer.domElement.width,height:renderer.domElement.height,
    cssWidth:innerWidth,cssHeight:innerHeight,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
   const renderSample=()=>{syncViewport();if(phase10Renderer)phase10Renderer.render(renderer,camera,{allowLod:false});else renderer.render(scene,camera);return metrics();};
   phase12ReferenceCapture=false;
   phase12Graphics.suspend();
   for(let i=0;i<1200;i++)phase12Graphics.sample(16);
   const high=renderSample();
   for(let i=0;i<320;i++)phase12Graphics.sample(55);
   const low=renderSample();
   for(let i=0;i<1500;i++)phase12Graphics.sample(16);
   const recovered=renderSample();
   const result={active,high,low,recovered,sourceLayers:state.layers.size,
    sourcePreserved:sourceBefore===state.layers.size&&state.meshes.every((r,i)=>r.mesh.visible===visibility[i]),
    webglResponsive:!renderer.getContext().isContextLost()};
   // Preserve Stage 9's exact reference captures and mobile canvas checks.
   // This is reachable only on localhost with ?qa, never by public visitors.
   phase12ReferenceCapture=true;phase12Graphics.suspend();syncViewport();
   return result;
  },
  phase13LodAudit:()=>{
   if(!phase10Renderer||!state.siteContext?.root.visible)return null;
   const original=state.meshes.map(r=>({geometry:r.mesh.geometry,visible:r.mesh.visible}));
   const foliage=[];state.stage8ExteriorLandscape?.root.traverse(o=>{if(o.name==='STAGE8_TROPICAL_FOLIAGE_GROUP')foliage.push({mesh:o,geometry:o.geometry,visible:o.visible});});
   const overview=camera.clone();overview.position.set(65,45,65);overview.lookAt(state.center);overview.updateMatrixWorld(true);
   const sample=()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,lod:phase10Renderer.status()});
   phase10Renderer.render(renderer,overview,{allowLod:false});const full=sample();
   phase10Renderer.render(renderer,overview,{allowLod:true});const simplified=sample();
   phase10Renderer.render(renderer,camera,{allowLod:false});
   return {full,simplified,foliage:foliage.length,sourcePreserved:state.meshes.every((r,i)=>r.mesh.geometry===original[i].geometry&&r.mesh.visible===original[i].visible),
    originalFoliagePreserved:foliage.every(r=>r.mesh.geometry===r.geometry&&r.mesh.visible===r.visible)};
  },
  phase14abcAudit:()=>({furniture:auditFurniture({dining:state.dining?.root,sitting:state.stage4LivingDining?.groups['G-SITTING'],family:state.stage4LivingDining?.groups['F-FAMILY'],sourceRepositioned:state.movedSofa?.root,study:state.stage5BedroomsStudy?.groups['F-READING'],balconies:state.stage7StairsBalconiesLighting?.balconyGroup,kitchen:state.stage3Kitchen?.root},state.meshes),sofas:state.movedSofa?.summary?.sofaReplacements??[],unresolvedSofas:state.movedSofa?.summary?.unresolvedSofas??[],floor:state.stage2SurfaceSystem?.summary(),dining:state.stage4LivingDining?.status()?.diningOrientation,balcony:state.stage7StairsBalconiesLighting?.status()?.seatingOrientation}),
  phase18DeviceStatus,
  phase18TextureStatus,
  phase18OfflineFurnitureStatus:offlineFurnitureStatus,
  phase18VisibilityStatus:()=>phase18Visibility?.status()??null,
  phase18CollisionStatus:()=>phase18Collision?.status()??null,
  phase18FrameSchedulerStatus:()=>phase18Scheduler?.status()??null,
  phase18GraphicsModeStatus:()=>phase18Modes?.status()??null,
  phase18RecoveryStatus:()=>({policy:phase18Recovery?.status()??null,requests:phase18Requests?.status()??null}),
  phase1820Status:()=>phase1820Probe?{ready:state.initialReady,sourceLayers:state.layers.size,stages:phase1820Stages.slice(),batching:phase10Renderer?.status()??null,heap:performance.memory?.usedJSHeapSize??null}:null,
  phase1820BuildBatches:(equivalent=false)=>{if(!phase1820Probe||!state.initialReady||!phase1820BatchOptions)return null;mark1820('batch-build-start',{equivalent:equivalent===true});const t=performance.now();phase10Renderer?.dispose();phase10Renderer=createPhase10Renderer({...phase1820BatchOptions,equivalentMaterials:equivalent===true});mark1820('batch-build-complete',{durationMs:performance.now()-t,...phase10Renderer.status()});return phase10Renderer.status();},
  phase1820RenderOne:(diagnostic='full')=>{
   if(!phase1820Probe||!state.initialReady||!['full','basic'].includes(diagnostic))return null;
   const basic=diagnostic==='basic',originalOverride=scene.overrideMaterial,reflections=[];
   const simple=basic?new THREE.MeshBasicMaterial({color:0xb7b5af}):null;
   if(basic){scene.overrideMaterial=simple;scene.traverse(o=>{if(o.userData.reflectionBudget){reflections.push([o.userData.reflectionBudget,o.userData.reflectionBudget.enabled]);o.userData.reflectionBudget.enabled=false;}});}
   mark1820('first-frame-start',{batched:!!phase10Renderer,diagnostic});const t=performance.now();
   try{if(phase10Renderer)phase10Renderer.render(renderer,camera,{allowLod:false});else renderer.render(scene,camera);
    const submittedMs=performance.now()-t;mark1820('first-frame-submitted',{submittedMs,diagnostic});return {diagnostic,submittedMs,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,contextLost:renderer.getContext().isContextLost()};}
   finally{scene.overrideMaterial=originalOverride;for(const [budget,enabled] of reflections)budget.enabled=enabled;simple?.dispose();}
  },
  phase1824Measure:async (policy='basic',frames=3)=>{
   if(!phase1820Probe||!state.initialReady||!['basic','materials-no-reflections','materials-limited-lights','lambert-limited-lights'].includes(policy)||!Number.isInteger(frames)||frames<1||frames>6)return {error:'Unavailable'};
   const gl=renderer.getContext(),originalOverride=scene.overrideMaterial,reflections=[],lights=[],changed=[];
   const material=policy==='basic'?new THREE.MeshBasicMaterial({color:0xb7b5af}):null;
   const lightweight=policy==='lambert-limited-lights'?createLightweightMaterials():null;let materialStats=null;
   const oldSize=renderer.getSize(new THREE.Vector2()),oldDpr=renderer.getPixelRatio(),samples=[];
   let sync=null;const heap=()=>performance.memory?.usedJSHeapSize??null,heapBefore=heap();
   const snapshot=()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs?.length??null,heap:heap()});
   try{
    scene.updateMatrixWorld(true);scene.traverseVisible(o=>{
     if(o.userData.reflectionBudget)reflections.push([o.userData.reflectionBudget,o.userData.reflectionBudget.enabled]);
     if(o.isLight&&!o.isAmbientLight&&!o.isHemisphereLight&&!o.isDirectionalLight)lights.push({o,d:o.getWorldPosition(new THREE.Vector3()).distanceToSquared(camera.position)});
    });
    for(const [budget] of reflections)budget.enabled=false;
    if(policy==='materials-limited-lights'||lightweight){lights.sort((a,b)=>a.d-b.d);const keep=new Set(lights.filter(l=>l.o.intensity>0).slice(0,4).map(l=>l.o));for(const l of lights)if(!keep.has(l.o)){changed.push([l.o,l.o.visible]);l.o.visible=false;}}
    if(material)scene.overrideMaterial=material;
    renderer.setPixelRatio(1);renderer.setSize(320,240,false);
    for(let i=0;i<frames;i++){
     mark1820('endurance-frame-start',{policy,i});const t=performance.now();
     const draw=(s,c)=>{if(lightweight){const {value,...stats}=lightweight.render(s,()=>renderer.render(s,c));materialStats=stats;}else renderer.render(s,c);};
     if(phase10Renderer)phase10Renderer.render(renderer,camera,{allowLod:false,renderScene:draw});else draw(scene,camera);
     const submittedMs=performance.now()-t;
     if(gl.isContextLost())throw Error('Context lost');
     sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!sync)throw Error('Fence unavailable');gl.flush();
     const deadline=performance.now()+12000;let completed=false;
     while(performance.now()<deadline){const result=gl.clientWaitSync(sync,0,0);if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED){completed=true;break;}if(result===gl.WAIT_FAILED||gl.isContextLost())throw Error('GPU wait failed');await new Promise(r=>setTimeout(r,16));}
     gl.deleteSync(sync);sync=null;
     const sample={i,submittedMs,completionMs:completed?performance.now()-t:null,completed,...snapshot(),materialStats};samples.push(sample);mark1820('endurance-frame-result',{policy,...sample});
     if(!completed)break;
     await new Promise(r=>setTimeout(r,30));
    }
    return {policy,framesRequested:frames,samples,heapBefore,heapAfter:heap(),localLights:lights.length,hiddenLights:changed.length,reflections:reflections.length,actualGpuBytes:null,contextLost:gl.isContextLost(),width:320,height:240};
   }finally{if(sync)gl.deleteSync(sync);scene.overrideMaterial=originalOverride;for(const [o,v] of changed)o.visible=v;for(const [b,v] of reflections)b.enabled=v;material?.dispose();lightweight?.dispose();renderer.setPixelRatio(oldDpr);renderer.setSize(oldSize.x,oldSize.y,false);}
  },
  phase18PanoramaCapture:(id,night=false,size=256)=>captureLitePanorama(id,night,size),
  phase1822Prepare:(id,night=false,size=256)=>preparePanorama1822(id,night,size),
  phase1822Face:(i)=>renderPanorama1822Face(i),
  phase18SelectGraphicsMode:id=>{const result=phase18Modes?.select(id)??{ok:false};if(result.ok)applyGraphicsSelection();return result;},
  phase18InvalidateFrame:wakeScheduledFrame,
  phase13Status:()=>({loader:phase13Assets.status(),manifest:state.sourceManifest?.phase13??null,textures:phase13Textures,sourceLayers:state.layers.size}),
  stage9PerformanceStatus:()=>{
   const resources=performance.getEntriesByType('resource');
   const glb=resources.filter(e=>e.name.includes('/ifc/house/')&&/\.glb(?:\.[a-f0-9]{16}(?:\.meshopt)?\.gz)?(?:\?|$)/i.test(e.name));
   const nav=performance.getEntriesByType('navigation')[0];
   return {
    adaptiveGraphics:phase12Graphics.status(),
    referenceCapture:qaPage&&phase12ReferenceCapture,
    rendererDpr:renderer.getPixelRatio(),
    canvasWidth:renderer.domElement.width,canvasHeight:renderer.domElement.height,
    cssWidth:innerWidth,cssHeight:innerHeight,
    drawCalls:renderer.info.render.calls,
    triangles:renderer.info.render.triangles,
    geometries:renderer.info.memory.geometries,
    textures:renderer.info.memory.textures,
    resourcesRequested:resources.length,glbRequests:glb.length,
    navigationDomMs:nav?.domContentLoadedEventEnd??null,
    elapsedSinceNavigationMs:Math.round(performance.now()),
    documentHidden:document.hidden,
    sourceLayers:state.loadedLayers,
    browserViewport:{width:innerWidth,height:innerHeight},
    webglResponsive:!renderer.getContext().isContextLost()
   };
  },
  sceneStatus:()=>({
    loaded:state.initialReady,showSite:state.showSurroundings,
    siteVisible:Boolean(state.siteContext?.root.visible),floor:state.floor,section:state.sectionEnabled,
    outsideRawMeshesVisible:state.meshes.filter(r=>!isResidenceRecord(r)&&r.mesh.visible).length,
    originalWindowProxiesStillVisible:state.windows?[...state.windows.sourceSet].filter(r=>r.mesh.visible).length:null,
    visibleWindowAssemblies:state.windows?.windows.filter(w=>w.group.visible).length??0,
    windowsTotal:state.windows?.summary.windowAssemblies??0,
    gateVisible:Boolean(state.siteContext?.gate?.visible && state.siteContext?.root.visible),
    cameraFinite:camera.position.toArray().every(Number.isFinite),
    sceneIssues:state.siteContext?.root.children.filter(o=>o.position.toArray().some(n=>!Number.isFinite(n))).length??0,
    uiLabel:$('surroundingsToggle').closest('label')?.innerText??null,
    modelElements:state.visibleMeshes
  }),
  inspectWindow:(id=1,side=1)=>{
    const w=state.windows?.windows[id-1];
    if(!w)return {error:'Unknown IFC window'};
    if(state.mode==='walk')exitWalk();
    state.floor=w.level;state.sectionEnabled=true;refreshVisibility();
    const look=w.position.clone(),eye=w.position.clone().add(
      w.alongX?new THREE.Vector3(0,1,side*2.75):new THREE.Vector3(side*2.75,1,0));
    look.y+=.2;orbit.enabled=true;orbit.target.copy(look);
    camera.position.copy(eye);camera.lookAt(look);orbit.update();
    return {id,level:w.level,width:w.width,height:w.height,visible:w.group.visible};
  },
  inspectDoor:(id,side=1)=>{
   const door=state.doorSystem?.doors.find(d=>d.id===id);
   if(!door)return {error:'Unknown door ID'};
   if(state.mode==='walk')exitWalk();
   state.floor=door.level;state.sectionEnabled=true;refreshVisibility();
   door.visual.updateWorldMatrix(true,false);
   const look=door.visual.localToWorld(new THREE.Vector3(0,1.37,0));
   const eye=door.visual.localToWorld(new THREE.Vector3(0,1.62,side*2.65));
   orbit.enabled=true;orbit.target.copy(look);
   camera.position.copy(eye);camera.lookAt(look);orbit.update();
   return {id,level:door.level,look:look.toArray(),eye:eye.toArray(),visible:door.visual.visible};
  },
  checkPlanCirculation:()=>checkPlanCirculation(),
  checkStairWindowAndOpening:()=>{
   const wall=state.planCirculation?.openStairWall;
   const window=state.windows?.windows.find(w=>w.source.some(
     r=>String(r.mesh.userData.ifc?.name).trim()==='WD - 008'&&
       Math.abs(w.position.x+state.origin.x-107.06)<.12&&
       Math.abs(w.position.z+state.origin.z+6.975)<.12));
   if(!wall||!window)return {ready:false};
   const windowCuts=state.doorApertureAudit?.visualCuts?.filter(c=>c.kind==='window')??[];
   const correctCut=windowCuts.find(c=>
     c.box.x<window.position.x&&c.box.y>window.position.x&&
     c.box.z<window.position.z&&c.box.w>window.position.z);
   const lowerExterior=state.meshes.filter(r=>r.layer?.level==='ground'&&
     r.category==='walls'&&
     String(r.mesh.userData.ifc?.name).trim()==='SW - 013'&&
     Math.abs((r.box.min.x+r.box.max.x)/2+state.origin.x-107.15)<.18&&
     r.box.min.y<=.1&&r.box.max.y>=5.5);
   return {ready:true,removedWallParts:wall.count,
    allThreeWallPiecesInvisible:[...wall.concealed].every(r=>
      r.mesh.userData.clientStairSittingWallRemoved&&!r.mesh.visible&&!isRecordVisible(r)),
    groundWindowSourceHidden:window.source.every(r=>!r.mesh.visible),
    glazingLowestY:window.position.y-window.height/2,
    glazingTopY:window.position.y+window.height/2,
    glazingSourceWD008:window.source.some(r=>r.mesh.userData.ifc?.name==='WD - 008'),
    apertureLowestY:correctCut?.height.x??null,
    lowerStairExteriorWallVisible:lowerExterior.some(r=>r.mesh.visible),
    guardsRetained:Boolean(state.stairSafety?.sourceVerified&&state.stairSafety.root.visible),
    sourceIFCPreserved:wall.sourceIFCUnmodified&&state.windows.summary.stairWindow?.originalIFCUnmodified};
  },
  checkOpenPlanAccess:()=>{
   const p=state.planCirculation,maid=state.maidAccess,doors=state.doorSystem?.doors??[];
   if(!p||!maid)return {ready:false};
   const removed=doors.filter(d=>d.removedFromPlan);
   const external=doors.find(d=>d.id===19);
   const seal=maid.collider.box;
   const maidDoor=doors.find(d=>d.id===22),loungeDoor=doors.find(d=>d.id===25);
   const planBays=p.apertures.map(a=>({id:a.id,width:a.width,
      sourceWallMeshes:a.sourceWallMeshes.size,verified:a.verified,
      noDoorLeaf:!p.kitchenDoor}));
   const from=new THREE.Vector3(111.76-state.origin.x,1,-11.52-state.origin.z);
   const to=new THREE.Vector3(111.76-state.origin.x,1,-10.83-state.origin.z);
   const crossesSeal=seal.intersectsBox(new THREE.Box3().setFromPoints([from,to]));
   const prev={floor:state.floor,section:state.sectionEnabled,mode:state.mode};
   let maidBlocked=false;
   try{
    state.floor='all';state.sectionEnabled=false;state.mode='walk';refreshVisibility();
    maidBlocked=detectObstacle(from.x,from.z,to.x,to.z,0);
   }finally{
    state.floor=prev.floor;state.sectionEnabled=prev.section;state.mode=prev.mode;refreshVisibility();
   }
   return {ready:true,openConcept:p.summary.openConcept,
    internalPlanDoors:p.summary.internalDoorCount,
    planBays,sourceCounterClip:p.kitchenCounterRepair?.summary?.matchedSourceSlabs??0,
    disabledDoorIds:removed.map(d=>d.id),maidInteriorDoorRemoved:Boolean(maidDoor?.removedFromPlan),
    sittingDiningDoorRemoved:Boolean(loungeDoor?.removedFromPlan),
    maidExteriorDoorPreserved:external?.removedFromPlan!==true&&Boolean(external?.visual),
    maidWallVisible:maid.maidWall.visible,
    maidWallCollision:maidBlocked,maidSealCrossesTestSegment:crossesSeal,
    originalIFCUnmodified:maid.summary.originalIFCUnmodified};
  },
  checkOutdoorWalking:()=>{
   const walk=state.siteWalk,site=state.siteContext;
   if(!walk||!site)return {ready:false};
   const spawn=walk.outdoorSpawn();
   const x=spawn?.x,z=spawn?.z;
   const outdoorGround=spawn?walk.sample(x,z,0,.40,.7):null;
   const previousMode=state.mode;
   state.mode='walk';
   let actualFirstPersonGround=null;
   try{actualFirstPersonGround=spawn?sampleGround(x,z,0,.40,.7):null;}
   finally{state.mode=previousMode;}
   const withinHouse=walk.sample(114.76-state.origin.x,-.05-state.origin.z,0,.4,.7);
   const outsidePlot=walk.sample(site.bounds.max.x+5,site.bounds.max.z+5,0,.4,.7);
   const across=spawn?new THREE.Vector3(x,spawn.y,z+.38):null;
   return {ready:true,hasSpawn:Boolean(spawn),groundHeight:outdoorGround?.y??null,
    firstPersonGroundMatchesCompound:Boolean(actualFirstPersonGround&&
      Math.abs(actualFirstPersonGround.y-outdoorGround.y)<.01),
    interiorNotFabricated:withinHouse===null,
    boundaryBlocks:Boolean(walk.blocksTraversal(x,z,site.bounds.max.x+3,site.bounds.max.z+3,-.255)),
    outsideGroundRejected:outsidePlot===null,
    stepAroundCompound:across?Boolean(walk.sample(across.x,across.z,0,.4,.7)):false,
    spawn:spawn?.toArray()};
  },
  balconySummary:()=>state.balconies?.summary??null,
  diagnoseS1Openings:()=>diagnoseS1Openings(),
  diagnoseRouteGridPassages:()=>diagnoseRouteGridPassages(),
  lightingStatus:()=>state.lightingSystem?.status()??null,
  stage1RoomAudit:()=>state.stage1RoomAudit,
  stage2Finishes:()=>state.stage2Finishes?.status()??null,
  stage3KitchenStatus:()=>state.stage3Kitchen?.status()??null,
  stage4LivingDiningStatus:()=>state.stage4LivingDining?.status()??null,
  stage5BedroomsStudyStatus:()=>state.stage5BedroomsStudy?.status()??null,
  stage6WetAreasStatus:()=>state.stage6WetAreas?.status()??null,
  stage7StairsBalconiesLightingStatus:()=>state.stage7StairsBalconiesLighting?.status()??null,
  stage8ExteriorLandscapeStatus:()=>state.stage8ExteriorLandscape?.status()??null,
  sourceRoofFinishStatus:()=>{
   const rec=state.meshes.find(r=>r.mesh.userData.ifc?.guid===SOURCE_ROOF_GUID),m=rec?.mesh;
   const uv=m?.geometry.attributes.uv;
   let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
   if(uv)for(let i=0;i<uv.count;i++){minU=Math.min(minU,uv.getX(i));maxU=Math.max(maxU,uv.getX(i));minV=Math.min(minV,uv.getY(i));maxV=Math.max(maxV,uv.getY(i));}
   return {guid:m?.userData.ifc.guid,category:rec?.category,level:rec?.layer.level,applied:m?.material===mat.roof,tag:m?.userData.sourceRoofFinish===true,hasTileMap:!!m?.material?.map,hasBumpMap:!!m?.material?.bumpMap,color:m?.material?.color?.getHexString(),uvSpan:[maxU-minU,maxV-minV]};
  },
  auditWetFixtureCandidates:()=>{
   // Diagnostic ONLY: dimensions, names and location from loaded source IFC.
   // Furniture is NOT presumed to be a sanitary fixture without a validated
   // source-room relationship. No original geometry is changed here.
   const list=state.meshes.filter(r=>
    (r.category==='furniture'||(r.category==='proxies'&&
      /^FU\s*-\s*/i.test(r.mesh?.userData.ifc?.name||'')))&&
    (r.layer?.level==='ground'||r.layer?.level==='first')&&r.box);
   return list.map(r=>{
    const b=r.box,c=b.getCenter(new THREE.Vector3()),d=b.getSize(new THREE.Vector3());
    return {guid:r.mesh.userData.ifc?.guid,name:r.mesh.userData.ifc?.name,
     level:r.layer.level,category:r.category,visible:r.mesh.visible,
     center:[c.x+state.origin.x,c.y,c.z+state.origin.z].map(n=>+n.toFixed(3)),
     extent:[d.x,d.y,d.z].map(n=>+n.toFixed(3)),
     bottom:+b.min.y.toFixed(3)};
   }).filter(r=>r.center[0]>105.5&&r.center[0]<123&&
    r.center[2]>-15.5&&r.center[2]<2).sort((a,b)=>a.name.localeCompare(b.name)||
     a.center[0]-b.center[0]||a.center[2]-b.center[2]);
  },

  productionDesignStatus:()=>({
   ...state.productionDesign,
   currentSurfaceRooms:state.stage2SurfaceSystem?.summary().enhancedRooms??0,
   currentKitchenEnabled:state.stage3Kitchen?.status().enabled??false,
   currentStage4Rooms:state.stage4LivingDining?.status().visibleRooms??[],
   currentStage5Beds:state.stage5BedroomsStudy?.status().sourceSupportedBedsFinished??0,
   currentStage5Study:state.stage5BedroomsStudy?.status().readingDesks??0,
   currentStage6WetZones:state.stage6WetAreas?.status().activeSourceWetZones??0,
   currentStage7StairTreads:state.stage7StairsBalconiesLighting?.status().sourceTreadsEnhanced??0,
   currentStage7BalconyDecks:state.stage7StairsBalconiesLighting?.status().sourceBalconiesFinished??0,
   currentStage8LandscapePlants:state.stage8ExteriorLandscape?.status().shrubClusters??0,
   currentStage8Lights:state.stage8ExteriorLandscape?.status().lightSources??0,
   visitorStageButtonsVisible:!document.documentElement.classList.contains('production-design')
  }),
  stage3KitchenPreview:()=>enableStage3Kitchen(true),
  stage3KitchenRestore:()=>enableStage3Kitchen(false),
  stage3KitchenOptions:(patch)=>{const out=state.stage3Kitchen?.setOptions(patch);
   state.stage3Kitchen?.updateVisibility(state.floor,state.mode==='walk',
    state.showFurniture,state.lightLayers.task,state.houseLightsOn);
   renderStage3Status();return out;},
  stage3KitchenStorage:(open)=>{const out=state.stage3Kitchen?.openStorage(open);renderStage3Status();return out;},
  stage2SurfaceStatus:()=>state.stage2SurfaceSystem?.summary()??null,
  stage2SurfaceRoom:(id)=>state.stage2SurfaceSystem?.roomStatus(id)??null,
  stage2ApplyWholeHouse:()=>{
   const result=state.stage2SurfaceSystem?.applyProposal();
   state.stage2SurfaceSystem?.updateVisibility(state.floor,state.mode==='walk',
    state.sectionEnabled&&state.mode==='orbit');
   updateFullStage2Controls();
   return result;
  },
  stage2RestoreWholeHouse:()=>{
   const result=state.stage2SurfaceSystem?.restoreAll();
   updateFullStage2Controls();
   return result;
  },
  stage2ApplyOneRoom:(id,spec)=>{
   state.stage2FullRoom=id;
   const result=state.stage2SurfaceSystem?.setRoom(id,spec);
   state.stage2SurfaceSystem?.updateVisibility(state.floor,state.mode==='walk',
    state.sectionEnabled&&state.mode==='orbit');
   updateFullStage2Controls(id);
   return result;
  },
  selectStage2RoomFinish:(room='G-DINING',style='source')=>{
   state.stage2Room=room;state.stage2Floor=style;
   $('stage2Room').value=room;$('stage2Floor').value=style;
   return updateStage2RoomFinish();
  },
  inspectStage1Room:(id)=>inspectStage1Room(id),
  removeStage1DraftOutline:()=>{clearStage1Outline();return !state.stage1RoomOutline;},
  designBriefStatus:()=>({...state.designSchemeSummary,
   floor:state.floorPreviewSummary??null,
   lighting:state.lightingSystem?.status()??null}),
  setDesignBriefScheme:(scheme='source')=>{
   const result=updateStudioAnnePreview(scheme);
   $('designScheme').value=scheme;
   return result;
  },
  doorCrossings:(ids=[21,25,27],bothSides=true)=>{
   if(!state.doorSystem||!state.doorApertureAudit)return {error:'IFC doors still loading'};
   // Complete architecture: avoid section clipping a legitimate crossing.
   if(state.mode==='walk')exitWalk();
   state.floor='all';state.sectionEnabled=false;refreshVisibility();
   return ids.map(id=>{
    const d=state.doorSystem.doors.find(x=>x.id===id);
    if(!d)return {id,error:'Not in IFC door catalogue'};
    const offsets=[0,.24,-.24,.48,-.48,.72,-.72,1.0,-1.0,1.3,-1.3]
      .filter(offset=>Math.abs(offset)<=Math.max(0,d.width/2-.28));
    const testClearRoute=side=>{
      const attempts=offsets.map(offset=>({...qaDoorWalk(d,side,true,offset),lateral:offset}));
      const success=attempts.find(x=>x.ok);
      return success||{...attempts[0],attempts};
    };
    const record={id,level:d.level,width:d.width,xyz:[d.position.x,d.groundY,d.position.z],
      sourceGuids:d.source.map(r=>r.mesh.userData.ifc?.guid),
      closedFront:qaDoorWalk(d,1,false),
      openFront:testClearRoute(1)};
    if(bothSides){record.closedBack=qaDoorWalk(d,-1,false);record.openBack=testClearRoute(-1);}
    return record;
   });
  },
  allDoorCrossings:()=>{
   if(!state.doorSystem)return {error:'IFC doors still loading'};
   return state.doorSystem.doors.map(d=>({
    id:d.id,level:d.level,width:+d.width.toFixed(3),
    position:[+d.position.x.toFixed(3),+d.groundY.toFixed(3),+d.position.z.toFixed(3)],
    sourceGuids:d.source.map(r=>r.mesh.userData.ifc?.guid),
    closedLeft:qaDoorWalk(d,1,false),
    openLeft:qaDoorWalk(d,1,true),
    closedRight:qaDoorWalk(d,-1,false),
    openRight:qaDoorWalk(d,-1,true)
   }));
  }
 };
}
// Local capture session only. Each face is rendered from a source-backed
// standing point using the integrated scene, not a synthetic substitute.
let phase1822Capture=null;
function preparePanorama1822(id,night,size){
 if(!phase1820Probe||!new URLSearchParams(location.search).has('panoramaCapture')||!state.initialReady||state.layers.size!==state.totalLayers||!Number.isInteger(size)||size<128||size>MAX_IMAGE_EDGE)return {error:'Capture unavailable or incomplete source'};
 const room=STAGE1_PLAN_SKETCHES[id];if(!room&&id!=='SITE')return {error:'No mapped camera anchor'};
 phase12ReferenceCapture=true;phase12Graphics.suspend();if(state.mode==='walk')exitWalk();
 state.floor='all';state.sectionEnabled=false;state.showSurroundings=true;state.showFurniture=true;refreshVisibility();
 let spawn;
 if(id==='SITE')spawn=state.siteWalk?.outdoorSpawn();
 else{const b=polygonBounds(room.vertices),y=room.floor==='first'?3.3:0;
  spawn=findSpawn(y,(b.minX+b.maxX)/2-state.origin.x,(b.minZ+b.maxZ)/2-state.origin.z,{outline:room.vertices});
  if(spawn&&!insidePolygon([spawn.x+state.origin.x,spawn.z+state.origin.z],room.vertices))spawn=null;
  if(spawn&&Math.abs(spawn.y-y)>.55)spawn=null;
 }
 if(!spawn)return {error:'No source-backed safe floor anchor'};
 if(state.night!==Boolean(night))toggleLighting();
 const eye=spawn.clone().add(new THREE.Vector3(0,eyeHeight,0));
 camera.position.copy(eye);state.decor?.focus(eye);
 phase1822Capture={id,night:!!night,size,eye};
 return {id,light:night?'night':'day',eye:[eye.x+state.origin.x,eye.y,eye.z+state.origin.z],floorVerified:true,width:size,height:size,renderPolicy:'model-materials-limited-local-lights-no-live-reflection',review:'pending'};
}
function renderPanorama1822Face(i){
 if(!phase1820Probe||!phase1822Capture||!Number.isInteger(i)||i<0||i>=6)return {error:'No prepared capture'};
 const {eye,size}=phase1822Capture,c=new THREE.PerspectiveCamera(90,1,.07,700),directions=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[0,1,0],[0,-1,0]];
 c.position.copy(eye);if(i===4)c.up.set(0,0,1);if(i===5)c.up.set(0,0,-1);c.lookAt(eye.clone().add(new THREE.Vector3(...directions[i])));c.updateMatrixWorld(true);
 const lights=[],reflections=[],changed=[];scene.updateMatrixWorld(true);
 scene.traverseVisible(o=>{if(o.userData.reflectionBudget)reflections.push([o.userData.reflectionBudget,o.userData.reflectionBudget.enabled]);if(o.isLight&&!o.isAmbientLight&&!o.isHemisphereLight&&!o.isDirectionalLight){const d=o.getWorldPosition(new THREE.Vector3()).distanceToSquared(eye);lights.push({o,d});}});
 lights.sort((a,b)=>a.d-b.d);
 const active=lights.filter(l=>l.o.intensity>0).slice(0,6).map(l=>l.o),keep=new Set(active);
 const oldSize=renderer.getSize(new THREE.Vector2()),oldDpr=renderer.getPixelRatio();
 try{
  for(const l of lights)if(!keep.has(l.o)){changed.push([l.o,l.o.visible]);l.o.visible=false;}
  for(const [budget] of reflections)budget.enabled=false;
  renderer.setPixelRatio(1);renderer.setSize(size,size,false);
  mark1820('panorama-face-start',{id:phase1822Capture.id,i,localLights:active.length,totalLocalLights:lights.length});
  const t=performance.now();if(phase10Renderer)phase10Renderer.render(renderer,c,{allowLod:false});else renderer.render(scene,c);
  if(renderer.getContext().isContextLost())throw Error('Context lost during capture');
  const jpeg=renderer.domElement.toDataURL('image/jpeg',.82);if(!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('JPEG encoding failed');
  return {name:FACE_NAMES[i],jpeg,localLights:active.length,totalLocalLights:lights.length,ms:performance.now()-t};
 }finally{for(const [o,visible] of changed)o.visible=visible;for(const [budget,enabled] of reflections)budget.enabled=enabled;renderer.setPixelRatio(oldDpr);renderer.setSize(oldSize.x,oldSize.y,false);}
}
function captureLitePanorama(id,night,size){
 if(!qaPage||!new URLSearchParams(location.search).has('panoramaCapture')||!state.initialReady||!Number.isInteger(size)||size<128||size>MAX_IMAGE_EDGE)return {error:'Capture unavailable'};
 const room=STAGE1_PLAN_SKETCHES[id];if(!room&&id!=='SITE')return {error:'No verified camera-location mapping yet'};
 phase12ReferenceCapture=true;phase12Graphics.suspend();if(state.mode==='walk')exitWalk();
 state.floor='all';state.sectionEnabled=false;state.showSurroundings=true;state.showFurniture=true;refreshVisibility();
 let spawn;
 if(id==='SITE')spawn=state.siteWalk?.outdoorSpawn();
 else{
  const b=polygonBounds(room.vertices),y=room.floor==='first'?3.3:0;
  // Prefer the exact source-backed floor and reject placement inside solids.
  spawn=findSpawn(y,(b.minX+b.maxX)/2-state.origin.x,(b.minZ+b.maxZ)/2-state.origin.z,{outline:room.vertices});
  if(spawn&&!insidePolygon([spawn.x+state.origin.x,spawn.z+state.origin.z],room.vertices))spawn=null;
 }
 if(!spawn)return {error:'No source-backed safe standing point'};
 if(state.night!==Boolean(night))toggleLighting();
 const eye=spawn.clone().add(new THREE.Vector3(0,eyeHeight,0));
 camera.position.copy(eye);state.decor?.focus(eye);
 const c=new THREE.PerspectiveCamera(90,1,.07,700);c.position.copy(eye);
 const directions=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[0,1,0],[0,-1,0]];
 const oldSize=renderer.getSize(new THREE.Vector2()),oldDpr=renderer.getPixelRatio(),faces=[];
 try{
  renderer.setPixelRatio(1);renderer.setSize(size,size,false);
  for(let i=0;i<6;i++){c.up.set(0,1,0);if(i===4)c.up.set(0,0,1);if(i===5)c.up.set(0,0,-1);c.lookAt(eye.clone().add(new THREE.Vector3(...directions[i])));c.updateMatrixWorld(true);
   if(phase10Renderer)phase10Renderer.render(renderer,c,{allowLod:false});else renderer.render(scene,c);
   if(renderer.getContext().isContextLost())throw Error('Context lost during capture');
   const jpeg=renderer.domElement.toDataURL('image/jpeg',.78);if(!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('JPEG encoding failed');faces.push({name:FACE_NAMES[i],jpeg});
  }
  return {id,light:night?'night':'day',eye:[eye.x+state.origin.x,eye.y,eye.z+state.origin.z],floorVerified:true,width:size,height:size,faces};
 }finally{renderer.setPixelRatio(oldDpr);renderer.setSize(oldSize.x,oldSize.y,false);}
}
function applyGraphicsSelection(){phase12Graphics.suspend();resetModeTiming();if(phase18Modes?.status().automatic)phase12Graphics.resetConservative();if(!phase18ContextLost)syncViewport();phase18ModesUI?.update();wakeScheduledFrame();}
if(phase18Modes)phase18ModesUI=installGraphicsModeControls({host:$('exploreSidebar'),controller:phase18Modes,onSelect:applyGraphicsSelection});
document.addEventListener('visibilitychange',()=>{phase12Graphics.suspend();resetModeTiming();if(phase18Diag?.active)phase18Diag.suspend();syncScheduledPause();});
if(phase18SchedulingEnabled){
 phase18Scheduler=createFrameScheduler({frame:animate,profile:()=>phase18Modes?.status().level??phase12Graphics.status().level,allowProbe:()=>phase18Modes?.status().automatic??true,onIdle:()=>{phase12Graphics.suspend();resetModeTiming();phase18Diag?.suspend();}});
 for(const type of ['keydown','keyup','pointerdown','pointerup','pointercancel','click','input','change','wheel'])document.addEventListener(type,wakeScheduledFrame,{capture:true,passive:true});
 renderer.domElement.addEventListener('pointermove',wakeScheduledFrame,{passive:true});touchJoystick.addEventListener('pointermove',wakeScheduledFrame,{passive:true});
 orbit.addEventListener('change',wakeScheduledFrame);fps.addEventListener('change',wakeScheduledFrame);fps.addEventListener('lock',wakeScheduledFrame);fps.addEventListener('unlock',wakeScheduledFrame);
 renderer.domElement.addEventListener('webglcontextlost',syncScheduledPause);renderer.domElement.addEventListener('webglcontextrestored',syncScheduledPause);
 phase18Connection?.addEventListener?.('change',wakeScheduledFrame);window.addEventListener('blur',wakeScheduledFrame);window.addEventListener('focus',wakeScheduledFrame);
 syncScheduledPause();
}else renderer.setAnimationLoop(animate);
if(phase18RecoveryEnabled){window.addEventListener('pagehide',e=>{if(!e.persisted){phase18LoadAbort.abort();phase18Requests.cancelAll();}});window.addEventListener('offline',()=>{phase12Graphics.resetConservative();toast('Internet connection interrupted. Cached assets may remain usable; reconnect to retry failed downloads.');});window.addEventListener('online',()=>toast('Connection restored. Reload if the house did not finish loading.'));}
const resizeAndWake=()=>{syncViewport();wakeScheduledFrame();};
window.addEventListener('resize',resizeAndWake);
window.visualViewport?.addEventListener('resize',resizeAndWake);
console.info('[AutoMinds SPACES] Source-based full-house walkthrough initialized: architecture from IFC, appearance approximated from original renders.');
