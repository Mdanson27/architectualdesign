import * as T from 'three';

const painted=(color)=>new T.MeshStandardMaterial({color,roughness:.85});
export const olive=painted(0x75734a),claret=painted(0x78333e),blue=painted(0x73919c);
export const ivory=painted(0xe8ddcf),teal=painted(0x456d79);
const printMaterials=new Map();
const prints={
 olive:new URL('./finishes/olive-bedroom-landscape.jpg',import.meta.url).href,
 blue:new URL('./finishes/blue-bedroom-landscape.jpg',import.meta.url).href
};
export function landscapeMaterial(key){
 if(!printMaterials.has(key)){
  const m=painted(0xffffff);
  if(typeof Image!=='undefined'){
   m.map=new T.TextureLoader().load(prints[key]);m.map.colorSpace=T.SRGBColorSpace;
  }
  printMaterials.set(key,m);
 }
 return printMaterials.get(key);
}

// One centrepiece on the verified dining tabletop. Reuse one leaf mesh
// across all five branches to keep the low-memory walkthrough inexpensive.
export function diningCentrepiece(){
 const g=new T.Group();
 g.name='dining-table-arrangement';
 const ceramic=painted(0xd9cdb8),twig=painted(0x766342);
 const profile=[[.001,0],[.081,0],[.11,.025],[.133,.077],[.116,.131],[.058,.15],[.056,.163],[.046,.163],[.047,.148]];
 const vase=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),ceramic);
 g.add(vase);
 const leaves=new T.InstancedMesh(new T.SphereGeometry(1,8,5),olive,35);
 const pose=new T.Object3D();
 const stems=new T.InstancedMesh(new T.CylinderGeometry(.002,.003,1,5),twig,5);
 for(let i=0;i<5;i++){
  const a=i*2.4,base=new T.Vector3(.016*Math.sin(a),.147,.016*Math.cos(a));
  const direction=new T.Vector3(.16*Math.sin(a),.19+.041*(i%3),.16*Math.cos(a));
  pose.position.copy(base).addScaledVector(direction,.5);
  pose.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.clone().normalize());
  pose.scale.set(1,direction.length(),1);pose.updateMatrix();stems.setMatrixAt(i,pose.matrix);
  for(let j=0;j<7;j++){
   const angle=a+(j%2?1:-1)*.80;
   pose.position.copy(base).addScaledVector(direction,.22+j*.125);
   pose.position.x+=.019*Math.sin(angle);pose.position.z+=.019*Math.cos(angle);
   pose.rotation.set(.90,angle,0,'YXZ');pose.scale.set(.012,.039,.004);
   pose.updateMatrix();leaves.setMatrixAt(i*7+j,pose.matrix);
  }
 }
 g.add(stems,leaves);return g;
}
