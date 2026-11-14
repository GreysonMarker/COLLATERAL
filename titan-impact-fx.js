import {impactProfile} from './impact-profiles.js';
import {impactSequence,IMPACT_PALETTES} from './impact-sequence.js';
import * as T from './vendor/three.module.js';
// Six reusable world-space sequences. All geometry depth-tests against the city.
// No animation/physics writes, dynamic lights, geometry allocation or full-screen flash.
export function createTitanImpactFX(scene){
 const group=new T.Group();scene.add(group);const slots=[];
 const arcGeo=new T.RingGeometry(.965,1,48,1,0,Math.PI*1.4),shardGeo=new T.ConeGeometry(1,1,3),coreGeo=new T.SphereGeometry(1,12,8);
 const material=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false,depthTest:true,toneMapped:false});
 for(let i=0;i<6;i++){
  const root=new T.Group(),core=new T.Mesh(coreGeo,material('#b9faff')),arcs=[];
  for(let j=0;j<3;j++){const m=new T.Mesh(arcGeo,material('#42daff'));root.add(m);arcs.push(m);}
  const shards=new T.InstancedMesh(shardGeo,material('#75eaff'),24);shards.instanceMatrix.setUsage(T.DynamicDrawUsage);shards.frustumCulled=false;root.add(core,shards);root.visible=false;group.add(root);slots.push({root,core,arcs,shards,age:10,hold:.35,index:0});
 }
 let index=0;const dummy=new T.Object3D(),zAxis=new T.Vector3(0,0,1),color=new T.Color();
 function draw(r){
  const age=r.age,seq=impactSequence(age,r.hold),release=seq.release;
  if(age>r.hold+.32){r.root.visible=false;return;}r.root.visible=true;
  const envelope=seq.envelope,progress=seq.t,travel=seq.travel;
  r.core.scale.set(1.4+seq.compression*1.8,1.4+seq.compression*1.8,.3+seq.compression*.6);
  r.core.material.opacity=.3*envelope*seq.compression;
  for(let j=0;j<3;j++){
   const arc=r.arcs[j],radius=1.2+(7+3*j)*seq.bloom+(15+j*5)*release;
   arc.scale.set(radius,radius*(.75+.1*j),1);arc.position.z=j*.3+release*5;
   arc.rotation.set(.18*Math.sin(travel+j),.2*Math.cos(travel+j),r.index*.7+j*2.1+travel*(j%2?-.7:.8));
   arc.material.opacity=envelope*(.6-j*.12);
  }
  for(let j=0;j<24;j++){
   const n=j/24,angle=n*Math.PI*2+r.index*.47+Math.sin(progress*2+n*7)*.1;
   const distance=.7+(3+(j%7))*seq.bloom+(8+j%5)*release;
   dummy.position.set(Math.cos(angle)*distance,Math.sin(angle)*distance,Math.sin(j*2.3)*2*progress+release*8);
   dummy.rotation.set(0,0,angle-Math.PI/2);dummy.scale.set(.035+.04*(j%3),(.5+seq.streak*2+release*3)*(1-j%3*.15),.06);dummy.updateMatrix();r.shards.setMatrixAt(j,dummy.matrix);
  }
  r.shards.instanceMatrix.needsUpdate=true;r.shards.material.opacity=envelope*.8;
 }
 return {hit(point,direction,variant=0){const r=slots[index++%slots.length],profile=impactProfile(variant),palette=IMPACT_PALETTES[profile.index];r.age=0;r.hold=profile.hold;r.index=profile.index;r.root.position.copy(point);r.root.quaternion.setFromUnitVectors(zAxis,direction.clone().normalize());r.core.material.color.setHex(palette[0]).lerp(color.setHex(0xffffff),.5);r.shards.material.color.setHex(palette[1]);for(let j=0;j<3;j++)r.arcs[j].material.color.setHex(palette[j%2]);draw(r);},
 update(dt){for(const r of slots){if(r.age>r.hold+.32)continue;r.age+=dt;draw(r);}},
 reset(){for(const r of slots){r.age=10;r.root.visible=false;}},
 dispose(){group.removeFromParent();arcGeo.dispose();shardGeo.dispose();coreGeo.dispose();for(const r of slots){r.core.material.dispose();r.shards.material.dispose();for(const arc of r.arcs)arc.material.dispose();}},
 get activeCount(){return slots.filter(r=>r.root.visible).length;}};
}
