// Texture resolution policy is independent of geometry and never changes UVs.
// Unknown devices start conservative; fixed per session to avoid GPU churn.
export const STUDIO_TEXTURE_RESOLUTIONS=Object.freeze([128,256,512]);
export function chooseStudioTextureResolution({device={},hints={},gpu={},qaPage=false}={}){
 if(qaPage)return 512;
 const cap=Number.isFinite(gpu?.maxTextureSize)?gpu.maxTextureSize:512;
 const desired=device?.tier==='conservative'||device?.unsupported||hints?.saveData===true?256:512;
 return STUDIO_TEXTURE_RESOLUTIONS.filter(n=>n<=Math.min(cap,desired)).at(-1)??128;
}
export function textureMipBytes(width,height,channels=4){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||!Number.isInteger(channels)||channels<1)return null;
 let bytes=0;for(;;){bytes+=width*height*channels;if(width===1&&height===1)return bytes;width=Math.max(1,Math.floor(width/2));height=Math.max(1,Math.floor(height/2));}
}
export function chooseTextureVariant(entries,name,resolution){
 const valid=(entries??[]).filter(e=>e.name===name&&e.width===e.height&&STUDIO_TEXTURE_RESOLUTIONS.includes(e.width)&&e.width===resolution&&e.mipLevels===Math.log2(e.width)+1&&e.colorSpace==='srgb');
 return valid[0]??null; // never silently fetch a larger texture on a constrained device
}
export function textureAnisotropy(resolution,max=1){return Math.max(1,Math.min(Number.isFinite(max)?max:1,resolution<=128?1:resolution<=256?2:4));}
