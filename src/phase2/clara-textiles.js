import * as T from 'three';
export function printedFinish(name,color,url,repeatX=1,repeatY=1){
 const material=new T.MeshStandardMaterial({name,color,roughness:.78});
 if(typeof Image!=='undefined'){
  const texture=new T.TextureLoader().load(url);
  texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(repeatX,repeatY);material.map=texture;
 }
 return material;
}
export const houndstooth=printedFinish('woven houndstooth',0xffffff,new URL('./finishes/houndstooth.jpg',import.meta.url).href,18,6);
export const mural=printedFinish('taupe botanical mural',0xffffff,new URL('./finishes/master-tree-mural.jpg',import.meta.url).href);
export const claretTile=printedFinish('glazed claret finger tile',0xffffff,new URL('./finishes/claret-tile.jpg',import.meta.url).href);
claretTile.roughness=.28;
export const border=printedFinish('ivory and claret fan border',0xffffff,new URL('./finishes/powder-border.jpg',import.meta.url).href);
