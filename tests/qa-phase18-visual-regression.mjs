// Bounded browser visual gate. No screenshots are accepted before complete
// integrated-model readiness. 360 Lite is blocked if genuine captures are absent.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';
const root=path.resolve('dist'),report={status:'running',ready:false,views:[],errors:[],lite:'not-tested'},out='phase18-visual-regression.json';
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{try{const uri=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/architectualdesign\//,'/');const f=path.resolve(root,'.'+uri);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'spaces-p18-regression-'));let chrome,ws;
try{
 save();const bin=process.env.CHROME_BIN||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
 chrome=spawn(bin,['--headless=new','--no-first-run','--disable-extensions','--remote-debugging-port=0','--window-size=900,650','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<80;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break;}catch{}await sleep(200);}if(!port)throw Error('Chrome debugging unavailable');
 const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 let next=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 function cdp(method,params={},timeout=30000){return new Promise((resolve,reject)=>{const id=++next,t=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},timeout);pending.set(id,m=>{clearTimeout(t);m.error?reject(Error(m.error.message)):resolve(m.result);});ws.send(JSON.stringify({id,method,params}));});}
 async function evaluate(expression,timeout=30000){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},timeout);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 await cdp('Runtime.enable');await cdp('Page.enable');const url='http://127.0.0.1:'+server.address().port+'/architectualdesign/actual-house.html?preview&qa&graphics&recovery&diagnostics';
 await cdp('Page.navigate',{url});const deadline=Date.now()+60000;
 while(Date.now()<deadline){report.lastReadiness=await evaluate("({ready:window.__AutoMindsQA?.sceneStatus()?.loaded===true,progress:document.querySelector('#progressLabel')?.textContent,error:document.querySelector('#error:not(.hidden)')?.innerText??null})",30000);save();if(report.lastReadiness.error)throw Error(report.lastReadiness.error);if(report.lastReadiness.ready){report.ready=true;break;}await sleep(500);}
 if(!report.ready)throw Error('Integrated scene readiness not observed');
 report.summary=await evaluate("(()=>{const q=window.__AutoMindsQA,s=q.summary();return {loaded:s.loaded,expected:s.expected,activeDoors:s.activeDoorCount,scene:q.sceneStatus()}})()");save();
 if(report.summary.loaded!==76||report.summary.expected!==76||report.summary.activeDoors!==25)throw Error('Architectural count gate failed');
 fs.mkdirSync('phase18-visual-regression',{recursive:true});
 for(const mode of ['automatic','ultra-lite','balanced','high','cinematic'])for(const [floor,night] of [['all',false],['all',true],['ground',false],['first',false]]){
  const info=await evaluate("(()=>{const q=window.__AutoMindsQA;const r=q.phase18SelectGraphicsMode("+JSON.stringify(mode)+");if(!r.ok)throw Error('Mode unavailable');document.querySelector('[data-floor="+floor+"]').click();if((document.querySelector('#lightBtn').getAttribute('aria-pressed')==='true')!=="+night+")document.querySelector('#lightBtn').click();return q.phase18GraphicsModeStatus()})()");
  await sleep(400);const png=Buffer.from((await cdp('Page.captureScreenshot',{format:'png'},45000)).data,'base64');
  if(png.length<5000||png.toString('ascii',1,4)!=='PNG')throw Error('Invalid screenshot');
  const name=mode+'-'+floor+'-'+(night?'night':'day')+'.png';fs.writeFileSync(path.join('phase18-visual-regression',name),png);report.views.push({mode,floor,night,name,bytes:png.length,info});save();
 }
 report.lite=fs.existsSync(path.join(root,'phase18-panoramas/manifest.json'))?'capture-catalog-present-review-required':'blocked-no-genuine-captures';
 report.status='screenshots-produced-human-review-required';
}catch(e){report.errors.push(String(e));report.status='blocked-or-partial';process.exitCode=1;}
finally{save();console.log(JSON.stringify(report));ws?.close();if(chrome?.pid){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(chrome.pid),'/T','/F'],{stdio:'ignore'});else chrome.kill();}server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:2});}catch{}}
