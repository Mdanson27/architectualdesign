// Image-only gallery: no WebGL, Three.js or architectural geometry.
export const PANORAMA_SCHEMA='autominds.spaces.panorama.v1';
export const FACE_NAMES=Object.freeze(['front','right','back','left','up','down']);
export const MAX_IMAGE_BYTES=350000;
export const MAX_IMAGE_EDGE=512;
export const MAX_MANIFEST_BYTES=262144;
export const LOCATIONS=Object.freeze([
 ['G-SITTING','Ground-floor sitting room','ground'],['G-DINING','Dining room','ground'],['G-KITCHEN','Kitchen','ground'],['G-BEDROOM','Ground-floor bedroom','ground'],['G-MAID','Maid bedroom','ground'],
 ['G-WC','Ground-floor bathroom','ground'],['G-PANTRY','Pantry / store','ground'],['G-LAUNDRY','Laundry','ground'],['G-STAIR','Staircase / foyer','ground'],
 ['F-MASTER','Master bedroom','first'],['F-CLOSET','Master walk-in closet','first'],['F-MASTER-BATH','Master bathroom','first'],['F-BEDROOM-2','Bedroom 2','first'],['F-BEDROOM-3','Bedroom 3','first'],['F-FAMILY','Family sitting room','first'],['F-READING','Study / reading area','first'],['F-BATH','First-floor bathroom','first'],['F-STAIR','Upper landing','first'],
 ['F-BALCONY-1','Balcony 1','first'],['F-BALCONY-2','Balcony 2','first'],['F-BALCONY-3','Balcony 3','first'],['SITE','Exterior / compound','site']
].map(([id,label,floor])=>Object.freeze({id,label,floor})));
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
export function validatePanoramaManifest(m,{allowReview=false}={}){
 check(!m?.reviewOnly||allowReview&&m.renderPolicy==='model-materials-limited-local-lights-no-live-reflection','Review-only catalog is not a release catalog');
 check(m?.schema===PANORAMA_SCHEMA&&m.source==='integrated-model-capture'&&/^[a-f0-9]{40}$/.test(m.commit)&&Array.isArray(m.views)&&m.views.length<=LOCATIONS.length*2,'Invalid panorama manifest');
 const seen=new Set();
 for(const v of m.views){
  if(m.reviewOnly)check(v.review==='pending'&&v.renderPolicy===m.renderPolicy,'Invalid review provenance');
  else check(!v.review&&!v.renderPolicy,'Preview render policy is not accepted in a release catalog');
  check(LOCATIONS.some(l=>l.id===v.id)&&['day','night'].includes(v.light)&&!seen.has(v.id+'/'+v.light),'Invalid or duplicate view');seen.add(v.id+'/'+v.light);
  check(Array.isArray(v.eye)&&v.eye.length===3&&v.eye.every(Number.isFinite)&&v.floorVerified===true&&v.width===v.height&&Number.isInteger(v.width)&&v.width>0&&v.width<=MAX_IMAGE_EDGE,'Unverified viewpoint or invalid size');
  check(Array.isArray(v.faces)&&v.faces.length===6,'Incomplete panorama');
  for(let i=0;i<6;i++){const f=v.faces[i];check(f.name===FACE_NAMES[i]&&/^[a-f0-9]{64}$/.test(f.sha256)&&f.path==='phase18-panoramas/'+v.id+'.'+v.light+'.'+f.name+'.'+f.sha256.slice(0,16)+'.jpg'&&Number.isInteger(f.bytes)&&f.bytes>0&&f.bytes<=MAX_IMAGE_BYTES,'Invalid face');}
 }
 return m;
}
export function selectView(m,id,light){return m.views.find(v=>v.id===id&&v.light===light)??null;}
export async function readBounded(response,max,signal){
 if(!response.ok)throw Error('HTTP '+response.status);if(!response.body)throw Error('Response body unavailable');
 const reader=response.body.getReader(),chunks=[];let length=0;const stop=()=>reader.cancel().catch(()=>{});signal?.addEventListener('abort',stop,{once:true});
 try{for(;;){if(signal?.aborted)throw new DOMException('Aborted','AbortError');const {done,value}=await reader.read();if(signal?.aborted)throw new DOMException('Aborted','AbortError');if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw Error('Image/manifest budget exceeded');}chunks.push(value);}}
 finally{signal?.removeEventListener('abort',stop);reader.releaseLock();}
 const bytes=new Uint8Array(length);let n=0;for(const c of chunks){bytes.set(c,n);n+=c.length;}return bytes;
}
export async function loadFace(face,{base,signal,fetcher=fetch,digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')}){
 const bytes=await readBounded(await fetcher(base+face.path,{signal,cache:'force-cache'}),face.bytes,signal);
 check(bytes.length===face.bytes&&await digest(bytes)===face.sha256,'Image integrity mismatch');return new Blob([bytes],{type:'image/jpeg'});
}
