import * as THREE from 'three';
// Experimental render-only material approximation. Not a visual-parity claim.
// Keep original objects and materials authoritative; preserve texture/color,
// opacity and common light/emissive maps, but omit PBR roughness/metal/normal detail.
export function createLightweightMaterials(){
 const cache=new Map();let disposed=false;
 function eligible(m){return m?.type==='MeshStandardMaterial'&&!m.transparent&&m.opacity===1&&m.alphaTest===0&&!m.alphaHash&&!m.displacementMap&&!m.clippingPlanes?.length&&!m.wireframe&&!m.envMap&&m.onBeforeCompile===THREE.Material.prototype.onBeforeCompile;}
 function proxy(m){
  if(!eligible(m))return m;
  let p=cache.get(m);if(!p){p=new THREE.MeshLambertMaterial();cache.set(m,p);}
  // Source textures are borrowed, never disposed by this cache.
  for(const k of ['map','lightMap','aoMap','emissiveMap','alphaMap','side','shadowSide','vertexColors','fog','depthTest','depthWrite','colorWrite','blending','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','visible','toneMapped','dithering','lightMapIntensity','aoMapIntensity','emissiveIntensity']){
   const v=m[k];if(v!==undefined&&p[k]!==v){p[k]=v;if(['map','lightMap','aoMap','emissiveMap','alphaMap','side','vertexColors','fog'].includes(k))p.needsUpdate=true;}
  }
  p.color.copy(m.color);p.emissive.copy(m.emissive);return p;
 }
 function render(scene,draw){
  if(disposed)throw Error('Material cache disposed');
  const changes=[];let skipped=0;
  try{scene.traverseVisible(o=>{if(!o.isMesh||Array.isArray(o.material)){if(o.isMesh)skipped++;return;}const original=o.material,p=proxy(original);if(p!==original){changes.push([o,original]);o.material=p;}else skipped++;});return {value:draw(),replaced:changes.length,skipped,variants:cache.size};}
  finally{for(const [o,m] of changes)o.material=m;}
 }
 function dispose(){if(disposed)return;disposed=true;for(const p of cache.values())p.dispose();cache.clear();}
 return {render,dispose,status:()=>({variants:cache.size,disposed})};
}
