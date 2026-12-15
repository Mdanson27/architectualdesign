// Phase 18.3: inexpensive capability hints; no separate WebGL context or startup benchmark.
// All hints are advisory. Browser memory and CPU indicators are coarse or absent.
const finitePositive=v=>Number.isFinite(v)&&v>0?v:null;
const bool=v=>typeof v==='boolean'?v:null;
function preference(win,query){try{return win?.matchMedia?.(query)?.matches??null;}catch{return null;}}
export function readDeviceHints(win=globalThis.window){
 const n=win?.navigator??{},c=n.connection??n.mozConnection??n.webkitConnection??{};
 return {deviceMemoryGiB:finitePositive(n.deviceMemory),logicalCpus:finitePositive(n.hardwareConcurrency),
  viewportWidth:finitePositive(win?.innerWidth),viewportHeight:finitePositive(win?.innerHeight),
  screenWidth:finitePositive(win?.screen?.width),screenHeight:finitePositive(win?.screen?.height),dpr:finitePositive(win?.devicePixelRatio)??1,
  coarsePointer:preference(win,'(pointer: coarse)'),reducedMotion:preference(win,'(prefers-reduced-motion: reduce)'),
  saveData:bool(c.saveData),effectiveType:typeof c.effectiveType==='string'?c.effectiveType:null,downlinkMbps:finitePositive(c.downlink),rttMs:finitePositive(c.rtt),
  browser:{webgl2Interface:typeof win?.WebGL2RenderingContext==='function',wasm:typeof win?.WebAssembly==='object',
   gzip:typeof win?.DecompressionStream==='function',imageBitmap:typeof win?.createImageBitmap==='function',offscreenCanvas:typeof win?.OffscreenCanvas==='function'}};
}
// Inspect only the context the renderer already owns. No renderer-name fingerprint,
// debug extension, extra context creation, GPU stress test or persistence.
export function readGraphicsCapabilities(gl){
 if(!gl)return {available:false,webgl2:null,maxTextureSize:null,maxRenderbufferSize:null,maxViewportDimensions:null,maxTextureUnits:null,antialias:null,contextLost:null};
 function parameter(key){try{return gl[key]===undefined?null:gl.getParameter(gl[key]);}catch{return null;}}
 const dims=parameter('MAX_VIEWPORT_DIMS'),version=parameter('VERSION');
 let attrs=null,lost=null;try{attrs=gl.getContextAttributes?.();lost=gl.isContextLost?.()??null;}catch{}
 return {available:true,webgl2:typeof version==='string'?/WebGL 2/i.test(version):null,
  maxTextureSize:finitePositive(parameter('MAX_TEXTURE_SIZE')),maxRenderbufferSize:finitePositive(parameter('MAX_RENDERBUFFER_SIZE')),
  maxViewportDimensions:dims?.length===2?[Number(dims[0]),Number(dims[1])]:null,maxTextureUnits:finitePositive(parameter('MAX_TEXTURE_IMAGE_UNITS')),
  antialias:bool(attrs?.antialias),contextLost:bool(lost)};
}
export function classifyDevice(hints={},gpu=null){
 const reasons=[];
 const memory=finitePositive(hints.deviceMemoryGiB),cpu=finitePositive(hints.logicalCpus);
 const weakNetwork=hints.saveData===true||['slow-2g','2g','3g'].includes(hints.effectiveType)||
  (finitePositive(hints.downlinkMbps)!==null&&hints.downlinkMbps<1);
 if(memory!==null&&memory<=4)reasons.push('low-reported-memory');
 if(cpu!==null&&cpu<=4)reasons.push('limited-reported-concurrency');
 if(hints.coarsePointer===true)reasons.push('touch-first');
 if(weakNetwork)reasons.push('constrained-network');
 if(memory===null||cpu===null)reasons.push('incomplete-device-hints');
 if(gpu?.maxTextureSize!=null&&gpu.maxTextureSize<=4096)reasons.push('limited-texture-dimension');
 if(gpu?.maxRenderbufferSize!=null&&gpu.maxRenderbufferSize<=4096)reasons.push('limited-renderbuffer-dimension');
 if(gpu?.available===false||gpu?.webgl2===false||gpu?.contextLost===true)reasons.push('webgl2-unavailable-or-lost');
 const unsupported=reasons.includes('webgl2-unavailable-or-lost');
 const constrained=reasons.length>0;
 return {mode:'automatic',tier:unsupported?'unsupported':constrained?'conservative':'standard',
  initialLevel:constrained?0:1,loadingConcurrency:constrained?1:2,
  weakNetwork,unsupported,reasons,manualPreference:null,
  // No unverified device starts at high; actual frame-time evidence drives recovery.
  rendererOptions:{antialias:false,powerPreference:'default'}};
}
export function limitDevicePixelRatio(dpr,width,height,gpu){
 const w=finitePositive(width)??1,h=finitePositive(height)??1;
 const caps=[finitePositive(gpu?.maxRenderbufferSize),finitePositive(gpu?.maxTextureSize)].filter(x=>x!==null);
 const horizontal=finitePositive(gpu?.maxViewportDimensions?.[0]),vertical=finitePositive(gpu?.maxViewportDimensions?.[1]);
 let max=finitePositive(dpr)??1;
 for(const cap of caps)max=Math.min(max,cap/w,cap/h);
 if(horizontal)max=Math.min(max,horizontal/w);
 if(vertical)max=Math.min(max,vertical/h);
 return max;
}
