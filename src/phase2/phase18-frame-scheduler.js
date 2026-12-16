// Single pending animation callback. Idle/hidden sessions do not poll.
// The caller owns simulation and returns true only while activity remains.
export function createFrameScheduler({request=cb=>requestAnimationFrame(cb),cancel=id=>cancelAnimationFrame(id),now=()=>performance.now(),frame,profile=()=>0,allowProbe=()=>true,onIdle=()=>{},idleTailMs=250,probeEveryMs=20000,probeDurationMs=7000}={}){
 let pending=null,running=false,paused=true,dirty=false,disposed=false,last=null,nextDue=null,previousTarget=null,activeSince=null,holdUntil=0,probe=false;
 const stats={callbacks:0,frames:0,throttled:0,wakes:0,sleeps:0,probeFrames:0,targetFps:30,active:false};
 function queue(){if(!disposed&&!paused&&!running&&pending===null){pending=request(t=>{pending=null;tick(t);});}}
 function sleep(){last=null;nextDue=null;previousTarget=null;activeSince=null;probe=false;stats.active=false;stats.sleeps++;onIdle();}
 function invalidate(holdMs=idleTailMs){if(disposed||paused)return;dirty=true;holdUntil=Math.max(holdUntil,now()+Math.max(0,holdMs));if(!stats.active){stats.wakes++;stats.active=true;}queue();}
 function tick(t){
  if(disposed||paused)return;running=true;stats.callbacks++;
  try{
   if(activeSince===null)activeSince=t;
   const elapsed=Math.max(0,t-activeSince),level=profile(),p=elapsed%probeEveryMs;
   probe=allowProbe()&&level<2&&elapsed>=probeEveryMs-probeDurationMs&&p>=probeEveryMs-probeDurationMs;
   const target=probe||level>=2?60:level===1?45:30;stats.targetFps=target;
   // Allow one millisecond of timestamp jitter at a 60 Hz display.
   if(previousTarget!==target){nextDue=null;previousTarget=target;}
   if(nextDue!==null&&t<nextDue-1){stats.throttled++;return;}
   const interval=1000/target;nextDue=nextDue===null?t+interval:Math.max(nextDue+interval,t+interval-interval*.75);
   const dt=last===null?1/60:Math.min(.06,Math.max(0,(t-last)/1000));last=t;
   const invalidated=dirty;dirty=false;stats.frames++;if(probe)stats.probeFrames++;
   const keep=frame({time:t,dt,targetFps:target,measure:target===60,invalidated});
   if(!keep&&!dirty&&t>=holdUntil)sleep();
  }finally{running=false;if(stats.active||dirty)queue();}
 }
 function setPaused(value){const next=!!value;if(paused===next)return;paused=next;
  if(paused){if(pending!==null){cancel(pending);pending=null;}dirty=false;holdUntil=0;sleep();}
  else invalidate();
 }
 function dispose(){if(disposed)return;disposed=true;paused=true;if(pending!==null)cancel(pending);pending=null;dirty=false;holdUntil=0;sleep();}
 return {invalidate,setPaused,dispose,status:()=>({...stats,paused,pending:pending!==null,disposed,probe,policy:'30/45/60 fps targets; periodic uncapped-quality probe during continuous activity'})};
}
