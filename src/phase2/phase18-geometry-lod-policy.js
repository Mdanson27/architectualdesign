// A pure selection policy for the future streaming renderer. No allocations,
// scene mutation or downloads. Protected geometry never switches.
export const LOD_LEVELS=Object.freeze([0,1,2,3]);
export const LOD_THRESHOLDS=Object.freeze([180,90,36]);
export function selectGeometryLod({projectedPixels,previous=null,profile='balanced',protectedGeometry=false,available=[0,1,2,3]}={}){
 if(protectedGeometry)return 0;
 if(!Number.isFinite(projectedPixels)||projectedPixels<0)return 0;
 // Near furniture always keeps high detail; lower profiles bias distant assets.
 const thresholds=profile==='lightweight'?[180,120,60]:profile==='high'?[180,70,24]:LOD_THRESHOLDS;
 let desired=thresholds.findIndex(t=>projectedPixels>=t);if(desired<0)desired=3;
 if(Number.isInteger(previous)&&previous>=0&&previous<=3){
  // Hysteresis prevents oscillation around a boundary.
  if(desired>previous&&projectedPixels>=thresholds[previous]*.85)desired=previous;
  if(desired<previous&&projectedPixels<=thresholds[previous-1]*1.15)desired=previous;
 }
 // A missing lower detail variant falls back to a higher-quality one.
 for(let i=desired;i>=0;i--)if(available.includes(i))return i;
 return 0;
}
