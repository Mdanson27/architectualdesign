import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {spawn} from 'node:child_process';

const root=path.resolve('dist');
const port=5188,debugPort=22000+(process.pid%15000);
const contentTypes={'.html':'text/html','.js':'application/javascript','.json':'application/json',
 '.css':'text/css','.ktx2':'image/ktx2','.wasm':'application/wasm','.gz':'application/gzip','.glb':'model/gltf-binary','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const server=http.createServer((req,res)=>{
 try{
  let pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  pathname=pathname.replace(/^\/architectualdesign\/?/,'/');
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if(fs.statSync(file).isDirectory())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':contentTypes[path.extname(file)]??'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(port,'127.0.0.1',r));
const url='http://127.0.0.1:'+port+'/architectualdesign/actual-house.html?preview&qa';
const chromeBin=process.env.CHROME_BIN || (process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
const chrome=spawn(chromeBin,[
 '--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run',
 '--disable-background-networking','--disable-extensions','--disable-background-timer-throttling',
 '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
 '--window-size=1280,800','--remote-debugging-port='+debugPort,
 '--user-data-dir='+path.join(os.tmpdir(),'autominds-chrome-'+process.pid),url
],{stdio:['ignore','ignore','pipe']});
const stderr=[];
chrome.on('error',error=>stderr.push(String(error)));
chrome.stderr.on('data',data=>{if(stderr.length<18)stderr.push(String(data).slice(0,1200));});
let ws;
const pending=new Map();let idCounter=0;const exceptions=[];
function cdp(method,params={},timeout=90000){
 return new Promise((resolve,reject)=>{
  const id=++idCounter;
  const t=setTimeout(()=>{pending.delete(id);reject(Error('Chrome DevTools timeout: '+method));},timeout);
  pending.set(id,msg=>{clearTimeout(t);resolve(msg);});
  ws.send(JSON.stringify({id,method,params}));
 });
}
// Full-scene GPU audits submit multiple real WebGL frames, including planar
// reflection work, on CI's software GPU. Keep interactive probes at 90s;
// give these bounded heavy operations a separate 300s response budget.
// This does not alter geometry, draw-call parity, or screenshot assertions.
const FULL_SCENE_AUDIT_TIMEOUT_MS=300000;
async function evaluate(expr,timeout=90000){
 let msg;
 try{msg=await cdp('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true},timeout);}
 catch(error){throw Error('Browser evaluation failed for '+expr.slice(0,240)+': '+error.message,{cause:error});}
 if(msg.result?.exceptionDetails)throw Error('Browser evaluation: '+msg.result.exceptionDetails.text);
 return msg.result?.result?.value;
}
async function captureCanvasPng(){
 const data=await evaluate('window.__AutoMindsQA.captureStage9CanvasFrame()',240000);
 if(typeof data!=='string'||!data.startsWith('data:image/png;base64,'))
  throw Error('Browser did not return PNG WebGL render');
 const buf=Buffer.from(data.slice('data:image/png;base64,'.length),'base64');
 if(buf.length<5000||buf.toString('ascii',1,4)!=='PNG')
  throw Error('Browser WebGL canvas capture invalid: '+buf.length);
 return buf;
}
const outputFile='analysis/phase19-visuals/review.json';
fs.mkdirSync('analysis/phase19-visuals',{recursive:true});
let report={url,status:'started',exceptions};
try{
 let target;
 for(let i=0;i<80;i++){
  try{
   const list=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list',{signal:AbortSignal.timeout(2000)})).json();
   target=list.find(x=>x.type==='page'&&x.url.includes('actual-house'));
   if(target)break;
  }catch{}
  await sleep(350);
 }
 if(!target)throw Error('Headless Chrome target unavailable: '+stderr.join('|'));
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{
  try{
   const msg=JSON.parse(e.data);
   if(msg.id&&pending.has(msg.id)){pending.get(msg.id)(msg);pending.delete(msg.id);}
   if(msg.method==='Runtime.exceptionThrown')
    exceptions.push(msg.params?.exceptionDetails?.text||'uncaught browser error');
  }catch{}
 };
 await cdp('Runtime.enable');
 await cdp('Page.enable');
 let ready;
 for(let i=0;i<220;i++){
  ready=await evaluate("({loaded:window.__AutoMindsQA?.sceneStatus()?.loaded,expected:window.__AutoMindsQA?.summary()?.expected,loadedLayers:window.__AutoMindsQA?.summary()?.loaded})");
  if(ready?.loaded)break;
  await sleep(500);
 }
 if(!ready?.loaded||ready.loadedLayers!==ready.expected)throw Error('IFC not fully loaded (expected '+ready?.expected+', loaded '+ready?.loadedLayers+')');

 const wet=await evaluate('window.__AutoMindsQA.stage6WetAreasStatus()');
 const landscape=await evaluate('window.__AutoMindsQA.stage8ExteriorLandscapeStatus()');
 if(wet?.activeSourceWetZones!==6||wet.newShowerPartitionsCreated!==5||
    landscape?.pedestrianPathExtensions?.length!==2)throw Error('Phase 19 runtime installation missing');
 const expected={
  'F-MASTER-BATH':{mount:[112.432,-10.35],toilet:[112.76,-13.15]},
  'F-BEDROOM-WC':{mount:[106.329,-2.29],shower:[106.98,-.166]},
  'F-BEDROOM-2-WC':{mount:[108.44,-8.715],shower:[106.361,-9.36]},
  'G-POWDER-WC':{mount:[108.40,-10.005],toilet:[106.85,-9.68]},
  'G-MAID-WC-SH':{mount:[108.34,-11.644],toilet:[108.99,-11.32],shower:[110.067,-10.70]}
 };
 const same=(actual,expected)=>Array.isArray(actual)&&expected.every((n,i)=>Math.abs(n-actual[i])<.001);
 for(const [id,w] of Object.entries(expected)){
  const a=wet.sourceZoneAudit[id];
  if(!a||!same(a.mount,w.mount)||(w.toilet&&!same(a.toiletMount,w.toilet))||
    (w.shower&&!same(a.showerMount,w.shower)))throw Error('Unexpected fixture position '+id);
 }
 const views=[
  ['01-master-bath','F-MASTER',[113.91,9.8,-11.66],[113.91,3.3,-11.67]],
  ['02-office-adjacent-ensuite','F-BEDROOM-3',[106.985,7.95,-1.465],[106.985,3.3,-1.475]],
  ['03-master-adjacent-ensuite','F-BEDROOM-2',[107.735,7.95,-9.36],[107.735,3.3,-9.37]],
  ['04-powder','G-MAID',[107.735,4.65,-9.35],[107.735,0,-9.36]],
  ['05-maid-bath','G-MAID',[108.975,4.4,-10.925],[108.975,0,-10.935]],
  ['06-compound','G-MAID',[128.8,41,-6.12],[128.8,0,-6.13]]
 ];
 report={...report,ready,wet,landscape,screenshots:[]};
 for(const [name,bedroom,eye,target] of views){
  console.log('PHASE19_VISUAL_CAPTURE_START',name);
  const view=await evaluate('window.__AutoMindsQA.bedroomView('+JSON.stringify(bedroom)+','+JSON.stringify(eye)+','+JSON.stringify(target)+',false,true)');
  if(!view)throw Error('Camera rejected '+name);
  const png=await captureCanvasPng(),file='analysis/phase19-visuals/'+name+'.png';
  fs.writeFileSync(file,png);
  report.screenshots.push({name,file,bytes:png.length,width:png.readUInt32BE(16),height:png.readUInt32BE(20)});
  console.log('PHASE19_VISUAL_CAPTURE',name,png.length);
 }
 if(exceptions.length)throw Error('Browser exceptions '+JSON.stringify(exceptions));
 report.status='complete';
 console.log('PHASE19_VISUALS_CAPTURED',JSON.stringify(report.screenshots));
}catch(e){
 report={...report,status:'failed',failure:String(e)};
 console.error('PHASE19_VISUAL_QA_FAILED',String(e));
 process.exitCode=1;
}finally{
 fs.writeFileSync(outputFile,JSON.stringify(report,null,2));
 try{ws?.close();}catch{}
 try{chrome.kill('SIGKILL');}catch{}
 server.close();
}
