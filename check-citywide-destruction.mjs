import assert from 'node:assert/strict';
import * as T from './dist/vendor/three.module.js';
import {CollisionWorld,convexCollider} from './dist/collision.js';
import {createDestruction} from './dist/destruction.js';
import {fractureProfiles,impactFractureKind,traceFracture} from './dist/fracture-materials.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

function sample(x,z,kind,{w=20,h=24,convex=false}={}){
 const material=new T.MeshBasicMaterial();material.userData.fractureKind=kind;
 const indexed=convex?new T.CylinderGeometry(w*.32,w*.5,h,12):new T.BoxGeometry(w,h,w);
 const matrix=new T.Matrix4().makeTranslation(x,h/2,z);
 const geometry=indexed.toNonIndexed().applyMatrix4(matrix);
 const building={x,z,ranges:[{m:material,b:{geometry},start:0,end:geometry.attributes.position.count}],solids:[],active:false};
 const s=convex?convexCollider(indexed,matrix):{x1:x-w/2,x2:x+w/2,y1:0,y2:h,z1:z-w/2,z2:z+w/2};
 Object.assign(s,{building,fractureKind:kind});building.solids.push(s);
 return {building,s,material,point:V(s.x1,h*.52,z),direction:V(1,0,0)};
}

assert(fractureProfiles.steel.bounce>fractureProfiles.concrete.bounce);
assert(fractureProfiles.glass.life<fractureProfiles.brick.life);
const residential=sample(-809,601,'brick',{w:21,h:13});
residential.building.damageSkins=[{x1:-819.65,x2:-819.5,y1:4,y2:6,z1:599,z2:603,fractureKind:'glass'}];
assert.equal(impactFractureKind(residential.building,V(-819.57,5,601),residential.s),'glass');
assert.equal(impactFractureKind(residential.building,V(-819.6,8,601)),'brick');
const downtown=sample(0,0,'glass',{w:21,h:46,convex:true});
const office=sample(626,-723,'concrete',{w:21,h:28});
const rooftop=sample(-509,-511,'steel',{w:21,h:17});
const samples=[downtown,residential,office,rooftop];

for(const mobile of [false,true]){
 const scene=new T.Scene(),world=new CollisionWorld(samples.map(o=>o.s),()=>0),heard=[];
 const d=createDestruction(scene,world,{concrete:office.material,roofmat:rooftop.material,mobile,
  audio:{destruction(p,severe,kind){if(!severe)heard.push(kind);}}});
 for(const [i,{building,point,direction}] of samples.entries()){
  const probe=point.clone().addScaledVector(direction,3),spared=point.clone().add(V(7));spared.y=1;
  assert(world.sphereHit(probe,.25,false),'intact facade blocks the opening');
  assert(world.sphereHit(spared,.25,false),'adjacent wall is solid');
  const before=d.stats.removedSections,bursts=heard.length;
  if(i===1){
    assert.equal(d.heat(point.clone().addScaledVector(direction,-1),direction,19,.8),0);
  }else{
    d.punch(building,point,direction,'serious',{origin:point.clone().addScaledVector(direction,-1),width:4,reach:14,spread:.02});
  }
  assert(!world.sphereHit(probe,.25,false),'a cold hit opens collision before the render queues finish');
  assert(world.sphereHit(spared,.25,false),'cold hit does not clear an adjacent wall');
  for(let frame=0;frame<120&&!building.active;frame++)d.update(1/60,point);
  assert(building.active&&d.stats.removedSections>before,'damage reaches the same engine at any map coordinate');
  assert(!world.sphereHit(probe,.25,false),'authoritative opening remains after preparation '+i+' '+mobile);
  assert(world.sphereHit(spared,.25,false),'adjacent wall still solid after preparation '+i+' '+mobile);
  assert.equal(heard.length,bursts+1,'no duplicate building impact burst after a cold hit resolves');
 }
 assert(d.stats.materialBursts.glass&&d.stats.materialBursts.brick&&d.stats.materialBursts.concrete&&d.stats.materialBursts.steel);
 // Cosmetic cleanup must not respawn the standing collision.
 for(let frame=0;frame<780;frame++)d.update(1/60,office.point);
 assert.equal(d.stats.debris,0);
 assert(!world.sphereHit(office.point.clone().add(V(3)),.25,false));
 d.reset();
 for(const {point} of samples)assert(world.sphereHit(point.clone().add(V(3)),.25,false),'explicit reset restores original collision');
 assert.equal(d.stats.activeBuildings,0);
}

const wall=sample(20,0,'concrete',{w:4,h:12}),world=new CollisionWorld([wall.s],()=>0);
const hit={point:V(),normal:V()},q=new Set();
assert(traceFracture(world,V(15,5,0),V(26,5,0),.25,null,hit,q),'fast fragment cannot tunnel through a neighboring facade');
assert(Math.abs(hit.fraction-.25)<1e-8);
assert.deepEqual(hit.normal.toArray(),[-1,0,0]);
assert(!traceFracture(world,V(15,5,0),V(26,5,0),.25,wall.building,hit,q),'a fragment can leave its source');
wall.s.disabled=true;
assert(!traceFracture(world,V(15,5,0),V(26,5,0),.25,null,hit,q),'removed solids cannot deflect debris');

console.log('PASS: citywide glass/brick/concrete/steel; cold punch and beam collision; persistent holes and reset; swept debris; desktop/mobile budgets.');

// A cold large tower that was hit first must not monopolize the queue, and
// visit/mesh work must never restore either building's standing collision.
{
 const far=sample(850,950,'glass',{w:117,h:270,convex:true});
 const near=sample(0,0,'brick',{w:21,h:14});
 const scene=new T.Scene(),world=new CollisionWorld([far.s,near.s],()=>0);
 const d=createDestruction(scene,world,{concrete:near.material,roofmat:far.material,mobile:true});
 for(const t of [far,near]){
  d.punch(t.building,t.point,t.direction,'serious',{
   origin:t.point.clone().add(V(-1)),width:4.4,reach:25,spread:0,
  });
  assert(!world.sphereHit(t.point.clone().add(V(3)),.25,false));
 }
 let nearFrame=-1,farFrame=-1;
 for(let i=0;i<400;i++){
  d.update(1/60,near.point);
  if(nearFrame<0&&near.building.active)nearFrame=i;
  if(farFrame<0&&far.building.active)farFrame=i;
  if(nearFrame>=0&&farFrame>=0)break;
 }
 assert(nearFrame>=0&&(farFrame<0||nearFrame<farFrame),'nearby wreckage completes its first stage before a previously queued giant');
 assert(!world.sphereHit(near.point.clone().add(V(3)),.25,false),'mesh replacement preserves the hole');
 // Moving the prewarm target to the distant tower may evict speculative work,
 // never an active damaged building.
 for(let i=0;i<90;i++){d.prepareNearby(1/60,far.point,V(),[far.building,near.building]);d.update(1/60,far.point);}
 assert(!world.sphereHit(near.point.clone().add(V(3)),.25,false),'coming back must not respawn damaged walls');
 d.reset();
 assert(world.sphereHit(near.point.clone().add(V(3)),.25,false));
}
{
 const a={active:false},b={active:true},cell={x:0,y:0,z:0,center:V(2.1,2.1,2.1)};
 const world=new CollisionWorld([],()=>-100),probe=V(2,2,2);
 const part={x1:0,x2:4,y1:0,y2:4,z1:0,z2:4,cell};
 world.addStatic({...part,building:a});
 assert(!world.sphereHit(probe,.25,false),'preparation cannot leak collision');
 a.active=true;
 assert(world.sphereHit(probe,.25,false));
 world.addStatic({...part,building:b});
 world.removeFragments(a);
 assert(world.sphereHit(probe,.25,false),'removing stale fragments does not delete a neighboring owner');
 world.removeFragments(b);
 assert(!world.sphereHit(probe,.25,false));
}
console.log('PASS: nearby damage is prioritized; standing damage survives travel; speculative collision stays off; bucket cleanup is building-scoped.');
