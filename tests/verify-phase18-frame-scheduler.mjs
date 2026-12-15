import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameScheduler} from '../src/phase2/phase18-frame-scheduler.js';
function harness(opts={}){
 let t=0,id=0;const pending=new Map(),frames=[];let idle=0,active=false,level=0;
 const scheduler=createFrameScheduler({request:cb=>{pending.set(++id,cb);return id;},cancel:id=>pending.delete(id),now:()=>t,profile:()=>level,frame:f=>{frames.push(f);return active;},onIdle:()=>idle++,...opts});
 function step(ms=1000/60){t+=ms;const callbacks=[...pending.values()];pending.clear();for(const cb of callbacks)cb(t);assert(pending.size<=1);}
 function advance(n,ms){for(let i=0;i<n;i++)step(ms);}
 return {scheduler,pending,frames,step,advance,setActive:v=>active=v,setLevel:v=>level=v,idles:()=>idle};
}
test('stationary viewer goes completely idle and wakes once for multiple invalidations',()=>{const h=harness();h.scheduler.setPaused(false);h.advance(60);assert.equal(h.pending.size,0);const n=h.frames.length;assert(n>0&&n<15);h.advance(60);assert.equal(h.frames.length,n);h.scheduler.invalidate();h.scheduler.invalidate();assert.equal(h.pending.size,1);h.advance(60);assert(h.frames.length>n);assert.equal(h.pending.size,0);});
test('continuous activity follows 30/45/60 targets on 60Hz display',()=>{for(const [level,expected] of [[0,30],[1,45],[2,60]]){const h=harness();h.setLevel(level);h.setActive(true);h.scheduler.setPaused(false);h.advance(600);assert(Math.abs(h.frames.length-expected*10)<=2);assert.equal(h.scheduler.status().targetFps,expected);assert(h.frames.every(f=>f.dt<=.06));assert(h.frames.every(f=>f.measure===(level===2)));}});
test('hidden or context-lost state cancels work, resumes with bounded first delta',()=>{const h=harness();h.setActive(true);h.scheduler.setPaused(false);h.advance(10);h.scheduler.setPaused(true);const n=h.frames.length;h.scheduler.invalidate();h.advance(1000);assert.equal(h.frames.length,n);assert.equal(h.pending.size,0);h.scheduler.setPaused(false);h.step();assert.equal(h.frames.at(-1).dt,1/60);h.scheduler.dispose();h.advance(30);assert.equal(h.pending.size,0);assert(h.scheduler.status().disposed);});
test('only active high cadence probe frames are offered for adaptive quality',()=>{const h=harness({probeEveryMs:2000,probeDurationMs:700});h.setActive(true);h.scheduler.setPaused(false);h.advance(240);assert(h.frames.some(f=>f.measure));assert(h.frames.some(f=>!f.measure));assert(h.scheduler.status().probeFrames>0);h.setActive(false);h.advance(60);assert.equal(h.pending.size,0);h.scheduler.invalidate();h.step();assert.equal(h.frames.at(-1).measure,false);});
test('invalidation inside a frame queues one followup and does not disappear',()=>{let n=0,h;h=harness({idleTailMs:0,frame:()=>{n++;if(n===1)h.scheduler.invalidate(0);return false;}});h.scheduler.setPaused(false);h.advance(12);assert.equal(n,2);assert.equal(h.pending.size,0);});
test('reduced target never includes hidden idle duration in simulation delta',()=>{const h=harness();h.scheduler.setPaused(false);h.advance(60);h.advance(600,1000);h.scheduler.invalidate();h.step();assert.equal(h.frames.at(-1).dt,1/60);});
