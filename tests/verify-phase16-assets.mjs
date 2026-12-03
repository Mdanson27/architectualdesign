import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Group,Mesh,Scene,Vector3} from 'three';
import {createBedroomInstallation} from '../src/phase2/phase16-bedrooms.js';
import {BEDROOMS} from '../src/phase2/phase16-plan.js';
import {makeBed,bedside,glow,ottoman,lounge} from '../src/phase2/phase16-assets.js';
import {wardrobe} from '../src/phase2/phase16-wardrobes.js';

const catalog=JSON.parse(readFileSync('public/ifc/house/source-elements.json'));
assert.equal(new Set(BEDROOMS.map(r=>r.guid)).size,5);
for(const r of BEDROOMS){
  assert.equal(catalog[r.guid]?.name,'FU - 010');
  assert.match(catalog[r.entrance]?.name,/^DOO -/);
  const geometry=[];
  for(const high of [false,true]){
    const bed=makeBed(r,{high});
    const duvet=bed.getObjectByName('draped ivory duvet');
    const restyled=['G-BEDROOM','G-MAID'].includes(r.id);
    const throwMesh=bed.getObjectByName(restyled?'olive bed runner':r.id==='F-MASTER'?'burgundy bed throw':'folded cocoa runner');
    assert(duvet&&throwMesh);
    if(restyled){
      assert(bed.getObjectByName('painted headboard wall panel'));
      assert(bed.getObjectByName('landscape brass frame'));
      assert.equal(!!bed.getObjectByName('burgundy folded runner'),r.id==='G-BEDROOM');
    }else if(r.id==='F-MASTER'){
      const mural=bed.getObjectByName('tree mural');
      // The room-facing edge of the IFC columns in front of SW-023 is at z=-4.57.
      const bounds=new Box3().setFromObject(mural);
      assert(r.center[1]-bounds.min.z < -4.57,'The master mural must clear the wall lining');
    }
    else assert(bed.getObjectByName('oak reeding')?.isInstancedMesh);
    const count=o=>o.geometry.getAttribute('position').count;
    geometry.push(count(duvet));
    assert(new Box3().setFromObject(throwMesh).max.y>new Box3().setFromObject(duvet).max.y);
    assert.equal(bed.children.filter(o=>o.name==='plump cotton pillow').length,r.width<1.2?1:2);
    assert.equal(bed.children.filter(o=>o.name===(r.id==='G-MAID'?'walnut headboard':'split padded headboard')).length,r.width<1.2?1:2);
    assert.equal(bed.children.filter(o=>o.name==='carved semicircular relief').length,restyled||r.id==='F-MASTER'?0:30);
    for(const side of r.sides)bedside(bed,side,0,glow('reading'),high,true,2.77);
    const bounds=new Box3().setFromObject(bed);
    assert([...bounds.min,...bounds.max].every(Number.isFinite));
  }
  assert(geometry[0]<geometry[1]);
}
const dressing=new Group();
wardrobe(dressing,2.5,.5,2.77,true,glow('shelf'));
for(const name of ['shoe on sliding rack','glass cabinet front','closed bulk storage','integrated drawer','brass garment rail'])
  assert(dressing.getObjectByName(name),name);
assert(ottoman(new Group()).getObjectByName('round bolster'));
assert(lounge(new Group(),true).getObjectByName('sculpted wraparound seat'));
console.log('Five IFC-linked beds, two geometry variants, upholstery, wardrobe fittings and seating passed.');

// The sitting room shares a wall with the ground bedroom. It must keep
// its Phase 15 lighting when the viewer walks out of the bedroom.
const scene=new Scene();
const records=BEDROOMS.map(room=>{
  const mesh=new Mesh();mesh.userData.ifc={guid:room.guid,name:'FU - 010'};
  return {mesh,layer:{level:room.level},box:new Box3(new Vector3(),new Vector3(1,1,1))};
});
const installation=createBedroomInstallation({scene,records,origin:new Vector3(),high:false,
  floorSampler:(_x,_z,y)=>({y}),ceilingSampler:(_x,_z,y)=>({y:y+2.8})});
const active=()=>scene.children.filter(o=>o.isPointLight&&o.visible).length;
installation.update({floor:'ground',night:true});
installation.focus(new Vector3(116.8,1.5,-11.8));
assert.equal(active(),2);
installation.focus(new Vector3(116.8,1.5,-7.1));
assert.equal(active(),0);
installation.focus(new Vector3(116.8,4.8,-11.8));
assert.equal(active(),0);
installation.update({floor:'first'});
installation.focus(new Vector3(117.3,4.8,-12.1));
assert.equal(active(),3);
console.log('Ground bedroom, master dressing area and sitting-room light isolation passed.');
