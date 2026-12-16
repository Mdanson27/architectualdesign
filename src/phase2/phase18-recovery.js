// Bounded network retries for static assets. No persistent app cache or
// retry of permanent HTTP errors. Timeouts cover response AND body reading.
export class AssetRequestError extends Error{
 constructor(message,{retryable=false,status=null}={}){super(message);this.name='AssetRequestError';this.retryable=retryable;this.status=status;}
}
const abortError=()=>new DOMException('Aborted','AbortError');
function delay(ms,signal){return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(abortError());const stop=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(abortError());};const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);signal?.addEventListener('abort',stop,{once:true});});}
export function createReliableRequests({fetcher=globalThis.fetch,online=()=>globalThis.navigator?.onLine!==false,timeoutMs=25000,maxAttempts=3,wait=delay,onStatus=()=>{}}={}){
 const stats={requests:0,attempts:0,retries:0,successes:0,failures:0,timeouts:0,bytes:0,inflight:0,offline:0};const active=new Set();
 async function bytes(url,{limit=20*1024*1024,signal,cache='force-cache',expected=null}={}){
  if(!Number.isSafeInteger(limit)||limit<=0||limit>20*1024*1024)throw Error('Invalid transfer budget');
  stats.requests++;let error;const operation=new AbortController();active.add(operation);
  const abort=()=>operation.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  try{
   for(let i=0;i<Math.max(1,Math.min(3,maxAttempts));i++){
    if(operation.signal.aborted)throw abortError();
    if(!online()){stats.offline++;throw new AssetRequestError('Device is offline. Reconnect and retry.');}
    const ctl=new AbortController(),cancel=()=>ctl.abort();operation.signal.addEventListener('abort',cancel,{once:true});
    let timedOut=false,reader=null;const stopRead=()=>{reader?.cancel().catch(()=>{});};ctl.signal.addEventListener('abort',stopRead,{once:true});const timer=setTimeout(()=>{timedOut=true;stats.timeouts++;ctl.abort();},timeoutMs);stats.attempts++;stats.inflight++;
    try{
     const response=await fetcher(url,{signal:ctl.signal,cache:i?'reload':cache});
     if(!response.ok){response.body?.cancel().catch(()=>{});throw new AssetRequestError('Asset HTTP '+response.status,{status:response.status,retryable:[408,425,429,500,502,503,504].includes(response.status)});}
     if(!response.body)throw new AssetRequestError('Asset response has no body',{retryable:true});
     reader=response.body.getReader();const chunks=[];let count=0;
     for(;;){if(ctl.signal.aborted)throw abortError();const {done,value}=await reader.read();if(ctl.signal.aborted)throw abortError();if(done)break;count+=value.byteLength;if(count>limit)throw new AssetRequestError('Asset exceeds transfer budget');chunks.push(value);}
     if(expected!==null&&count!==expected)throw new AssetRequestError('Asset length mismatch',{retryable:true});
     const out=new Uint8Array(count);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength;}
     stats.bytes+=count;stats.successes++;return out;
    }catch(e){if(operation.signal.aborted)throw abortError();error=timedOut?new AssetRequestError('Asset download timed out',{retryable:true}):e instanceof AssetRequestError?e:new AssetRequestError(String(e?.message??e),{retryable:true});}
    finally{clearTimeout(timer);ctl.signal.removeEventListener('abort',stopRead);operation.signal.removeEventListener('abort',cancel);if(reader){try{await reader.cancel();}catch{}try{reader.releaseLock();}catch{}}stats.inflight--;}
    if(!error.retryable||i+1>=Math.max(1,Math.min(3,maxAttempts)))break;
    stats.retries++;try{onStatus({kind:'retry',attempt:i+2,message:error.message});}catch{}await wait(350*2**i,operation.signal);
   }
   throw error;
  }catch(e){stats.failures++;throw e;}finally{signal?.removeEventListener('abort',abort);active.delete(operation);}
 }
 async function json(url,opts={}){const raw=await bytes(url,opts);return JSON.parse(new TextDecoder().decode(raw));}
 function cancelAll(){for(const c of active)c.abort();}
 return {bytes,json,cancelAll,status:()=>({...stats,active:active.size,maxAttempts:Math.max(1,Math.min(3,maxAttempts)),timeoutMs})};
}
export async function verifySourceBytes(bytes,{sha256,originalBytes}={}){
 if(Number.isSafeInteger(originalBytes)&&bytes.byteLength!==originalBytes)throw Error('Source length mismatch');
 if(bytes.byteLength<20)throw Error('Truncated GLB');const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.byteLength)throw Error('Invalid source GLB');
 if(sha256){if(!/^[a-f0-9]{64}$/.test(sha256)||!globalThis.crypto?.subtle)throw Error('Source digest unavailable');const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==sha256)throw Error('Source digest mismatch');}
 return bytes;
}
export function versionedSourceURL(url,hash){return /^[a-f0-9]{64}$/.test(hash??'')?url+(url.includes('?')?'&':'?')+'v='+hash:url;}
export function createRecoveryPolicy({now=()=>Date.now(),lossWindowMs=60000,maxLosses=2}={}){
 let losses=[],state='healthy',reason=null;return {lost(){const t=now();losses=losses.filter(v=>t-v<=lossWindowMs);losses.push(t);state=losses.length>=maxLosses?'reload-required':'context-lost';reason='webgl-context-lost';return this.status();},restored(){if(state!=='reload-required'){state='safe-mode';reason='webgl-context-restored';}return this.status();},failed(why){state='reload-required';reason=why;return this.status();},status(){return {state,reason,recentLosses:losses.length,allowRendering:state==='healthy'||state==='safe-mode',panoramaAvailable:false};}};
}
