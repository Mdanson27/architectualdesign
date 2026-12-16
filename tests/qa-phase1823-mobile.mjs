// Actual Windows/browser endurance runner. Device hints are not physical RAM.
// Only complete source-ready runs may produce frame or endurance acceptance.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';
const root=path.resolve('dist'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'spaces-p1823-mobile-'));
const report={status:'running',hardware:{platform:process.platform,ramBytes:os.totalmem(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,freeRamAtStart:os.freemem()},deviceEmulation:true,geometryIntentionallyBlocked:true,ready:false,cycles:[],errors:[],samples:[]};
const out='phase1823-mobile-report.json',save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{try{const uri=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/architectualdesign\//,'/');if(uri.startsWith('/ifc/'))return res.writeHead(404).end();const f=path.resolve(root,'.'+uri);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let chrome,ws;
try{
 save();const bin=process.env.CHROME_BIN||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
 chrome=spawn(bin,['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--headless=new','--no-first-run','--disable-extensions','--remote-debugging-port=0','--window-size=800,600','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<80;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break;}catch{}await sleep(200);}if(!port)throw Error('Chrome debugging unavailable');
 const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 let next=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 function cdp(method,params={},timeout=45000){return new Promise((resolve,reject)=>{const id=++next,t=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},timeout);pending.set(id,m=>{clearTimeout(t);m.error?reject(Error(m.error.message)):resolve(m.result);});ws.send(JSON.stringify({id,method,params}));});}
 async function evaluate(expression,timeout=45000){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},timeout);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 await cdp('Runtime.enable');await cdp('Page.enable');report.browser=await cdp('Browser.getVersion');
 const url='http://127.0.0.1:'+server.address().port+'/architectualdesign/actual-house.html?preview&qa&graphics&recovery';
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 async function tap(id){const pos=await evaluate("(()=>{const e=document.getElementById("+JSON.stringify(id)+");e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,height:r.height}})()");check(pos.width>0&&pos.height>0,'Control invisible: '+id);await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pos.x,y:pos.y}]});await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(150);}
 const state=()=>evaluate("(()=>{const app=document.getElementById('app'),s=document.getElementById('exploreSidebar'),m=document.getElementById('mobileExploreBtn'),r=document.getElementById('phase18Restore');return {hidden:app.classList.contains('phase18-sidebar-hidden'),immersive:app.classList.contains('phase18-immersive'),expanded:s.classList.contains('mobileExpanded'),inert:s.inert,aria:m.getAttribute('aria-expanded'),restoreVisible:getComputedStyle(r).display!=='none',mode:window.__AutoMindsQA?.phase18GraphicsModeStatus?.()?.effective,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}})()");
 for(const [width,height] of [[390,844],[320,568]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await cdp('Page.navigate',{url});let ready=false;for(let i=0;i<40;i++){ready=await evaluate("!!document.getElementById('phase18Restore')&&!document.getElementById('error').classList.contains('hidden')",10000);if(ready)break;await sleep(200);}check(ready,'Expected deliberate missing-model startup error not observed');
  // Remove overlay solely to exercise installed UI in the intentionally incomplete scene.
  await evaluate("(()=>{document.getElementById('error').classList.add('hidden');document.getElementById('loading').classList.add('hidden');document.getElementById('intro').classList.add('hidden');document.getElementById('app').requestFullscreen=async()=>{throw Error('QA fullscreen fallback')};return true})()");
  let a=await state();if(a.hidden)await tap('phase18Restore');a=await state();if(!a.expanded)await tap('mobileExploreBtn');a=await state();check(a.expanded&&a.aria==='true','Explore did not expand');report.samples.push({width,height,stage:'expanded',state:a});save();check(a.scrollWidth<=width+1,'Horizontal page overflow: '+JSON.stringify(a));
  await tap('phase18Hide');a=await state();check(a.hidden&&a.inert&&a.restoreVisible,'Hide/restore state incorrect');
  await tap('mobileExploreBtn');a=await state();check(!a.hidden&&a.expanded&&!a.inert&&a.aria==='true','Expanded hidden menu failed to reopen');
  await tap('phase18Immersive');a=await state();check(a.immersive&&a.inert&&a.restoreVisible,'Immersive fallback failed');
  await tap('phase18Restore');a=await state();check(!a.immersive&&!a.inert&&a.expanded&&a.aria==='true','Immersive exit did not restore menu');
  const modes=await evaluate("(()=>{const q=window.__AutoMindsQA;const opt=[...document.getElementById('phase18GraphicsMode').options];const disabled=opt.find(o=>o.value==='360-lite').disabled;const results=['ultra-lite','balanced','high','cinematic','automatic'].map(id=>q.phase18SelectGraphicsMode(id).ok);return {disabled,results,mode:q.phase18GraphicsModeStatus().effective}})()");
  check(modes.disabled&&modes.results.every(Boolean)&&modes.mode==='automatic','Graphics control regression');
  report.cycles.push({width,height,checks:6,state:a,modes});save();
 }
 report.status='mobile-startup-controls-passed';report.ready=false;

}catch(e){report.errors.push(String(e));report.status='blocked-or-partial';process.exitCode=1;}
finally{report.freeRamAtEnd=os.freemem();save();console.log(JSON.stringify({...report,samples:report.samples.slice(-5)}));ws?.close();if(chrome?.pid){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(chrome.pid),'/T','/F'],{stdio:'ignore'});else chrome.kill();}server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:2});}catch{}}
