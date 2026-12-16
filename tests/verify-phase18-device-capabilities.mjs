import test from 'node:test';
import assert from 'node:assert/strict';
import {readDeviceHints,readGraphicsCapabilities,classifyDevice,limitDevicePixelRatio} from '../src/phase2/phase18-device-capabilities.js';
import {createAdaptiveGraphics} from '../src/phase2/phase12-adaptive-graphics.js';
const strong={deviceMemoryGiB:8,logicalCpus:8,coarsePointer:false,effectiveType:'4g',saveData:false};
test('missing browser hints are safe and conservative',()=>{
 const hints=readDeviceHints({navigator:{},matchMedia(){throw Error('unsupported')}});
 assert.equal(hints.deviceMemoryGiB,null);assert.equal(hints.logicalCpus,null);assert.equal(hints.dpr,1);
 const d=classifyDevice(hints);assert.equal(d.initialLevel,0);assert.equal(d.loadingConcurrency,1);assert.equal(d.unsupported,false);
});
test('collect network, screen, accessibility and browser support hints',()=>{
 const h=readDeviceHints({navigator:{deviceMemory:2,hardwareConcurrency:4,connection:{effectiveType:'3g',saveData:true,downlink:.5,rtt:200}},screen:{width:390,height:844},innerWidth:390,innerHeight:800,devicePixelRatio:3,matchMedia:()=>({matches:true}),WebAssembly:{}});
 assert.equal(h.deviceMemoryGiB,2);assert.equal(h.screenWidth,390);assert.equal(h.reducedMotion,true);assert.equal(h.saveData,true);assert.equal(h.browser.wasm,true);
 const d=classifyDevice(h);assert.equal(d.initialLevel,0);assert.equal(d.weakNetwork,true);assert.equal(d.rendererOptions.antialias,false);
});
test('strong device starts balanced, never high without evidence',()=>{const d=classifyDevice(strong);assert.equal(d.initialLevel,1);assert.equal(d.loadingConcurrency,2);assert.equal(d.mode,'automatic');});
test('each constraint alone changes startup classification',()=>{
 for(const hints of [{deviceMemoryGiB:2},{logicalCpus:2},{coarsePointer:true},{saveData:true},{effectiveType:'2g'},{downlinkMbps:.2}]){
 const d=classifyDevice({...strong,...hints});assert.equal(d.initialLevel,0);assert.equal(d.loadingConcurrency,1);}
 assert.equal(classifyDevice(strong,{available:true,webgl2:true,maxTextureSize:4096}).tier,'conservative');
});
test('existing context limits collected without creating new context',()=>{
 const values={1:'WebGL 2.0',2:8192,3:4096,4:new Int32Array([8192,4096]),5:16};
 const gl={VERSION:1,MAX_TEXTURE_SIZE:2,MAX_RENDERBUFFER_SIZE:3,MAX_VIEWPORT_DIMS:4,MAX_TEXTURE_IMAGE_UNITS:5,getParameter:k=>values[k],getContextAttributes:()=>({antialias:false}),isContextLost:()=>false};
 const g=readGraphicsCapabilities(gl);assert.equal(g.webgl2,true);assert.equal(g.maxRenderbufferSize,4096);assert.deepEqual(g.maxViewportDimensions,[8192,4096]);assert.equal(g.antialias,false);
});
test('missing and lost WebGL classified unsupported without assuming RAM',()=>{
 assert.equal(classifyDevice(strong,readGraphicsCapabilities(null)).unsupported,true);
 assert.equal(classifyDevice(strong,{available:true,webgl2:false}).unsupported,true);
 assert.equal(classifyDevice(strong,{available:true,contextLost:true}).unsupported,true);
});
test('DPR stays within hardware dimensions on large viewports',()=>{
 const g={maxRenderbufferSize:4096,maxTextureSize:8192,maxViewportDimensions:[8192,2048]};
 assert.equal(limitDevicePixelRatio(2,4000,2000,g),1.024);
 assert.equal(limitDevicePixelRatio(1,10000,10000,g),.2048);
 assert.equal(limitDevicePixelRatio(.65,1280,800,null),.65);
});
test('measured sustained performance permits improvement and degradation',()=>{
 const c=createAdaptiveGraphics({initialLevel:classifyDevice({}).initialLevel});
 for(let i=0;i<1500;i++)c.sample(16);assert.equal(c.status().profile,'high');
 for(let i=0;i<400;i++)c.sample(65);assert.equal(c.status().profile,'lightweight');
});
test('context instability resets quality and timing history, recovery requires evidence',()=>{
 const c=createAdaptiveGraphics({initialLevel:2});c.tick(0);c.tick(16);c.resetConservative();assert.equal(c.status().level,0);
 c.tick(100000);assert.equal(c.status().frames,1);for(let i=0;i<20;i++)c.sample(16);assert.equal(c.status().level,0);
 for(let i=0;i<1500;i++)c.sample(16);assert.equal(c.status().level,2);
});
