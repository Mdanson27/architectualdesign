// CPU-only cubemap projection, with fixed bounds and no WebGL.
export function cubeUV(x,y,z,out){
 const ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z);let face,u,v,d;
 if(az>=ax&&az>=ay){d=az;face=z<0?0:2;u=z<0?x:-x;v=-y;}
 else if(ax>=ay){d=ax;face=x>0?1:3;u=x>0?z:-z;v=-y;}
 else{d=ay;face=y>0?4:5;u=x;v=y>0?-z:z;}
 out[0]=face;out[1]=.5+.5*u/d;out[2]=.5+.5*v/d;return out;
}
export function projectCube({faces,size,width,height,yaw=0,pitch=0,pixels}){
 if(!Number.isInteger(size)||size<1||size>512||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>65536||!faces.every(f=>f.length===size*size*4)||faces.length!==6||pixels.length!==width*height*4)throw Error('Invalid projection dimensions');
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),t=Math.tan(Math.PI/6),a=width/height,uv=[0,0,0];
 for(let j=0;j<height;j++){const v=(1-2*(j+.5)/height)*t;for(let i=0;i<width;i++){
  const u=(2*(i+.5)/width-1)*t*a;
  cubeUV(sy*cp+u*cy-v*sy*sp,sp+v*cp,-cy*cp+u*sy+v*cy*sp,uv);
  const sx=Math.min(size-1,Math.max(0,Math.floor(uv[1]*size))),sy2=Math.min(size-1,Math.max(0,Math.floor(uv[2]*size))),src=(sy2*size+sx)*4,dst=(j*width+i)*4,f=faces[uv[0]];
  pixels[dst]=f[src];pixels[dst+1]=f[src+1];pixels[dst+2]=f[src+2];pixels[dst+3]=255;
 }}
 return pixels;
}
