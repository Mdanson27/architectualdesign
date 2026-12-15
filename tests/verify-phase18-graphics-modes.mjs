import test from 'node:test';
import assert from 'node:assert/strict';
import {createGraphicsModes,VIEW_MODES,GRAPHICS_STORAGE_KEY,modePixelRatio,modeStartupTexture,installGraphicsModeControls} from '../src/phase2/phase18-graphics-modes.js';
import {createFrameScheduler} from '../src/phase2/phase18-frame-scheduler.js';
const storage=initial=>{const data=new Map(initial?[[GRAPHICS_STORAGE_KEY,initial]]:[]);return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
const gpu={maxTextureSize:4096,maxRenderbufferSize:4096,maxViewportDimensions:[4096,4096]};
test('six named modes, automatic starts with measured level, unavailable fallback cannot be selected',()=>{
 assert.deepEqual(VIEW_MODES.map(m=>m.id),['automatic','360-lite','ultra-lite','balanced','high','cinematic']);
 let level=0;const c=createGraphicsModes({autoLevel:()=>level});assert.equal(c.status().effective,'automatic');assert.equal(c.status().level,0);level=2;assert.equal(c.status().level,2);assert(!c.select('360-lite').ok);assert(!c.select('unknown').ok);assert.equal(c.status().effective,'automatic');
});
test('manual modes override adaptive level, persist and reset',()=>{
 const store=storage(),c=createGraphicsModes({storage:store,autoLevel:()=>2});
 for(const [id,level] of [['ultra-lite',0],['balanced',1],['high',2],['cinematic',2]]){assert(c.select(id).ok);assert.equal(c.status().level,level);assert.equal(store.getItem(GRAPHICS_STORAGE_KEY),id);assert(!c.status().automatic);}
 assert.equal(createGraphicsModes({storage:store}).status().effective,'cinematic');assert(c.reset().ok);assert.equal(store.getItem(GRAPHICS_STORAGE_KEY),'automatic');
 assert.equal(createGraphicsModes({storage:storage('360-lite')}).status().effective,'automatic');
 assert.equal(createGraphicsModes({storage:{getItem(){throw Error('denied')}}}).status().effective,'automatic');
});
test('manual quality resolution and startup textures remain within device limits',()=>{
 const dpr=2,w=1280,h=800,ids=['ultra-lite','balanced','high','cinematic'];
 const ratios=ids.map(id=>modePixelRatio(id,dpr,w,h,gpu));
 assert(ratios.every((v,i)=>i===0||v>ratios[i-1]));assert(ratios[0]<=.5);assert(ratios[3]<=1.75);
 for(const id of ids){const ratio=modePixelRatio(id,3,8000,4000,gpu);assert(ratio*8000<=4096);}
 assert.deepEqual(ids.map(id=>modeStartupTexture(id,256,gpu)),[128,256,512,512]);assert.equal(modeStartupTexture('cinematic',512,{maxTextureSize:256}),256);
});
test('slow manual mode warns without switching, context recovery overrides only effective preference',()=>{
 const store=storage('high'),c=createGraphicsModes({storage:store,device:()=>({tier:'conservative'})});
 assert(c.status().deviceWarning);for(let i=0;i<80;i++)c.sample(70);assert(c.status().notice.includes('struggling'));assert.equal(c.status().effective,'high');c.recover('context-restored');assert.equal(c.status().effective,'ultra-lite');assert.equal(c.status().preference,'high');assert.equal(store.getItem(GRAPHICS_STORAGE_KEY),'high');assert.equal(c.status().recovery,'context-restored');assert(c.select('balanced').ok);assert.equal(c.status().recovery,null);
});
test('unsupported device recommends 360 Lite but no fake panorama is available',()=>{
 const c=createGraphicsModes({device:()=>({unsupported:true})});assert.equal(c.status().recommended,'360-lite');assert.equal(c.status().panoramaAvailable,false);assert(!c.select('high').ok);
});
test('manual mode never runs automatic high cadence probes',()=>{
 let now=0,id=0;const pending=new Map();const c=createGraphicsModes();c.select('ultra-lite');const s=createFrameScheduler({request:cb=>{pending.set(++id,cb);return id;},cancel:i=>pending.delete(i),now:()=>now,frame:()=>true,profile:()=>c.status().level,allowProbe:()=>c.status().automatic,probeEveryMs:1000,probeDurationMs:700});
 s.setPaused(false);for(let i=0;i<180;i++){now+=1000/60;const callbacks=[...pending.values()];pending.clear();callbacks.forEach(cb=>cb(now));}assert.equal(s.status().targetFps,30);assert.equal(s.status().probeFrames,0);assert(Math.abs(s.status().frames-90)<=1);
});
test('graphics control shows all modes, disabled 360 Lite, manual selection and reset',()=>{
 function el(tag){return {tag,children:[],listeners:{},append(...xs){this.children.push(...xs);},setAttribute(){},addEventListener(name,cb){this.listeners[name]=cb;}};}
 const doc={createElement:el},host=el('aside'),c=createGraphicsModes();let changes=0;const ui=installGraphicsModeControls({host,controller:c,doc,onSelect:()=>changes++});
 const section=host.children[0],select=section.children[1],reset=section.children[4];assert.equal(select.children.length,6);assert(select.children[1].disabled);assert(reset.disabled);
 select.value='high';select.listeners.change();assert.equal(c.status().effective,'high');assert.equal(changes,1);assert(!reset.disabled);reset.listeners.click();assert.equal(c.status().effective,'automatic');assert.equal(changes,2);ui.update();assert(reset.disabled);
});
