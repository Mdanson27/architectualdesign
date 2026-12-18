// StudioAnne 17 Dec marked pedestrian routes. Viewer-only proposal.
// Match the existing 1.14 m deep limestone stepping stones, keep the
// approved vehicle court / gate alignment and avoid the house footprint.
export function phase19Pathways(site){
 const {house,access,siteFrontZ}=site;
 const width=1.14;
 return [
  {id:'STEPPER_TO_DRIVEWAY',x0:house.minX+.65+20*.75+.33,x1:access.driveway.x0,
   z:house.minZ-1.77,width},
  {id:'OPPOSITE_LAWN_TO_COURT',x0:house.minX+.65,x1:access.parking.x0,
   z:siteFrontZ-2.23,width}
 ].map(p=>{
  if(p.x1<=p.x0||p.z-width/2<=access.gateCenter[1]||p.z+width/2>=siteFrontZ)
   throw Error('Phase 19 pathway outside curated site');
  return {...p,length:p.x1-p.x0};
 });
}
export function nearPhase19Path(paths,x,z,margin=0){
 return paths.some(p=>x>=p.x0-margin&&x<=p.x1+margin&&Math.abs(z-p.z)<=p.width/2+margin);
}
