import * as T from 'three';
import {block,finish,group,spindle} from './phase16-assets.js';

// Cabinet fronts face local +Z. Master runs occupy the parallel northern
// and southern recesses shown on S1. No island in the usable aisle.
export const runs=[
  ['F-MASTER',117.23,-13.37,2.73,.50,0,true],
  ['F-MASTER',117.36,-9.72,2.46,.51,Math.PI,true],
  ['F-MASTER',116.10,-12.50,1.19,.59,Math.PI/2,true],
  ['G-BEDROOM',114.70,-9.74,1.64,.53,Math.PI,false],
  ['F-BEDROOM-2',111.13,-11.51,1.35,.40,Math.PI,false],
  ['F-BEDROOM-3',111.94,-.49,2.03,.48,-Math.PI/2,false],
  ['G-MAID',111.27,-11.48,1.68,.45,Math.PI,false]
];
const glass=new T.MeshPhysicalMaterial({color:0xbba990,transparent:true,opacity:.15,depthWrite:false,roughness:.19,side:T.DoubleSide});
export function wardrobe(parent,width,depth,height,display,strip,id){
  const guest=id==='G-BEDROOM',maid=id==='G-MAID';
  const face=guest?finish.white:display?finish.taupe:finish.oak;
  const bays=Math.max(2,Math.round(width/.63)),w=width/bays,front=depth/2;
  block(parent,'oak cabinet back',finish.wood,0,height/2,-front+.015,width,height,.03);
  for(let i=0;i<=bays;i++)block(parent,'oak cabinet division',face,i*w-width/2,height/2,0,.025,height,depth);
  for(let i=0;i<bays;i++){
    const x=(i+.5)*w-width/2;
    block(parent,'closed bulk storage',guest?face:finish.wood,x,.235,0,w-.03,.46,depth-.02);
    for(let j=0;j<2;j++)block(parent,'integrated drawer',face,x,.54+.142*j,0,w-.035,.132,depth-.025);
    block(parent,'upper cabinet',face,x,height-.19,0,w-.03,.36,depth-.015);
    if((guest||maid)&&i===0){
      for(let j=0;j<3;j++){
        const y=.84+j*(height-1.36)/3;
        block(parent,'open lit display shelf',face,x,y,0,w-.03,.029,depth-.025);
        block(parent,'shelf diffuser',strip,x,y-.019,front-.05,w-.07,.008,.018);
        for(let k=0;k<2;k++)block(parent,'stacked folded towels',finish.linen,x,y+.052+k*.065,-.012,w*.70,.062,depth*.66,.024);
      }
      continue;
    }
    if(!display){
      block(parent,'flush wardrobe door',face,x,(height+.77)/2,front-.015,w-.034,height-.80,.028);
      block(parent,'bronze finger pull',finish.bronze,x+w*.31,1.25,front+.002,.015,.28,.023);
      continue;
    }
    // Visible shelf edges and hardware sit behind the smoked glass, as on p23.
    block(parent,'concealed wardrobe valance',strip,x,height-.372,front-.045,w-.05,.013,.035);
    if(i%2===0){
      for(let j=0;j<4;j++){
        const y=.84+j*(height-1.40)/4;
        block(parent,'pull-out shelf',finish.oak,x,y,0,w-.033,.025,depth-.04);
        if(j===0){
          for(const side of [-1,1]){
            const shoe=block(parent,'shoe on sliding rack',finish.bronze,x+side*.071,y+.064,0,.098,.073,.227,.034);
            shoe.rotation.x=-.08;
          }
        }else for(let k=0;k<2;k++)block(parent,'folded linen',k?finish.taupe:finish.white,x,y+.05+.066*k,-.015,w*.67,.064,depth*.64,.021);
      }
    }else{
      const rail=spindle(parent,'brass garment rail',finish.brass,x,height-.52,0,.014,.014,w-.03);rail.rotation.z=Math.PI/2;
      for(let k=0;k<3;k++){
        const pos=x+(k-1)*w*.24;
        const garment=spindle(parent,'hanging garment',k===1?finish.white:finish.taupe,pos,height-1.03,0,.075,.12,.78,12);
        garment.scale.x=.43;
        block(parent,'hanger neck',finish.brass,pos,height-.58,0,.009,.13,.012);
      }
    }
    block(parent,'bronze display frame',finish.bronze,x-w*.46,(height+.75)/2,front,.018,height-.78,.025);
    block(parent,'glass cabinet front',glass,x,(height+.77)/2,front,w-.038,height-.82,.011);
  }
}
