import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {STAGE9_QA_POLICY,summarizeStage9Engineering} from '../src/phase2/stage9-quality-policy.js';

const root=path.resolve('dist');
const port=5198,debugPort=22000+(process.pid%15000);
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
 '--window-size=1600,900','--remote-debugging-port='+debugPort,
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

const output=path.resolve('cinematic-output');fs.mkdirSync(output,{recursive:true});
const shots=[
  {
    "id": "01-entry",
    "level": "ground",
    "title": "Entrance foyer",
    "eye": [
      116.42,
      1.55,
      -3.55
    ],
    "target": [
      114.75,
      1.28,
      -2.15
    ],
    "fov": 65
  },
  {
    "id": "02-living",
    "level": "ground",
    "title": "Main sitting room",
    "eye": [
      113.05,
      1.64,
      -5.3
    ],
    "target": [
      116.4,
      1.12,
      -7.1
    ],
    "fov": 62
  },
  {
    "id": "03-dining",
    "level": "ground",
    "title": "Dining room",
    "eye": [
      113,
      1.64,
      -3.8
    ],
    "target": [
      114.8,
      1.08,
      -2.25
    ],
    "fov": 65
  },
  {
    "id": "04-kitchen",
    "level": "ground",
    "title": "Kitchen",
    "eye": [
      111.95,
      1.65,
      -2.9
    ],
    "target": [
      108.75,
      1.25,
      -3.2
    ],
    "fov": 64
  },
  {
    "id": "05-laundry",
    "level": "ground",
    "title": "Pantry and laundry",
    "eye": [
      107.2,
      1.53,
      -3.25
    ],
    "target": [
      106.58,
      1.3,
      -4.68
    ],
    "fov": 72
  },
  {
    "id": "06-powder",
    "level": "ground",
    "title": "Powder room",
    "eye": [
      108.35,
      1.55,
      -9.68
    ],
    "target": [
      106.97,
      1.3,
      -8.715
    ],
    "fov": 76
  },
  {
    "id": "07-guest",
    "level": "ground",
    "title": "Ground-floor bedroom",
    "eye": [
      114.92,
      1.56,
      -12.82
    ],
    "target": [
      117.22,
      1.14,
      -10.57
    ],
    "fov": 66
  },
  {
    "id": "08-guest-bath",
    "level": "ground",
    "title": "Ground bedroom bathroom",
    "eye": [
      113.78,
      1.54,
      -13.06
    ],
    "target": [
      113.12,
      1.25,
      -11.224
    ],
    "fov": 75
  },
  {
    "id": "09-maid",
    "level": "ground",
    "title": "Staff bedroom",
    "eye": [
      109.1,
      1.55,
      -12.4
    ],
    "target": [
      111.13,
      1.15,
      -13.25
    ],
    "fov": 68
  },
  {
    "id": "10-maid-bath",
    "level": "ground",
    "title": "Staff bathroom",
    "eye": [
      108.6,
      1.55,
      -11.36
    ],
    "target": [
      109.98,
      1.26,
      -10.7
    ],
    "fov": 75
  },
  {
    "id": "11-stair",
    "level": "ground",
    "title": "Staircase",
    "eye": [
      110.15,
      1.55,
      -6.7
    ],
    "target": [
      108.55,
      2.1,
      -7.02
    ],
    "fov": 64
  },
  {
    "id": "12-landing",
    "level": "first",
    "title": "Upper landing",
    "eye": [
      110.15,
      4.85,
      -6.7
    ],
    "target": [
      112.8,
      4.6,
      -5.2
    ],
    "fov": 64
  },
  {
    "id": "13-family",
    "level": "first",
    "title": "Family sitting room",
    "eye": [
      113.02,
      4.85,
      -2.44
    ],
    "target": [
      114.65,
      4.55,
      -4.1
    ],
    "fov": 64
  },
  {
    "id": "14-office",
    "level": "first",
    "title": "Office and reading room",
    "eye": [
      109.15,
      4.85,
      -3.75
    ],
    "target": [
      107.77,
      4.55,
      -4.51
    ],
    "fov": 68
  },
  {
    "id": "15-master",
    "level": "first",
    "title": "Master bedroom",
    "eye": [
      114.05,
      4.85,
      -7.92
    ],
    "target": [
      116.75,
      4.45,
      -5.62
    ],
    "fov": 66
  },
  {
    "id": "16-master-tv",
    "level": "first",
    "title": "Master bedroom - TV and balcony seating",
    "eye": [
      115.65,
      4.85,
      -6.8
    ],
    "target": [
      118.38,
      4.45,
      -8.2
    ],
    "fov": 68
  },
  {
    "id": "17-closet",
    "level": "first",
    "title": "Master walk-in closet",
    "eye": [
      116.66,
      4.85,
      -10.63
    ],
    "target": [
      117.3,
      4.5,
      -13.26
    ],
    "fov": 70
  },
  {
    "id": "18-ensuite",
    "level": "first",
    "title": "Master bathroom",
    "eye": [
      114.7,
      4.85,
      -12.25
    ],
    "target": [
      112.43,
      4.5,
      -12.54
    ],
    "fov": 72
  },
  {
    "id": "19-bedroom-two",
    "level": "first",
    "title": "First-floor bedroom 2",
    "eye": [
      108.85,
      4.85,
      -12.14
    ],
    "target": [
      111.12,
      4.48,
      -13.28
    ],
    "fov": 68
  },
  {
    "id": "20-bedroom-two-bath",
    "level": "first",
    "title": "Bedroom 2 bathroom",
    "eye": [
      108.3,
      4.85,
      -9.6
    ],
    "target": [
      106.95,
      4.55,
      -8.715
    ],
    "fov": 74
  },
  {
    "id": "21-bedroom-three",
    "level": "first",
    "title": "First-floor bedroom 3",
    "eye": [
      108.45,
      4.85,
      -0.55
    ],
    "target": [
      110.29,
      4.45,
      -1.74
    ],
    "fov": 69
  },
  {
    "id": "22-bedroom-three-bath",
    "level": "first",
    "title": "Bedroom 3 bathroom",
    "eye": [
      107.1,
      4.85,
      -2.2
    ],
    "target": [
      106.98,
      4.55,
      -0.166
    ],
    "fov": 73
  },
  {
    "id": "23-balcony-west",
    "level": "first",
    "title": "Bedroom balcony",
    "eye": [
      108.8,
      4.75,
      1
    ],
    "target": [
      108.8,
      4.55,
      -0.1
    ],
    "fov": 68
  },
  {
    "id": "24-balcony-family",
    "level": "first",
    "title": "Family balcony",
    "eye": [
      115,
      4.75,
      0.8
    ],
    "target": [
      118.9,
      4.65,
      0.6
    ],
    "fov": 66
  },
  {
    "id": "25-balcony-master",
    "level": "first",
    "title": "Master balcony",
    "eye": [
      121.65,
      4.75,
      -8.72
    ],
    "target": [
      120.05,
      4.52,
      -6.05
    ],
    "fov": 67
  }
];
const manifest=[];
try{
 let target;
 for(let i=0;i<100;i++){try{const l=await(await fetch('http://127.0.0.1:'+debugPort+'/json/list',{signal:AbortSignal.timeout(2000)})).json();target=l.find(t=>t.type==='page'&&t.url.includes('actual-house'));if(target)break;}catch{}await sleep(350);}
 if(!target)throw Error('Chrome target unavailable: '+stderr.join('|'));
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params?.exceptionDetails?.text||'browser exception');};
 await cdp('Runtime.enable');
 let ready=false;for(let i=0;i<240;i++){ready=await evaluate('Boolean(window.__AutoMindsCinema?.ready())',300000);if(ready)break;await sleep(750);}
 if(!ready)throw Error('Full 76-layer source model unavailable');
 const setup=await evaluate('window.__AutoMindsCinema.start(1600,900)',300000);
 if(setup.layers!==76||setup.size[0]!==1600||setup.size[1]!==900)throw Error('Capture setup failed '+JSON.stringify(setup));
 console.log('READY',setup);
 for(const shot of shots)for(const night of [false,true]){
  const file=shot.id+'-'+(night?'night':'day')+'.jpg';
  const result=await evaluate('window.__AutoMindsCinema.shot('+JSON.stringify({...shot,night})+')',300000);
  const {jpeg,...audit}=result;
  if(audit.sectionEnabled||audit.night!==night||!jpeg?.startsWith('data:image/jpeg;base64,'))throw Error('Invalid room render '+file);
  const bytes=Buffer.from(jpeg.split(',')[1],'base64');
  if(bytes.length<5000||bytes[0]!==255||bytes[1]!==216)throw Error('Empty or invalid image '+file);
  fs.writeFileSync(path.join(output,file),bytes);
  manifest.push({...shot,...audit,file,bytes:bytes.length});
  fs.writeFileSync(path.join(output,'room-captures.json'),JSON.stringify({setup,shots:manifest,exceptions},null,2));
  console.log('CAPTURED',file,bytes.length,'source floor',audit.floor);
 }
 if(manifest.length!==shots.length*2||exceptions.length)throw Error('Incomplete capture or browser exceptions '+JSON.stringify(exceptions));
 console.log('All '+manifest.length+' day/night images captured.');
}finally{ws?.close();chrome.kill();server.close();}
