import test from 'node:test';
import assert from 'node:assert/strict';
import {installImmersiveSidebar} from '../src/phase2/phase18-immersive-sidebar.js';
class Element {
 constructor(){this.classList={values:new Set(),toggle:(name,on)=>{on?this.classList.values.add(name):this.classList.values.delete(name);return on},add:name=>this.classList.values.add(name),remove:name=>this.classList.values.delete(name),contains:name=>this.classList.values.has(name)};this.children=[];this.attrs={};this.listeners={};this.inert=false;}
 append(...nodes){this.children.push(...nodes)}
 prepend(...nodes){this.children.unshift(...nodes)}
 setAttribute(k,v){this.attrs[k]=v}
 getAttribute(k){return this.attrs[k]}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
 async emit(k){for(const fn of this.listeners[k]??[])await fn()}
 focus(){this.focused=true}
}
function fixture({stored=false,mobile=false,fullscreen='unsupported'}={}){
 const app=new Element(),sidebar=new Element(),mobileButton=new Element(),doc=new Element();
 sidebar.id='exploreSidebar';doc.head=new Element();doc.createElement=()=>new Element();
 doc.fullscreenElement=null;
 const storage=new Map([['autominds-spaces.sidebar-hidden.v1',String(stored)]]);
 const win={matchMedia:()=>({matches:mobile}),localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 if(fullscreen==='supported'){app.requestFullscreen=async()=>{doc.fullscreenElement=app;await doc.emit('fullscreenchange')};doc.exitFullscreen=async()=>{doc.fullscreenElement=null;await doc.emit('fullscreenchange')};}
 if(fullscreen==='rejected')app.requestFullscreen=async()=>{throw Error('denied')};
 const controller=installImmersiveSidebar({app,sidebar,mobileButton,doc,win});
 const [hide,immersive]=sidebar.children[0].children;
 const restore=app.children[0];
 return {app,sidebar,mobileButton,doc,storage,controller,hide,immersive,restore};
}
test('hide, persist, restore and focus without touching viewer',async()=>{
 const f=fixture();await f.hide.emit('click');assert.equal(f.sidebar.inert,true);
 assert.equal(f.app.classList.contains('phase18-sidebar-hidden'),true);
 assert.equal(f.storage.get('autominds-spaces.sidebar-hidden.v1'),'true');assert.equal(f.restore.focused,true);
 await f.restore.emit('click');assert.equal(f.sidebar.inert,false);
 assert.equal(f.restore.getAttribute('aria-expanded'),'true');assert.equal(f.hide.focused,true);
});
test('stored sidebar preference and mobile restore expand navigation',async()=>{
 const f=fixture({stored:true,mobile:true});assert.equal(f.controller.isHidden(),true);
 await f.restore.emit('click');assert.equal(f.sidebar.classList.contains('mobileExpanded'),true);
 assert.equal(f.mobileButton.getAttribute('aria-expanded'),'true');
});
test('mobile header reopens a hidden sidebar for the existing handler',async()=>{
 const f=fixture({stored:true,mobile:true});await f.mobileButton.emit('click');
 assert.equal(f.controller.isHidden(),false);assert.equal(f.sidebar.inert,false);
});
test('immersive fallback remains usable after fullscreen rejection',async()=>{
 const f=fixture({fullscreen:'rejected'});await f.immersive.emit('click');
 assert.equal(f.controller.isImmersive(),true);assert.equal(f.sidebar.inert,true);
 assert.equal(f.restore.textContent,'☰ Exit immersive');f.controller.exitImmersive();
 assert.equal(f.controller.isImmersive(),false);assert.equal(f.sidebar.inert,false);
});
test('native fullscreen enters and exits without losing preference',async()=>{
 const f=fixture({fullscreen:'supported'});await f.immersive.emit('click');
 assert.equal(f.doc.fullscreenElement,f.app);await f.restore.emit('click');
 assert.equal(f.doc.fullscreenElement,null);assert.equal(f.controller.isImmersive(),false);
 assert.equal(f.storage.get('autominds-spaces.sidebar-hidden.v1'),'false');
});
test('browser-initiated fullscreen exit restores sidebar',async()=>{
 const f=fixture({fullscreen:'supported'});await f.immersive.emit('click');
 f.doc.fullscreenElement=null;await f.doc.emit('fullscreenchange');
 assert.equal(f.controller.isImmersive(),false);assert.equal(f.sidebar.inert,false);
});
test('keyboard toggle API exits immersive instead of altering sidebar preference',async()=>{
 const f=fixture();await f.immersive.emit('click');f.controller.toggle();
 assert.equal(f.controller.isImmersive(),false);assert.equal(f.controller.isHidden(),false);
});

test('mobile header opens previously expanded hidden menu instead of collapsing it',async()=>{
 const f=fixture({mobile:true});f.sidebar.classList.add('mobileExpanded');await f.hide.emit('click');assert.equal(f.mobileButton.getAttribute('aria-expanded'),'false');
 // Reproduce the actual-house bubble listener following the capture listener.
 f.mobileButton.addEventListener('click',()=>{const expanded=!f.sidebar.classList.contains('mobileExpanded');f.sidebar.classList.toggle('mobileExpanded',expanded);f.mobileButton.setAttribute('aria-expanded',String(expanded));});
 await f.mobileButton.emit('click');assert.equal(f.controller.isHidden(),false);assert.equal(f.sidebar.classList.contains('mobileExpanded'),true);assert.equal(f.mobileButton.getAttribute('aria-expanded'),'true');
});
test('immersive exit synchronizes mobile expanded state with visible navigation',async()=>{
 const f=fixture({mobile:true});f.sidebar.classList.add('mobileExpanded');await f.immersive.emit('click');assert.equal(f.mobileButton.getAttribute('aria-expanded'),'false');f.controller.exitImmersive();assert.equal(f.sidebar.classList.contains('mobileExpanded'),true);assert.equal(f.mobileButton.getAttribute('aria-expanded'),'true');
});
