import {graphicsPixelRatio} from './phase12-adaptive-graphics.js';
import {limitDevicePixelRatio} from './phase18-device-capabilities.js';
export const GRAPHICS_STORAGE_KEY='autominds-spaces.graphics-mode.v1';
export const VIEW_MODES=Object.freeze([
 {id:'automatic',label:'Automatic — Recommended',level:null,description:'Adjusts render resolution to measured performance.'},
 {id:'360-lite',label:'360° Lite',level:null,description:'Model panoramas and static viewing — not available yet.'},
 {id:'ultra-lite',label:'Ultra-Lite 3D',level:0,description:'Lower internal resolution and a 30 FPS target.'},
 {id:'balanced',label:'Balanced 3D',level:1,description:'Moderate resolution and a 45 FPS target.'},
 {id:'high',label:'High Quality',level:2,description:'Higher internal resolution and a 60 FPS target.'},
 {id:'cinematic',label:'Cinematic',level:2,description:'Higher pixel budget, intended for capable devices.'}
].map(Object.freeze));
const byId=new Map(VIEW_MODES.map(m=>[m.id,m]));
const safeMode=id=>byId.has(id)&&id!=='360-lite'?id:'automatic';
export function modePixelRatio(id,dpr,w,h,gpu,autoLevel=0){
 const mode=byId.get(safeMode(id)),level=mode.level??autoLevel;
 const width=Number.isFinite(w)&&w>0?w:1280,height=Number.isFinite(h)&&h>0?h:800;
 const native=Number.isFinite(dpr)&&dpr>0?dpr:1;
 let ratio=graphicsPixelRatio(native,width,height,level);
 if(id==='ultra-lite')ratio=Math.min(ratio,.5,Math.sqrt(800000/(width*height)));
 if(id==='cinematic')ratio=Math.min(native,width<760?1.25:1.75,Math.sqrt(6000000/(width*height)));
 return limitDevicePixelRatio(ratio,width,height,gpu);
}
export function modeStartupTexture(id,automaticResolution,gpu){
 const desired=id==='ultra-lite'?128:id==='balanced'?256:['high','cinematic'].includes(id)?512:automaticResolution;
 const cap=Number.isFinite(gpu?.maxTextureSize)?gpu.maxTextureSize:512;
 return [128,256,512].filter(n=>n<=Math.min(desired,cap)).at(-1)??128;
}
export function createGraphicsModes({storage=null,device=()=>({}),autoLevel=()=>0,onChange=()=>{}}={}){
 let preference='automatic',effective='automatic',recovery=null,notice=null,slowWindows=0,samples=[],duration=0;
 try{preference=safeMode(storage?.getItem(GRAPHICS_STORAGE_KEY));}catch{}
 effective=preference;
 function resetTiming(){slowWindows=0;samples=[];duration=0;}
 function status(){
  const d=device(),mode=byId.get(effective),level=mode.level??autoLevel();
  return {preference,effective,level,automatic:effective==='automatic',targetFps:[30,45,60][level]??30,
   recommended:d.unsupported?'360-lite':d.tier==='conservative'?'ultra-lite':'automatic',
   panoramaAvailable:false,recovery,notice,deviceWarning:!d.unsupported&&d.tier==='conservative'&&['high','cinematic'].includes(effective)?'This device may struggle with this graphics mode. Consider Ultra-Lite 3D.':null,
   deviceUnsupported:!!d.unsupported};
 }
 function notify(){onChange(status());}
 function select(id){
  if(!byId.has(id))return {ok:false,reason:'Unknown graphics mode'};
  if(id==='360-lite')return {ok:false,reason:'360° Lite requires the model panoramas from Phase 18.14.'};
  if(device().unsupported)return {ok:false,reason:'Interactive 3D is currently unavailable.'};
  preference=id;effective=id;recovery=null;notice=null;resetTiming();
  try{storage?.setItem(GRAPHICS_STORAGE_KEY,id);}catch{}
  notify();return {ok:true,...status()};
 }
 function recover(reason='graphics-context-recovery'){effective='ultra-lite';recovery=reason;notice='Graphics recovery selected Ultra-Lite 3D for this session. Your saved preference is unchanged.';resetTiming();notify();}
 // Manual profiles do not silently change due to ordinary slow frames. Use
 // actual active frame intervals, not time spent idle or hidden.
 function sample(ms){
  if(effective==='automatic'||effective==='ultra-lite'||!Number.isFinite(ms)||ms<=0)return;
  const n=Math.min(ms,250);samples.push(n);duration+=n;if(samples.length>240)duration-=samples.shift();if(duration<1500||samples.length<12)return;
  const sorted=samples.slice().sort((a,b)=>a-b),p75=sorted[Math.ceil(sorted.length*.75)-1];samples=[];duration=0;
  slowWindows=p75>=55?slowWindows+1:0;
  if(slowWindows>=2&&!notice){notice='Rendering is struggling in this mode. Try Ultra-Lite 3D or reset to Automatic.';notify();}
 }
 return {select,reset:()=>select('automatic'),recover,sample,suspend:resetTiming,status,
  pixelRatio:(dpr,w,h,gpu)=>modePixelRatio(effective,dpr,w,h,gpu,autoLevel()),
  startupTexture:(resolution,gpu)=>modeStartupTexture(effective,resolution,gpu)};
}

export function installGraphicsModeControls({host,controller,doc=document,onSelect=()=>{}}){
 const section=doc.createElement('section');section.className='phase18-graphics-panel';
 const label=doc.createElement('label');label.htmlFor='phase18GraphicsMode';label.textContent='Graphics & Performance';
 const select=doc.createElement('select');select.id='phase18GraphicsMode';select.setAttribute('aria-describedby','phase18GraphicsDescription');
 for(const m of VIEW_MODES){const o=doc.createElement('option');o.value=m.id;o.textContent=m.label+(m.id==='360-lite'?' (coming soon)':'');o.disabled=m.id==='360-lite';select.append(o);}
 const description=doc.createElement('p');description.id='phase18GraphicsDescription';
 const warning=doc.createElement('p');warning.setAttribute('role','status');warning.setAttribute('aria-live','polite');warning.className='phase18-graphics-warning';
 const reset=doc.createElement('button');reset.type='button';reset.textContent='Reset to Automatic';
 function update(){const s=controller.status(),m=byId.get(s.effective);select.value=s.effective;select.disabled=s.deviceUnsupported;reset.disabled=s.deviceUnsupported||s.preference==='automatic'&&s.effective==='automatic';description.textContent=m.description+' '+s.targetFps+' FPS target. Geometry remains full-detail in this QA build. Texture resolution is selected at startup.';warning.textContent=[s.deviceWarning,s.notice].filter(Boolean).join(' ');warning.hidden=!warning.textContent;}
 select.addEventListener('change',()=>{controller.select(select.value);update();onSelect();});
 reset.addEventListener('click',()=>{controller.reset();update();onSelect();});
 section.append(label,select,description,warning,reset);host.append(section);update();return {update};
}
