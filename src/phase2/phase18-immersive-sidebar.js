// Phase 18.19: UI-only controls; no access to camera, renderer or geometry.
const STORAGE_KEY='autominds-spaces.sidebar-hidden.v1';
const CSS=`
.phase18-sidebar-actions{display:flex;gap:6px;align-items:center;flex-shrink:0}
.phase18-sidebar-actions button,#phase18Restore{
 background:#122d32;color:#f5dfbd;border:1px solid #a8c4b4;border-radius:6px;
 min-height:44px;padding:7px 10px;font:700 11px "DM Sans",sans-serif;cursor:pointer;
}
.phase18-sidebar-actions button:focus-visible,#phase18Restore:focus-visible{
 outline:2px solid #efc28e;outline-offset:2px
}
#phase18Restore{position:absolute;z-index:21;left:23px;top:95px;display:none}
#app.phase18-sidebar-hidden #exploreSidebar{display:none!important}
#app.phase18-sidebar-hidden #phase18Restore,#app.phase18-immersive #phase18Restore{display:block}
#app.phase18-immersive :is(.header,.sidebar,.hud,.sceneTag,.vignette,.crosshair,.touchLook,.toast,.bedroomPanel,.mapPanel,.renderPanel,.drawingPanel){display:none!important}
#app.phase18-immersive #phase18Restore{top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left))}
#app.phase18-immersive #doorInteract{bottom:12px}
@media(max-width:680px){
 #phase18Restore{top:75px;left:8px}
 .phase18-sidebar-actions{order:-1}
 #exploreSidebar:not(.mobileExpanded):not(.stage2Expanded){max-height:132px}
 .phase18-sidebar-actions button{flex:1;min-width:0}
 #app.phase18-immersive #phase18Restore{min-height:44px}
 #app.phase18-sidebar-hidden .touchJoystick{bottom:90px}
 #app.phase18-sidebar-hidden .touchLook{bottom:140px}
 #app.phase18-immersive .touchJoystick{bottom:24px}
 #app.phase18-immersive #doorInteract{bottom:150px}
}
`;
export function installImmersiveSidebar({app,sidebar,mobileButton,doc=document,win=window}){
 const style=doc.createElement('style');style.textContent=CSS;doc.head.append(style);
 const controls=doc.createElement('div');controls.className='phase18-sidebar-actions';
 function button(id,label,description){
  const el=doc.createElement('button');el.type='button';el.id=id;el.textContent=label;el.title=description;el.setAttribute('aria-label',description);return el;
 }
 const hide=button('phase18Hide','− Hide menu','Hide house navigation (M)');
 const immersive=button('phase18Immersive','⛶ Immersive','Enter immersive viewing');
 const restore=button('phase18Restore','☰ Show menu','Restore house navigation (M)');
 hide.setAttribute('aria-controls',sidebar.id);restore.setAttribute('aria-controls',sidebar.id);
 immersive.setAttribute('aria-pressed','false');
 controls.append(hide,immersive);sidebar.prepend(controls);app.append(restore);
 let hidden=false,immersed=false,ownedFullscreen=false,fullscreenPending=false;
 try{hidden=win.localStorage.getItem(STORAGE_KEY)==='true';}catch{}
 function apply(){
  app.classList.toggle('phase18-sidebar-hidden',hidden);
  app.classList.toggle('phase18-immersive',immersed);
  sidebar.inert=hidden||immersed;
  restore.setAttribute('aria-expanded',String(!hidden&&!immersed));
  restore.textContent=immersed?'☰ Exit immersive':'☰ Show menu';
  restore.setAttribute('aria-label',immersed?'Exit immersive viewing (Escape or M)':'Restore house navigation (M)');
  restore.title=restore.getAttribute('aria-label');
  immersive.setAttribute('aria-pressed',String(immersed));
  mobileButton?.setAttribute('aria-expanded',String(!hidden&&!immersed&&sidebar.classList.contains('mobileExpanded')));
 }
 function setHidden(value,{focus=true,expandMobile=true}={}){
  hidden=Boolean(value);
  try{win.localStorage.setItem(STORAGE_KEY,String(hidden));}catch{}
  if(!hidden&&expandMobile&&win.matchMedia('(max-width:680px)').matches){
   sidebar.classList.add('mobileExpanded');
   mobileButton?.setAttribute('aria-expanded','true');
  }
  apply();
  if(focus)(hidden?restore:hide).focus({preventScroll:true});
 }
 function exitImmersive({focus=true,exitFullscreen=true}={}){
  if(!immersed)return;
  immersed=false;apply();
  const shouldExit=ownedFullscreen&&exitFullscreen&&doc.fullscreenElement===app;
  ownedFullscreen=false;
  if(shouldExit){try{Promise.resolve(doc.exitFullscreen?.()).catch(()=>{});}catch{}}
  if(focus)(hidden?restore:immersive).focus({preventScroll:true});
 }
 async function enterImmersive(){
  if(immersed||fullscreenPending)return;
  immersed=true;apply();restore.focus({preventScroll:true});
  if(doc.fullscreenElement||!app.requestFullscreen)return;
  fullscreenPending=true;
  try{
   await app.requestFullscreen();
   ownedFullscreen=doc.fullscreenElement===app;
   if(!immersed&&ownedFullscreen){ownedFullscreen=false;await doc.exitFullscreen?.();}
  }catch{/* CSS immersive mode remains available on unsupported browsers. */}
  finally{fullscreenPending=false;}
 }
 function toggle(){
  if(immersed){exitImmersive();return;}
  setHidden(!hidden);
 }
 hide.addEventListener('click',()=>setHidden(true));
 immersive.addEventListener('click',enterImmersive);
 restore.addEventListener('click',toggle);
 doc.addEventListener('fullscreenchange',()=>{
  if(ownedFullscreen&&doc.fullscreenElement!==app){ownedFullscreen=false;exitImmersive({exitFullscreen:false});}
 });
 // Existing mobile Explore handler runs after this capture listener.
 mobileButton?.addEventListener('click',()=>{
  if(hidden){
   // The existing bubble handler toggles this class. Start collapsed so
   // revealing an already-expanded hidden menu cannot immediately close it.
   sidebar.classList.remove('mobileExpanded');
   setHidden(false,{focus:false,expandMobile:false});
  }
 },true);
 apply();
 return {toggle,exitImmersive,isImmersive:()=>immersed,isHidden:()=>hidden,
  revealForStudio:()=>{if(hidden)setHidden(false,{focus:false,expandMobile:false});}};
}
