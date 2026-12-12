// Arcade destruction material data. It controls fragments, not hero damage or
// whether the existing structural support solver decides to collapse a floor.
export const fractureProfiles = {
 concrete: {colors:['#b6ac98','#898378','#d1c7b0'], dust:'#bfb19a', finish:[.91,.02], shards:1, spread:.68, spin:5.5, drag:.22, bounce:.22, slide:.52, life:7},
 brick:    {colors:['#94554a','#ba745b','#d18f70'], dust:'#b78268', finish:[.94,.0], shards:1.12, spread:.78, spin:7, drag:.33, bounce:.17, slide:.47, life:6.5},
 glass:    {colors:['#64b7cc','#a1d8e1','#dbf6ef','#5683ac'], dust:'#c6e3e8', finish:[.17,.38], shards:1.4, spread:1.35, spin:12, drag:1.4, bounce:.12, slide:.40, life:3.4},
 steel:    {colors:['#66788d','#a2afbf','#424f62'], dust:'#8993a1', finish:[.34,.68], shards:.72, spread:.50, spin:3.4, drag:.10, bounce:.43, slide:.71, life:7},
};

export function fractureKind(material) {
 const kind=material?.userData?.fractureKind;
 return Object.hasOwn(fractureProfiles,kind)?kind:'concrete';
}

// Prefer the surface actually struck. Picking the first building material
// would give a glass penthouse and its concrete roof the same response.
export function impactFractureKind(building,point,hint=null){
 if(!building)return 'concrete';
 let closest=Infinity,kind='concrete';
 for(const solid of building.damageSkins||[]){
  const distance=Math.hypot(Math.max(solid.x1-point.x,0,point.x-solid.x2),
   Math.max(solid.y1-point.y,0,point.y-solid.y2),Math.max(solid.z1-point.z,0,point.z-solid.z2));
  if(distance<.42&&distance<closest){closest=distance;kind=solid.fractureKind;}
 }
 if(closest<Infinity)return kind;
 // If actor collision supplied the real collider, prefer it to a nearby trim.
 if(hint?.fractureKind&&!hint.cell)return hint.fractureKind;
 // An opened building exposes its concrete core, not a new glass curtain wall.
 let best=null;
 for(const s of building.solids){
  const {x,y,z}=point;
  const outside=Math.hypot(Math.max(s.x1-x,0,x-s.x2),Math.max(s.y1-y,0,y-s.y2),Math.max(s.z1-z,0,z-s.z2));
  const inside=Math.min(x-s.x1,s.x2-x,y-s.y1,s.y2-y,z-s.z1,s.z2-z);
  // On tapered towers use true facade planes, not their empty bounding corners.
  let distance=outside||inside;
  if(s.kind==='convex'&&s.planes?.length){let edge=-Infinity;for(const plane of s.planes)edge=Math.max(edge,plane.distanceToPoint(point));distance=Math.abs(edge);}
  if(distance<closest){closest=distance;best=s;}
 }
 return closest<3.2?best?.fractureKind||'concrete':'concrete';
}

export function cellFractureKind(cell){
 let material=null,weight=0;
 for(const [candidate,surface] of cell.surfaces){
  if(surface.p.length>weight){weight=surface.p.length;material=candidate;}
 }
 return fractureKind(material);
}

// Cheap swept slab/convex collision for a few large cosmetic fragments. Small
// particles stay on the existing ground-only path; no actor or network state.
export function traceFracture(world,start,end,radius,ignore,result,query){
 let best=1;
 result.hit=false;
 const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
 const candidates=world.nearbyBounds(
  Math.min(start.x,end.x)-radius,Math.min(start.z,end.z)-radius,
  Math.max(start.x,end.x)+radius,Math.max(start.z,end.z)+radius,
  Math.min(start.y,end.y)-radius,Math.max(start.y,end.y)+radius,false,query,
 );
 for(const solid of candidates){
  if(!solid.building||solid.building===ignore||solid.disabled||solid.fallingSection)continue;
  let enter=0,exit=best,nx=0,ny=0,nz=0,bad=false;
  const planes=solid.kind==='convex'?solid.planes:null;
  for(let i=0;i<(planes?.length||6);i++){
   let x=0,y=0,z=0,k;
   if(planes){const p=planes[i];({x,y,z}=p.normal);k=p.constant;}
   else if(i===0){x=-1;k=solid.x1;}else if(i===1){x=1;k=-solid.x2;}
   else if(i===2){y=-1;k=solid.y1;}else if(i===3){y=1;k=-solid.y2;}
   else if(i===4){z=-1;k=solid.z1;}else{z=1;k=-solid.z2;}
   const d=x*start.x+y*start.y+z*start.z+k-radius,v=x*dx+y*dy+z*dz;
   if(Math.abs(v)<1e-8){if(d>0){bad=true;break;}continue;}
   const t=-d/v;
   if(v<0&&t>enter){enter=t;nx=x;ny=y;nz=z;}
   else if(v>0&&t<exit)exit=t;
   if(enter>exit){bad=true;break;}
  }
  if(bad||enter<=0||enter>=best)continue; // already inside, moving out
  const p=result.point.copy(start).lerp(end,Math.min(1,enter+.001));
  if(solid.building.pendingCuts&&!world.sphereSolid(p,radius+.01,solid))continue;
  best=enter;result.hit=true;result.normal.set(nx,ny,nz);
 }
 result.fraction=best;
 return result.hit;
}
