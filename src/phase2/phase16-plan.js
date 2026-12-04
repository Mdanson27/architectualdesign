// Coordinates are metres in the unshifted IFC X/Z system. Polygons follow
// inside wall faces; access points are walking targets, separate from beds.
export const BEDROOMS = [
  {id:'F-MASTER',label:'Master bedroom',level:'first',area:35,guid:'2PcY9PPLv9nunsoCesQNL5',
   outline:[[112.40,-9.24],[119.72,-9.24],[119.72,-4.49],[112.40,-4.49]],
   width:1.70,length:2.02,angle:Math.PI,center:[116.75,-5.62],sides:[-.99,1.01],
   entrance:'0whBkx5f5FpRgFR0PhBcbL',wardrobe:[117.15,-12.55],bath:[113.44,-12.22]},
  {id:'G-BEDROOM',label:'Ground-floor bedroom',level:'ground',area:20,guid:'3i6C5GLYbF4QLVUzZHeHnu',
   outline:[[114.41,-13.64],[118.60,-13.64],[118.60,-9.45],[112.91,-9.45],[112.91,-11.01],[114.41,-11.01]],
   width:1.50,length:1.98,angle:Math.PI,center:[117.22,-10.57],sides:[.98],
   entrance:'1$ZYqkIFDFWP_mxOZd3ZB5',wardrobe:[114.62,-10.55],bath:[113.48,-12.30]},
  {id:'F-BEDROOM-2',label:'First-floor bedroom · 17 m²',level:'first',area:17,guid:'2Y6HI1szbE9xQhqOAK810X',
   outline:[[108.30,-14.34],[112.22,-14.34],[112.22,-11.30],[110.07,-11.30],[110.07,-10.21],[106.36,-10.21],[106.36,-11.86],[108.30,-11.86]],
   width:1.50,length:1.96,angle:-Math.PI/2,center:[111.12,-13.28],sides:[-.83,.99],
   entrance:'1q5R_hJzr5RAwWpf8bPlFV',wardrobe:[111.08,-12.01],bath:[108.73,-9.32]},
  {id:'F-BEDROOM-3',label:'First-floor bedroom · 13 m²',level:'first',area:13,guid:'283eZVy1z10wR4NnM8vNQR',
   outline:[[107.85,-2.76],[112.19,-2.76],[112.19,.56],[110.07,.56],[110.07,-.16],[107.85,-.16]],
   width:1.22,length:1.82,angle:0,center:[110.29,-1.74],sides:[-.79],
   entrance:'0vkTkPWHfAtQLRoIkUR6zs',wardrobe:[111.22,-.88],bath:[106.89,-1.55]},
  {id:'G-MAID',label:'Maid’s bedroom',level:'ground',area:11,guid:'3EC9pToLXAZAixMMlGmzE9',
   outline:[[108.30,-14.34],[112.22,-14.34],[112.22,-11.22],[110.28,-11.22],[110.28,-11.85],[108.30,-11.85]],
   width:1.04,length:1.90,angle:-Math.PI/2,center:[111.13,-13.25],sides:[-.76],
   entrance:'1Nv4lT5n5BGvY10NYkNJMQ',wardrobe:[110.75,-12.10],bath:[108.64,-10.91]}
];
export const MASTER_BATH = {
  id:'F-MASTER-BATH',level:'first',bounds:[112.44,115.57,-13.63,-11.22],
  label:'Master bathroom · S1 11 m² W.I.C label clarified by client',shower:false
};
