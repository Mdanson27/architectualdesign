import * as T from 'three';

const source=new URL('./finishes/botanical-ceiling.jpg',import.meta.url).href;
export function botanicalPlaster(repeatX,repeatZ){
 const material=new T.MeshStandardMaterial({name:'Engraved floral plaster',color:0xf7eee2,roughness:.93});
 if(typeof Image!=='undefined'){
  const map=new T.TextureLoader().load(source);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(repeatX,repeatZ);material.map=map;material.bumpMap=map;material.bumpScale=.00085;
  material.addEventListener('dispose',()=>map.dispose());
 }
 return material;
}
