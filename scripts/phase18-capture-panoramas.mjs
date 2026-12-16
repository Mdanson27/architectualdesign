// Run only on the isolated local build. Captures are produced from the
// integrated house and never synthesized. Failed views remain unavailable.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';import {createHash} from 'node:crypto';
import {LOCATIONS,FACE_NAMES,PANORAMA_SCHEMA,MAX_IMAGE_BYTES,validatePanoramaManifest} from '../src/phase2/phase18-panorama-policy.js';
const root=path.resolve(process.env.PANORAMA_DIST||'dist'),commit=process.env.PANORAMA_COMMIT;
if(!/^[a-f0-9]{40}$/.test(commit??''))throw Error('Exact built commit required (PANORAMA_COMMIT)');
const ids=(process.env.PANORAMA_ROOMS||LOCATIONS.map(l=>l.id).join(',')).split(',');
const lights=(process.env.PANORAMA_LIGHTS||'day,night').split(',');
if(ids.some(id=>!LOCATIONS.some(l=>l.id===id))||lights.some(l=>!['day','night'].includes(l)))throw Error('Unknown capture request');
const preview=process.env.PANORAMA_REVIEW==='1';
const size=Number(process.env.PANORAMA_SIZE||256);if(![128,256,512].includes(size))throw Error('Invalid capture size');
const output=path.join(root,preview?'phase1822-review-panoramas':'phase18-panoramas');fs.mkdirSync(output,{recursive:true});
const manifest={schema:PANORAMA_SCHEMA,source:'integrated-model-capture',commit,...(preview?{reviewOnly:true,renderPolicy:'model-materials-limited-local-lights-no-live-reflection'}:{}),views:[]},report={commit,preview,status:'running',errors:[],captures:[],faces:[]};
const reportPath=path.resolve(preview?'phase1822-review-capture-report.json':'phase18-panorama-capture-report.json');
const save=()=>fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'spaces-p18-pano-'));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/architectualdesign\//,'/');const f=path.resolve(root,'.'+pathname);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':fs.statSync(f).size});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let chrome,ws;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 save();const bin=process.env.CHROME_BIN||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
 const args=['--headless=new','--no-first-run','--disable-extensions','--remote-debugging-port=0','--window-size=640,480','--user-data-dir='+profile,'about:blank'];
 if(process.env.PANORAMA_SWIFTSHADER==='1')args.unshift('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader');
 chrome=spawn(bin,args,{stdio:'ignore'});let port;for(let i=0;i<100;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break;}catch{}await sleep(200);}if(!port)throw Error('Chrome debugging unavailable');
 const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 function cdp(method,params={},timeout=45000){return new Promise((resolve,reject)=>{const k=++id;const timer=setTimeout(()=>{pending.delete(k);reject(Error('CDP timeout '+method));},timeout);pending.set(k,m=>{clearTimeout(timer);m.error?reject(Error(m.error.message)):resolve(m.result);});ws.send(JSON.stringify({id:k,method,params}));});}
 async function evaluate(expression,timeout=45000){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},timeout);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/architectualdesign/actual-house.html?preview&qa&panoramaCapture'+(preview?'&startup&startupProbe&recovery&scheduling':'')});
 let ready=false;const deadline=Date.now()+Number(process.env.PANORAMA_READY_MS||90000);
 while(Date.now()<deadline){try{const st=await evaluate("({ready:window.__AutoMindsQA?.sceneStatus()?.loaded===true,error:document.querySelector('#error:not(.hidden)')?.innerText??null,progress:document.querySelector('#progressLabel')?.textContent})",15000);report.lastReadiness=st;save();if(st.error)throw Error(st.error);if(st.ready){ready=true;break;}}catch(e){if(!String(e).includes('CDP timeout'))throw e;report.lastReadinessTimeout=Date.now();save();}await sleep(400);}
 if(!ready)throw Error('Integrated scene readiness not observed');report.sceneReady=true;save();
 for(const room of ids)for(const light of lights){try{
 let view;
 if(preview){report.activeStep={room,light,stage:'prepare-anchor'};save();view=await evaluate('window.__AutoMindsQA.phase1822Prepare('+JSON.stringify(room)+','+(light==='night')+','+size+')',30000);if(!view||view.error)throw Error(view?.error||'No capture anchor');report.activeStep={room,light,stage:'anchor-prepared',eye:view.eye};save();view.faces=[];for(let i=0;i<6;i++){report.activeStep={room,light,stage:'render-face',face:FACE_NAMES[i],eye:view.eye};save();const face=await evaluate('window.__AutoMindsQA.phase1822Face('+i+')',45000);if(!face||face.error)throw Error(face?.error||'No face');view.faces.push(face);report.faces.push({room,light,name:face.name,ms:face.ms,localLights:face.localLights,totalLocalLights:face.totalLocalLights});save();}}
 else view=await evaluate('window.__AutoMindsQA.phase18PanoramaCapture('+JSON.stringify(room)+','+(light==='night')+','+size+')',60000);
 if(!view||view.error)throw Error(view?.error||'No capture');
 const files=view.faces.map((f,i)=>{if(f.name!==FACE_NAMES[i]||!f.jpeg.startsWith('data:image/jpeg;base64,'))throw Error('Invalid capture face');const bytes=Buffer.from(f.jpeg.split(',')[1],'base64'),sha256=createHash('sha256').update(bytes).digest('hex');if(bytes.length>MAX_IMAGE_BYTES||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw Error('Invalid JPEG');return {name:f.name,sha256,bytes:bytes.length,path:'phase18-panoramas/'+room+'.'+light+'.'+f.name+'.'+sha256.slice(0,16)+'.jpg',data:bytes};});
 const entry={...view,faces:files.map(({data,...f})=>f)};validatePanoramaManifest({...manifest,views:[...manifest.views,entry]},{allowReview:preview});
 for(const f of files)fs.writeFileSync(path.join(output,path.basename(f.path)),f.data);manifest.views.push(entry);fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 report.activeStep={room,light,stage:'complete'};report.captures.push({room,light,faces:6,bytes:files.reduce((n,f)=>n+f.bytes,0),eye:view.eye});save();console.log('CAPTURED',room,light);
 }catch(e){report.errors.push(room+'/'+light+': '+String(e));save();if(String(e).includes('CDP timeout'))throw e;}}
 report.status=manifest.views.length?'captured-partial':'no-captures';if(!manifest.views.length)process.exitCode=1;
}catch(e){report.errors.push(String(e));report.status='failed';process.exitCode=1;}
finally{save();console.log(JSON.stringify(report));ws?.close();if(chrome?.pid){if(process.platform==='win32')spawnSync('taskkill',['/PID',String(chrome.pid),'/T','/F'],{stdio:'ignore'});else chrome.kill();}server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:2});}catch{}}
