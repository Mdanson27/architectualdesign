import assert from 'node:assert/strict';
import {phase19Pathways,nearPhase19Path} from '../src/phase2/phase19-pathways.js';
const house={minX:106.1254,maxX:122.6263,minZ:-14.5676,maxZ:1.402};
const xLeft=house.minX-1.5,right=xLeft+48.5,top=house.minZ-4.05;
const access={gateCenter:[right-11.2,top],
 driveway:{x0:right-11.2-2.3,x1:right-11.2+2.3,z0:top+.12,z1:top+8.75},
 parking:{x0:house.maxX+1.35,x1:right-11.2+2.3,z0:top+8.2,z1:top+25-.85}};
const site={house,access,siteFrontZ:top+25};
const paths=phase19Pathways(site);
assert.equal(paths.length,2);
const [stepper,opposite]=paths;
assert.equal(stepper.x0,house.minX+.65+20*.75+.33);
assert.equal(stepper.x1,access.driveway.x0);
assert.equal(opposite.x1,access.parking.x0);
assert(stepper.z-stepper.width/2>access.driveway.z0&&stepper.z+stepper.width/2<access.driveway.z1);
assert(opposite.z-opposite.width/2>access.parking.z0&&opposite.z+opposite.width/2<access.parking.z1);
assert(stepper.z+stepper.width/2<house.minZ);
assert(opposite.z-opposite.width/2>house.maxZ);
for(const p of paths){
 assert(p.x1>p.x0&&p.length>10);
 assert(nearPhase19Path(paths,(p.x0+p.x1)/2,p.z));
 assert(!nearPhase19Path(paths,(p.x0+p.x1)/2,p.z+2));
}
const outdoorArea=48.5*25-(house.maxX-house.minX)*(house.maxZ-house.minZ);
const area=paths.reduce((sum,p)=>sum+p.length*p.width,0);
assert(area/outdoorArea<.05);
console.log('PHASE19_PED_PATH_ALIGNMENT_PASSED',JSON.stringify({paths,area}));
