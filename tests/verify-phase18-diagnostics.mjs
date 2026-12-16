import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhase18Diagnostics,estimateSceneResources,summarizeSamples} from '../src/phase2/phase18-diagnostics.js';
test('disabled returns null without accessing browser objects',()=>{const poison=new Proxy({},{get(){throw Error('unexpected access')}});assert.equal(createPhase18Diagnostics({enabled:false,win:poison,doc:poison}),null)});
test('frame statistics use nearest rank and reject invalid values',()=>{const s=summarizeSamples([1,2,3,4,100,200,NaN,-1]);assert.equal(s.count,6);assert.equal(s.medianMs,3);assert.equal(s.p95Ms,200);assert.equal(s.over50ms,2);assert.equal(s.over100ms,1);assert.equal(summarizeSamples([]).meanMs,null)});
test('backing buffers, shared textures, source geometry and compressed bytes deduplicate',()=>{
 const backing=new ArrayBuffer(120),a={array:new Float32Array(backing,0,12)},b={data:{array:new Float32Array(backing,48,12)}};
 const g={attributes:{position:a,normal:b}},t={isTexture:true,image:{width:4,height:4},generateMipmaps:true};
 const c={isTexture:true,isCompressedTexture:true,mipmaps:[{data:new Uint8Array(16)},{data:new Uint8Array(8)}]};
 const unknown={isTexture:true,isRenderTargetTexture:true,image:{width:4,height:4}};
 const m={map:t,normalMap:c,other:unknown};const mesh={geometry:g,material:m};
 const result=estimateSceneResources({traverse:fn=>{fn(mesh);fn(mesh);}},[{mesh}]);
 assert.equal(result.geometryCount,1);assert.equal(result.sourceGeometryBufferBytes,120);assert.equal(result.referencedGeometryBufferBytes,120);
 assert.equal(result.rgba8TextureEquivalentBytes,84);assert.equal(result.compressedTexturePayloadBytes,24);assert.equal(result.unknownTextures,1);
 assert.equal(result.estimatedGeometryAndTextureBytes,228);assert.equal(result.actualGpuBytes,null);
});
test('pending layer lifecycle, bounded samples, frame suspension and readiness',()=>{
 let t=0;const d=createPhase18Diagnostics({enabled:true,now:()=>t,win:null,doc:null,logger:{}});
 d.startLayer('A');t=10;d.startLayer('B');t=20;d.finishLayer('A',true);t=30;d.finishLayer('B',false);
 d.ready();d.ready();d.frame();t=50;d.frame();d.suspend();t=5000;d.frame();t=5020;d.frame();
 for(let i=0;i<300;i++)d.sample('collision',i);
 const s=d.snapshot();assert.equal(s.readyAtMs,30);assert.equal(s.firstFrameAtMs,30);assert.equal(s.frames.count,2);assert.equal(s.fps,50);assert.equal(s.collisionCpu.count,240);assert.equal(s.layerLoads.failed,1);assert.equal(s.layerLoads.finished,1);assert.deepEqual(s.layerLoads.pending,[]);
 d.dispose();assert.equal(d.active,false);
});
test('resource scans are explicit and separate from cheap snapshots',()=>{
 const d=createPhase18Diagnostics({enabled:true,win:null,doc:null,logger:{}});let calls=0;
 d.bindRuntime(()=>({floor:'ground'}),()=>({bytes:++calls}));assert.equal(d.snapshot().resources,null);assert.equal(calls,0);
 d.refreshResources();assert.equal(d.snapshot().resources.bytes,1);d.snapshot();assert.equal(calls,1);d.dispose();
});
test('context loss and restoration listeners are removed on close',()=>{
 const handlers=new Map(),c={addEventListener:(k,v)=>handlers.set(k,v),removeEventListener:k=>handlers.delete(k)};
 const d=createPhase18Diagnostics({enabled:true,win:null,doc:null,logger:{}});d.bindCanvas(c);
 handlers.get('webglcontextlost')();handlers.get('webglcontextrestored')();assert.equal(d.snapshot().contextLosses,1);assert.equal(d.snapshot().contextRestores,1);d.dispose();assert.equal(handlers.size,0);
});
