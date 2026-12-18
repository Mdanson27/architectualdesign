// Client's 17 Dec 2026 marked walkthrough corrections, in original IFC X/Z metres.
// Proposed presentation positions only: plumbing and construction are not certified.
// Master entrance return: west wall x=112.428, z=-11.298 to -9.447.
// Old vanity bay: same west wall, z=-13.848 to -11.298.
export const PHASE19_VANITY_MOUNTS=Object.freeze({
 'F-MASTER-BATH':Object.freeze([112.432,-10.35,-Math.PI/2,1.04]),
 // 13 m² room adjoins the home office; its door is on the east wall.
 'F-BEDROOM-WC':Object.freeze([106.329,-2.29,-Math.PI/2,.66]),
 // 17 m² room adjoining the master suite: vanity opposite its door.
 'F-BEDROOM-2-WC':Object.freeze([108.44,-8.715,0,.72]),
 'G-POWDER-WC':Object.freeze([108.40,-10.005,Math.PI,.68]),
 'G-MAID-WC-SH':Object.freeze([108.34,-11.644,Math.PI,.60])
});
export const PHASE19_TOILET_SEATS=Object.freeze({
 'F-MASTER-BATH':Object.freeze([112.76,-13.15,Math.PI/2]),
 'G-POWDER-WC':Object.freeze([106.85,-9.68,0]),
 'G-MAID-WC-SH':Object.freeze([108.99,-11.32,0])
});

// Mount [wall X, wall Z, yaw]; partition [centre X, centre Z, X width, Z depth].
// Frameless glass upstairs; retain the maid room's solid return.
export const PHASE19_SHOWERS=Object.freeze({
 'F-BEDROOM-WC':Object.freeze({
  mount:Object.freeze([106.98,-.166,0]),
  partition:Object.freeze([107.35,-.98,.58,.015]),solid:false
 }),
 'F-BEDROOM-2-WC':Object.freeze({
  mount:Object.freeze([106.361,-9.36,-Math.PI/2]),
  partition:Object.freeze([107.23,-9.72,.015,.56]),solid:false
 }),
 'G-MAID-WC-SH':Object.freeze({
  mount:Object.freeze([110.067,-10.70,Math.PI/2]),
  partition:Object.freeze([109.35,-11.414,.085,.46]),solid:true
 })
});
