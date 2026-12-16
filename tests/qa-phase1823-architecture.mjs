// Actual Windows/browser endurance runner. Device hints are not physical RAM.
// Only complete source-ready runs may produce frame or endurance acceptance.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';
const root=path.resolve('dist'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'spaces-p1823-architecture-'));
const report={status:'running',hardware:{platform:process.platform,ramBytes:os.totalmem(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,freeRamAtStart:os.freemem()},deviceEmulation:false,ready:false,cycles:[],errors:[],samples:[]};
const out='phase1823-architecture-report.json',save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{try{const uri=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/architectualdesign\//,'/');const f=path.resolve(root,'.'+uri);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let chrome,ws;
try{
 save();const bin=process.env.CHROME_BIN||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
 chrome=spawn(bin,['--headless=new','--no-first-run','--disable-extensions','--remote-debugging-port=0','--window-size=800,600','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<80;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break;}catch{}await sleep(200);}if(!port)throw Error('Chrome debugging unavailable');
 const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 let next=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 function cdp(method,params={},timeout=45000){return new Promise((resolve,reject)=>{const id=++next,t=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},timeout);pending.set(id,m=>{clearTimeout(t);m.error?reject(Error(m.error.message)):resolve(m.result);});ws.send(JSON.stringify({id,method,params}));});}
 async function evaluate(expression,timeout=45000){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},timeout);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 await cdp('Runtime.enable');await cdp('Page.enable');report.browser=await cdp('Browser.getVersion');
 const url='http://127.0.0.1:'+server.address().port+'/architectualdesign/actual-house.html?preview&qa&startup&startupProbe&recovery&scheduling';
 await cdp('Page.navigate',{url});const start=Date.now(),deadline=start+65000;
 while(Date.now()<deadline){try{const st=await evaluate("({ready:window.__AutoMindsQA?.sceneStatus()?.loaded===true,progress:document.querySelector('#progressLabel')?.textContent,error:document.querySelector('#error:not(.hidden)')?.innerText??null})",10000);report.samples.push({...st,elapsedMs:Date.now()-start});save();if(st.error)throw Error(st.error);if(st.ready){report.ready=true;break;}}catch(e){if(!String(e).includes('CDP timeout'))throw e;}await sleep(400);}
 if(!report.ready)throw Error('Integrated architecture not ready');
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 report.counts=await evaluate("(()=>{const q=window.__AutoMindsQA,s=q.summary();return {loaded:s.loaded,expected:s.expected,meshes:s.meshes,doorCount:s.doorCount,activeDoorCount:s.activeDoorCount,balconies:s.balconies?.restored,confirmedOpenings:s.planCirculation?.sourceConfirmedOpenings,windowAssemblies:s.windows?.windowAssemblies,bedrooms:q.bedroomReport().length}})()",20000);save();
 const c=report.counts;check(c.loaded===76&&c.expected===76&&c.doorCount===29&&c.activeDoorCount===25&&c.balconies===3&&c.confirmedOpenings===3&&c.windowAssemblies>=20&&c.bedrooms===5,'Architecture count gate failed');
 report.openPlan=await evaluate('window.__AutoMindsQA.checkOpenPlanAccess()',20000);save();const o=report.openPlan;check(o.ready&&o.openConcept&&o.internalPlanDoors===0&&o.planBays.length===3&&o.planBays.every(p=>p.verified&&p.sourceWallMeshes>0)&&o.maidInteriorDoorRemoved&&o.sittingDiningDoorRemoved&&o.maidExteriorDoorPreserved&&o.maidWallCollision&&o.maidSealCrossesTestSegment&&o.originalIFCUnmodified,'Open plan or maid access failed');
 report.master=await evaluate('window.__AutoMindsQA.masterSuiteRevision()',25000);save();const m=report.master;check(m.open&&m.sourceRetained&&m.aperture&&m.closetId===13&&m.front?.ok&&m.back?.ok&&m.tv&&m.chair&&Math.abs(m.bed[0]-m.tv[0])<=.03&&m.chair[0]-m.bed[0]>=1.8,'Master suite failed');
 report.routes=await evaluate("(()=>{const r=window.__AutoMindsQA.checkPlanCirculation();return {passed:r.passed,total:r.total,routes:r.routes?.map(x=>({id:x.id,ok:x.ok,reason:x.reason}))}})()",30000);save();check(report.routes.passed===5&&report.routes.total===5,'Route gate failed');
 report.status='integrated-cpu-architectural-checks-passed';

}catch(e){report.errors.push(String(e));report.status='blocked-or-partial';process.exitCode=1;}
finally{report.freeRamAtEnd=os.freemem();save();console.log(JSON.stringify({...report,samples:report.samples.slice(-5)}));ws?.close();if(chrome?.pid){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(chrome.pid),'/T','/F'],{stdio:'ignore'});else chrome.kill();}server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:2});}catch{}}
