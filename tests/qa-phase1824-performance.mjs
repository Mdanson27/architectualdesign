// Actual Windows/browser endurance runner. Device hints are not physical RAM.
// Only complete source-ready runs may produce frame or endurance acceptance.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';
const root=path.resolve('dist'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'spaces-p1824-perf-'));
const report={status:'running',hardware:{platform:process.platform,ramBytes:os.totalmem(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,freeRamAtStart:os.freemem()},deviceEmulation:false,ready:false,cycles:[],errors:[],samples:[],events:[]};
const selected=process.env.P18_PERF_POLICY,equivalent=process.env.P18_EQUIVALENT_BATCHES==='1';
const policies=selected?[selected]:['basic','materials-limited-lights','materials-no-reflections'];
if(policies.some(p=>!['basic','materials-limited-lights','materials-no-reflections','lambert-limited-lights'].includes(p)))throw Error('Unknown policy');
const out=selected?'phase18-remediation-'+selected+(equivalent?'-equivalent':'')+'.json':'phase1824-performance-report.json',save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{try{const uri=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/architectualdesign\//,'/');const f=path.resolve(root,'.'+uri);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let chrome,ws;
try{
 save();const bin=process.env.CHROME_BIN||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
 chrome=spawn(bin,['--headless=new','--no-first-run','--disable-extensions','--remote-debugging-port=0','--window-size=800,600','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<80;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break;}catch{}await sleep(200);}if(!port)throw Error('Chrome debugging unavailable');
 const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 let next=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}if(m.method==='Runtime.consoleAPICalled'&&m.params.args[0]?.value==='[Phase 18.20]'){report.events.push({stage:m.params.args[1]?.value,detail:m.params.args[2]?.value});save();}if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 function cdp(method,params={},timeout=45000){return new Promise((resolve,reject)=>{const id=++next,t=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},timeout);pending.set(id,m=>{clearTimeout(t);m.error?reject(Error(m.error.message)):resolve(m.result);});ws.send(JSON.stringify({id,method,params}));});}
 async function evaluate(expression,timeout=45000){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},timeout);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 await cdp('Runtime.enable');await cdp('Page.enable');report.browser=await cdp('Browser.getVersion');
 const url='http://127.0.0.1:'+server.address().port+'/architectualdesign/actual-house.html?preview&qa&startup&startupProbe&recovery&scheduling';
 await cdp('Page.navigate',{url});const start=Date.now(),deadline=start+65000;
 while(Date.now()<deadline){try{const st=await evaluate("({ready:window.__AutoMindsQA?.sceneStatus()?.loaded===true,progress:document.querySelector('#progressLabel')?.textContent,error:document.querySelector('#error:not(.hidden)')?.innerText??null})",10000);report.samples.push({...st,elapsedMs:Date.now()-start});save();if(st.error)throw Error(st.error);if(st.ready){report.ready=true;break;}}catch(e){if(!String(e).includes('CDP timeout'))throw e;}await sleep(400);}
 if(!report.ready)throw Error('Integrated architecture not ready');
 report.model=await evaluate("window.__AutoMindsQA.phase1820Status()",15000);save();if(report.model.sourceLayers!==76)throw Error('Incomplete model');
 report.batch=await evaluate("window.__AutoMindsQA.phase1820BuildBatches("+equivalent+")",30000);save();if(!report.batch)throw Error('Batch preparation failed');
 for(const policy of policies){
  report.activePolicy=policy;save();const data=await evaluate("window.__AutoMindsQA.phase1824Measure("+JSON.stringify(policy)+",3)",45000);report.cycles.push(data);save();
  if(data.error||data.contextLost||data.samples.length!==3||data.samples.some(s=>!s.completed))throw Error('GPU completion gate failed for '+policy);
 }
 report.status='diagnostic-frames-completed';report.activePolicy=null;

}catch(e){report.errors.push(String(e));report.status='blocked-or-partial';process.exitCode=1;}
finally{report.freeRamAtEnd=os.freemem();save();console.log(JSON.stringify({...report,samples:report.samples.slice(-5)}));ws?.close();if(chrome?.pid){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(chrome.pid),'/T','/F'],{stdio:'ignore'});else chrome.kill();}server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:2});}catch{}}
