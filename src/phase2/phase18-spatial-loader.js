import {decodeMeshoptPacket,meshoptSupported} from './phase13-meshopt-packet.js';
import {validateSpatialManifest} from './phase18-spatial-streamer.js';
const MAX=20*1024*1024;
const abort=signal=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError');};
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const safe=p=>typeof p==='string'&&/^\/ifc\/house\/(?:phase18-spatial\/)?[A-Za-z0-9_.-]+\.glb(?:\.[a-f0-9]{16})?(?:\.meshopt)?(?:\.gz)?$/.test(p);
async function digest(bytes){check(globalThis.crypto?.subtle,'SHA-256 unavailable');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
async function boundedRead(stream,limit,signal){
 const reader=stream.getReader(),chunks=[];let size=0;
 const cancel=()=>{reader.cancel().catch(()=>{});};signal?.addEventListener('abort',cancel,{once:true});
 try{for(;;){abort(signal);const {done,value}=await reader.read();abort(signal);if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Asset size limit exceeded');}chunks.push(value);}}
 finally{signal?.removeEventListener('abort',cancel);reader.releaseLock();}
 const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out;
}
async function fetchBytes(fetcher,url,limit,signal){
 abort(signal);const r=await fetcher(url,{cache:'force-cache',signal});check(r.ok,'Asset HTTP '+r.status);return boundedRead(r.body,limit,signal);
}
async function unzip(raw,expected,signal){
 if(raw[0]!==0x1f||raw[1]!==0x8b){check(raw.length===expected,'Unexpected decoded size');return raw;}
 const data=await boundedRead(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')),expected,signal);check(data.length===expected,'Decoded length mismatch');return data;
}
export async function fetchSpatialManifest({assetURL,fetcher=globalThis.fetch,signal,inspection=false}){
 const raw=await fetchBytes(fetcher,assetURL(inspection?'/ifc/house/phase18-spatial/inspection-index.json':'/ifc/house/phase18-spatial/index.json'),4096,signal),index=JSON.parse(new TextDecoder().decode(raw));
 check(/^\/ifc\/house\/phase18-spatial\/manifest\.[a-f0-9]{16}\.json$/.test(index.manifest)&&Number.isSafeInteger(index.bytes)&&index.bytes>0&&index.bytes<=2*1024*1024,'Invalid spatial index');
 const bytes=await fetchBytes(fetcher,assetURL(index.manifest),index.bytes,signal);check(bytes.length===index.bytes&&await digest(bytes)===index.sha256,'Manifest integrity mismatch');const manifest=JSON.parse(new TextDecoder().decode(bytes));validateSpatialManifest(manifest);return manifest;
}
export function createSpatialAssetLoader({loader,assetURL,fetcher=globalThis.fetch}){
 const stats={meshopt:0,gzip:0,raw:0,fallbacks:0,verifiedBytes:0};
 async function load(asset,signal,onTemporary=()=>{}){
  check(safe(asset.path)&&Number.isSafeInteger(asset.rawBytes)&&asset.rawBytes>0&&asset.rawBytes<=MAX,'Invalid asset path or size');
  let decoded=null,encoding=null;
  const m=asset.meshopt,g=asset.gzip;
  if(m&&safe(m.path)&&m.encoding==='meshopt-gzip-v1'&&meshoptSupported()&&typeof DecompressionStream==='function'&&m.packetBytes>0&&m.packetBytes<=MAX&&m.compressedBytes>0&&m.compressedBytes<=MAX){
   try{const raw=await fetchBytes(fetcher,assetURL(m.path),Math.max(m.packetBytes,m.compressedBytes),signal);onTemporary(raw.byteLength);if(raw[0]===0x1f&&raw[1]===0x8b)check(raw.length===m.compressedBytes&&await digest(raw)===m.encodedSha256,'Meshopt encoded hash mismatch');
    const bytes=await unzip(raw,m.packetBytes,signal);onTemporary(raw.byteLength+bytes.byteLength);decoded=await decodeMeshoptPacket(bytes,asset.rawBytes);onTemporary(raw.byteLength+bytes.byteLength+decoded.byteLength);abort(signal);check(await digest(decoded)===asset.sha256,'Meshopt source hash mismatch');encoding='meshopt';
   }catch(e){abort(signal);decoded=null;stats.fallbacks++;}
  }
  if(!decoded&&g&&safe(g.path)&&g.bytes>0&&g.bytes<=MAX&&typeof DecompressionStream==='function'){
   try{const raw=await fetchBytes(fetcher,assetURL(g.path),Math.max(g.bytes,asset.rawBytes),signal);if(raw[0]===0x1f&&raw[1]===0x8b)check(raw.length===g.bytes&&await digest(raw)===g.sha256,'Gzip encoded hash mismatch');
    decoded=await unzip(raw,asset.rawBytes,signal);onTemporary(raw.byteLength+decoded.byteLength);check(await digest(decoded)===asset.sha256,'Gzip source hash mismatch');encoding='gzip';
   }catch(e){abort(signal);decoded=null;stats.fallbacks++;}
  }
  if(!decoded){onTemporary(0);decoded=await fetchBytes(fetcher,assetURL(asset.path),asset.rawBytes,signal);check(decoded.length===asset.rawBytes&&await digest(decoded)===asset.sha256,'Raw GLB integrity mismatch');encoding='raw';}
  onTemporary(decoded.byteLength);abort(signal);check(decoded.length>=20&&new DataView(decoded.buffer,decoded.byteOffset,decoded.byteLength).getUint32(0,true)===0x46546c67,'Invalid GLB');
  const url=assetURL(asset.path),parseBuffer=decoded.byteOffset===0&&decoded.byteLength===decoded.buffer.byteLength?decoded.buffer:decoded.buffer.slice(decoded.byteOffset,decoded.byteOffset+decoded.byteLength);
  onTemporary(decoded.byteLength+(parseBuffer===decoded.buffer?0:parseBuffer.byteLength));const gltf=await loader.parseAsync(parseBuffer,url.slice(0,url.lastIndexOf('/')+1));
  stats[encoding]++;stats.verifiedBytes+=asset.rawBytes;return gltf; // caller disposes late completions
 }
 return {load,status:()=>({...stats})};
}
