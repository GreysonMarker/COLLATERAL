import {impactSequence,IMPACT_PALETTES} from './impact-sequence.js';
import * as T from './vendor/three.module.js';
// RGBA8, two bounded targets; no bloom, float buffers or scene-wide mask traversal.
export function createImpactRenderer(renderer,{mobile=false,reducedMotion=false}={}){
 const source=new T.WebGLRenderTarget(1,1),mask=new T.WebGLRenderTarget(1,1);
 const post=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={source:{value:source.texture},mask:{value:mask.texture},center:{value:new T.Vector2(.5,.5)},axis:{value:new T.Vector2(1,0)},aspect:{value:1},age:{value:0},hold:{value:.35},variant:{value:0},laser:{value:0},strength:{value:1},paper:{value:new T.Color()},ink:{value:new T.Color()},phase:{value:new T.Vector4()},motion:{value:new T.Vector4()},texel:{value:new T.Vector2()}};
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 varying vec2 vUv;uniform sampler2D source,mask;uniform vec2 center,axis,texel;uniform float aspect,age,hold,variant,laser,strength;uniform vec3 paper,ink;uniform vec4 phase,motion;
 float hash(float n){return fract(sin(n*127.1)*43758.5453);}
 float stroke(float x,float w){return 1.-smoothstep(w,w+.003,abs(x));}
 void main(){
 vec2 p=(vUv-center)*vec2(aspect,1.);float r=length(p),a=atan(p.y,p.x),x=dot(p,axis),y=dot(p,vec2(-axis.y,axis.x));
 float release=phase.y,envelope=phase.z,front=phase.w,travel=motion.w;
 vec3 live=texture2D(source,vUv).rgb;float silhouette=texture2D(mask,vUv).r;
 // Actual character contours, not a flat symbol floating over the image.
 float outer=max(max(texture2D(mask,vUv+vec2(texel.x*2.,0.)).r,texture2D(mask,vUv-vec2(texel.x*2.,0.)).r),max(texture2D(mask,vUv+vec2(0.,texel.y*2.)).r,texture2D(mask,vUv-vec2(0.,texel.y*2.)).r));
 float edge=clamp(outer-silhouette,0.,1.);
 float rays=0.,cracks=0.,ribbons=0.;
 float count=9.+mod(variant,4.)*2.;
 for(int i=0;i<15;i++){
  float n=float(i);float theta=n*6.283185/count+hash(n+variant*19.)*.3;
  vec2 d=vec2(cos(theta),sin(theta));float along=dot(p,d),across=dot(p,vec2(-d.y,d.x));
  float curl=sin(along*(13.+mod(variant,3.)*4.)-travel*2.+n)*.018*smoothstep(.02,.2,along);
  float tip=front*(.65+hash(n+3.)*.7),tail=max(.015,tip-.13-motion.z*.12);
  float span=smoothstep(tail,tail+.04,along)*(1.-smoothstep(tip,tip+.04,along));
  rays+=stroke(across-curl,.002+hash(n)*.004)*span*step(n,count);
  cracks+=stroke(across-sin(along*39.+n)*.013-sin(along*73.+n)*.006,.002)*smoothstep(.02,.07,along)*(1.-smoothstep(front*.7,front*.85,along))*step(n,5.+mod(variant,4.));
 }
 // Expanding, twisting ribbons keep a continuous shape between frames.
 float bend=sin(a*(3.+mod(variant,4.))+travel*1.6)*(.008+.014*motion.y);
 float arcGate=.35+.65*smoothstep(-.65,.45,sin(a*3.+variant+travel));
 ribbons=stroke(r-front-bend,.004)*arcGate+stroke(r-front*.7+bend,.002)*.65;
 float core=exp(-r*r/(.0009+.003*motion.x))*(.5+.5*motion.x);
 float wake=stroke(y-sin(x*16.-travel*3.)*.014,.008)*(1.-smoothstep(.1,.65,abs(x)))*motion.z;
 vec3 hot=mix(paper,ink,smoothstep(.02,.45,r));
 float focus=1.-smoothstep(.18,.8,r);
 // Keep scene geometry readable; color treatment follows contact outward.
 float luma=dot(live,vec3(.2126,.7152,.0722));
 vec3 grade=mix(live,live*.55+hot*luma*.45,.3*focus);
 vec3 glow=hot*(rays*.8+ribbons*.62+cracks*.32+wake*.6)+vec3(.85,.96,1.)*core*.6;
 glow+=mix(hot,vec3(1.),.32)*edge*(.6+.4*motion.y);
 // Energy crawls along the victim silhouette while the body itself remains unchanged.
 float contourFlow=.5+.5*sin((x+y)*35.-travel*4.);
 glow+=hot*silhouette*contourFlow*.13*focus;
 float weight=envelope;
 if(laser>.5){
  float stream=stroke(y-sin(x*19.-age*3.)*.018,.013)+stroke(y+.045-sin(x*23.-age*2.)*.01,.004);
  float beamFocus=1.-smoothstep(.08,.45,abs(y));
  glow=vec3(.04,.48,1.)*(stream*.7+ribbons*.22+rays*.25)+vec3(.3,.95,1.)*edge*.75;
  glow+=vec3(.1,.65,1.)*silhouette*(.12+.06*sin(x*24.-age*3.));
  grade=mix(live,live*vec3(.72,.9,1.1),beamFocus*.3);weight=1.;
 }
 // Soft highlight compression avoids white clipping or alternating exposures.
 vec3 enhanced=grade+glow/(1.+glow)*.9;
 gl_FragColor=vec4(mix(live,enhanced,strength*weight),1.);
 #include <colorspace_fragment>
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);post.add(quad);
 const white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});const size=new T.Vector2(),point=new T.Vector3(),tip=new T.Vector3(),clear=new T.Color();
 return {render(scene,view,effect,fallback){if(!effect){fallback();return;}point.copy(effect.point).project(view);if(point.z>1||point.z< -1||Math.abs(point.x)>1.4||Math.abs(point.y)>1.4){fallback();return;}
 renderer.getDrawingBufferSize(size);const factor=Math.min(1,(mobile?900:1440)/Math.max(size.x,size.y));const w=Math.max(1,Math.round(size.x*factor)),h=Math.max(1,Math.round(size.y*factor));if(source.width!==w||source.height!==h){source.setSize(w,h);mask.setSize(w,h);}
 uniforms.center.value.set(point.x*.5+.5,point.y*.5+.5);tip.copy(effect.point).add(effect.direction).project(view);uniforms.axis.value.set((tip.x-point.x)*view.aspect,tip.y-point.y);if(uniforms.axis.value.lengthSq()<.00001)uniforms.axis.value.set(1,0);else uniforms.axis.value.normalize();
 uniforms.aspect.value=view.aspect;uniforms.age.value=effect.age;uniforms.hold.value=effect.profile.hold;uniforms.variant.value=effect.profile.index;uniforms.laser.value=+effect.laser;uniforms.strength.value=effect.fade*(reducedMotion?.28:1);const palette=IMPACT_PALETTES[effect.profile.index],seq=impactSequence(effect.age,effect.profile.hold,effect.laser);uniforms.paper.value.setHex(palette[0]);uniforms.ink.value.setHex(palette[1]);uniforms.phase.value.set(seq.t,seq.release,seq.envelope,seq.expansion);uniforms.motion.value.set(seq.compression,seq.bloom,seq.streak,seq.travel);uniforms.texel.value.set(1/w,1/h);
 const previous=renderer.getRenderTarget(),override=scene.overrideMaterial,background=scene.background,layers=view.layers.mask,alpha=renderer.getClearAlpha(),auto=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate;renderer.getClearColor(clear);const changed=[];
 try{renderer.autoClear=true;renderer.setRenderTarget(source);renderer.render(scene,view);
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;view.layers.set(30);effect.visual?.traverse(o=>{if(o.isMesh){changed.push([o,o.layers.mask]);o.layers.enable(30);}});scene.overrideMaterial=white;scene.background=null;renderer.setClearColor(0,1);renderer.setRenderTarget(mask);renderer.render(scene,view);
 view.layers.mask=layers;scene.overrideMaterial=override;scene.background=background;renderer.setRenderTarget(previous);renderer.render(post,camera);
 }finally{for(const [o,m]of changed)o.layers.mask=m;view.layers.mask=layers;scene.overrideMaterial=override;scene.background=background;renderer.setClearColor(clear,alpha);renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadow;renderer.shadowMap.needsUpdate=needs;renderer.setRenderTarget(previous);}},
 dispose(){source.dispose();mask.dispose();material.dispose();white.dispose();quad.geometry.dispose();}};
}
