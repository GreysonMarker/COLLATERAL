import assert from 'node:assert/strict';
import * as T from './dist/vendor/three.module.js';
import {impactSequence,IMPACT_PALETTES} from './dist/impact-sequence.js';
import {IMPACT_PROFILES} from './dist/impact-profiles.js';
import {createTitanImpactFX} from './dist/titan-impact-fx.js';
for(const p of IMPACT_PROFILES){let previous=null,peaked=false;for(let i=0;i<1000;i++){const s=impactSequence(i/1000,p.hold);assert(Object.values(s).every(Number.isFinite));assert(s.envelope>=0&&s.envelope<=1);if(previous){assert(s.expansion>=previous.expansion);if(s.envelope<previous.envelope)peaked=true;if(peaked)assert(s.envelope<=previous.envelope+1e-8);for(const k of Object.keys(s))assert(Math.abs(s[k]-previous[k])<.05,'continuous effect timing');}previous=s;}assert.equal(previous.envelope,0);}
assert.equal(new Set(IMPACT_PALETTES.map(p=>p.join())).size,12);
const scene=new T.Scene(),fx=createTitanImpactFX(scene),point=new T.Vector3(1,2,3),dir=new T.Vector3(0,0,1);let count=0;scene.traverse(()=>count++);
fx.hit(point,dir,0);fx.update(.07);const root=scene.children[0].children[0],before=root.children[0].matrix.clone();root.updateMatrixWorld(true);const scale=root.children[0].scale.clone();fx.update(.13);assert(!root.children[0].scale.equals(scale),'arcs evolve during hold');assert(root.position.equals(point));
for(let i=0;i<100;i++){fx.hit(point,dir,i%12);fx.update(.01);}let after=0;scene.traverse(o=>{after++;if(o.isMesh)assert.equal(o.material.depthTest,true);});assert.equal(after,count,'fixed pool');assert(fx.activeCount<=6);fx.update(1);assert.equal(fx.activeCount,0);fx.reset();fx.dispose();assert.equal(scene.children.length,0);
console.log('PASS: twelve palettes, continuous expansion, single brightness envelope without pulses, animated world geometry, depth-tested pooled effects and cleanup.');
