import assert from 'node:assert/strict';
import {boxByGuid} from './verify-phase19-master-bath.mjs';
import {PHASE19_VANITY_MOUNTS as vanities,PHASE19_TOILET_SEATS as seats,PHASE19_SHOWERS as showers} from '../src/phase2/phase19-wet-layout.js';

const base='public/ifc/house/';
const names={
 'F-BEDROOM-WC':{wall:['first-walls-00.glb','2MWABAbSv09vGnbw29MrkZ'],
  shower:['first-walls-00.glb','2f8rBEkvD7exc6112Sa4Gj'],
  door:['first-proxies-00.glb','1iv2V3Wir9c8MC4kWp0VV0'],
  bounds:[106.325,107.646,-2.768,-.157],wc:[107.32,-1.56,-Math.PI/2]},
 'F-BEDROOM-2-WC':{wall:['first-walls-00.glb','0lgL2d8_D2Ge1p0Y6iEcQV'],
  shower:['first-walls-00.glb','3WBJbgm$rA5eODQc5pXezy'],
  door:['first-proxies-00.glb','19MSA0agP1kgjOlJoLCMLd'],
  bounds:[106.357,109.117,-10.008,-8.708],wc:[107.72,-9.68,0]},
 'G-POWDER-WC':{wall:['ground-walls-02.glb','2FU4gRUKD7dPiE4tAssm00'],
  door:['ground-proxies-00.glb','2bnhVNodbFrPDQC5FXA3bP'],
  bounds:[106.357,109.117,-10.008,-8.708]},
 'G-MAID-WC-SH':{wall:['ground-walls-00.glb','0SPR78QJfCSg0RNDhAQKMY'],
  shower:['ground-walls-02.glb','1hboM3xlbCywuS5gC9lK5T'],
  door:['ground-proxies-00.glb','2ggQWhUMT9ox3qz2c0vu0k'],
  bounds:[107.873,110.073,-11.649,-10.208]}
};
const box=([file,guid])=>boxByGuid(base+file,guid);
function wallDistance(x,z,b){return Math.hypot(Math.max(b[0]-x,0,x-b[1]),Math.max(b[2]-z,0,z-b[3]));}
function footprint([x,z,yaw],xMin,xMax,zMin,zMax){
 const p=[];
 for(const u of [xMin,xMax])for(const v of [zMin,zMax])
  p.push([x+Math.cos(yaw)*u+Math.sin(yaw)*v,z-Math.sin(yaw)*u+Math.cos(yaw)*v]);
 return [Math.min(...p.map(p=>p[0])),Math.max(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[1]))];
}
function inside(a,b){return a[0]>=b[0]-.015&&a[1]<=b[1]+.015&&a[2]>=b[2]-.015&&a[3]<=b[3]+.015;}
function intersects(a,b){return a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2];}
for(const [id,room] of Object.entries(names)){
 const mount=vanities[id],w=mount[3],wc=seats[id]??room.wc;
 const cabinet=footprint(mount,-w/2,w/2,-.405,-.01);
 const toilet=footprint(wc,-.192,.192,-.325,.292);
 const door=box(room.door);
 assert(wallDistance(mount[0],mount[1],box(room.wall))<.036,id+' vanity wall');
 assert(inside(cabinet,room.bounds),id+' vanity within original room');
 assert(inside(toilet,room.bounds),id+' toilet within original room');
 assert(!intersects(cabinet,door)&&!intersects(toilet,door),id+' doorway clear');
 assert(!intersects(cabinet,toilet),id+' vanity and toilet separate');
 if(room.shower){
  const shower=showers[id],[x,z,dx,dz]=shower.partition;
  assert(wallDistance(shower.mount[0],shower.mount[1],box(room.shower))<.036,id+' shower backing');
  const screen=[x-dx/2,x+dx/2,z-dz/2,z+dz/2];
  const hardware=footprint(shower.mount,-.14,.14,-.27,-.01);
  assert(inside(screen,room.bounds)&&inside(hardware,room.bounds),id+' shower inside original walls');
  for(const other of [cabinet,toilet,door])assert(!intersects(screen,other)&&!intersects(hardware,other),id+' shower fixture conflict');
  assert.equal(shower.solid,id==='G-MAID-WC-SH');
 }
 console.log('PHASE19_SECONDARY_BATH_SOURCE_ALIGNMENT_PASSED',id);
}
