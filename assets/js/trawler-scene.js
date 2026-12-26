import * as T from '../vendor/three/three.module.min.js';
import { buildTrawler } from './trawler-model.js';
import { makeWater } from './trawler-water.js';

// Churning water follows the actual shape of the bow at the waterline.
// These two low strips overlap the base of the hull and break its silhouette.
function foam() {
  const pos=[],uv=[],indices=[];
  const keel=[[-6.2,0],[-6.02,.19],[-5.69,.45],[-5.36,.78],[-4.88,1.09],
    [-4.31,1.32],[-3.58,1.48],[-2.8,1.54],[-1.95,1.56],[4.3,1.56],
    [5.22,1.48],[5.94,1.3],[6.36,1.12],[7.7,.93]];
  for(const s of [-1,1]) {
    const start=pos.length/3;
    for(const [x,w] of keel) {
      const i=pos.length/3;
      const bow=Math.exp(-.6*(x+5.9)**2);
      pos.push(x-.09,.15+.26*bow,s*(w+.15),
        x-.15,-.17,s*(w+.33+.46*bow));
      uv.push(x,1,x,0);
      if(i!==start) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p; uniform float time;
      float hash(vec2 q){
        vec3 a=fract(vec3(q.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 q) {
        vec2 i=floor(q), f=fract(q);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        float n=noise(vec2(p.x*3.-time*2.,p.y*6.))*.45+
          noise(vec2(p.x*17.-time*5.,p.y*18.))*.3+
          noise(vec2(p.x*56.-time*8.,p.y*45.))*.25;
        float falloff=smoothstep(.02,.53,p.y)*(1.-smoothstep(.59,.98,p.y));
        float surge=exp(-.51*(p.x+5.7)*(p.x+5.7));
        float a=smoothstep(.29,.83,n)*falloff*(.54+.62*surge);
        gl_FragColor=vec4(.74,.87,.94,a*(1.-smoothstep(5.4,7.6,p.x)));
      }`
  });
  const result=new T.Mesh(geo,material);
  result.renderOrder=6;
  return result;
}

// heading, elevation, horizontal focus, vertical focus and magnification
const views={
  deck:[.45,.29,.19,2.34,1.015],
  bridge:[.65,.19,-.80,2.52,1.088],
  engine:[.14,.085,-.04,2.41,1.03],
  factory:[.205,.11,.34,2.38,1.03],
  cabins:[.31,.155,-.43,2.47,1.055],
  cadet:[.53,.32,-.69,2.18,1.052],
  general:[.46,.21,0,2.45,.99]
};

// Seconds of visible activity. Both fleets share the same light and sea.
function dusk(seconds) {
  const phase=seconds%52;
  return T.MathUtils.smoothstep(phase,9,21)*(1-T.MathUtils.smoothstep(phase,34,48));
}

export function makeScene(canvas,gl,{tour=false,fleet='fish',viewport,background,startTime=0}={}) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-8.1,8.1,3.98,-3.98,.1,95);
  const models=new Map();
  function model(kind) {
    if(!models.has(kind)) models.set(kind,buildTrawler(tour,kind==='crab'));
    return models.get(kind);
  }
  let {vessel,elements}=model(fleet);
  const wash=foam();
  const water=makeWater();
  scene.add(vessel,water,wash);
  const sky=new T.HemisphereLight(0xc5deff,0x7197b8,1.21);
  const key=new T.DirectionalLight(0xfff1d8,1.83);
  key.position.set(-8,9,6);
  const rim=new T.DirectionalLight(0xffc079,2.43);
  rim.position.set(6,4,-6);
  // Key light and hull move together. The equipment shadow map is static.
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-7.9,right:7.9,bottom:-7.9,top:7.9,near:.1,far:28});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.018;
  key.shadow.bias=-.00043;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  vessel.add(key,key.target);
  scene.add(sky,rim);
  // Reuse the map in hull coordinates so shadows stay on the same planks
  // while the ship rolls or travels, without re-baking every frame.
  const localShadow=new T.Matrix4(), inverse=new T.Matrix4();
  function drawShip() {
    const bake=renderer.shadowMap.needsUpdate;
    vessel.updateMatrixWorld(true);
    if(!bake) key.shadow.matrix.multiplyMatrices(localShadow,inverse.copy(vessel.matrixWorld).invert());
    renderer.render(scene,camera);
    if(bake) localShadow.multiplyMatrices(key.shadow.matrix,vessel.matrixWorld);
  }
  const attributes=['deck','bridge','engine','factory'];
  if(tour) attributes.push('cabins','cadet');
  const state=[...views.general,...attributes.map(()=>0)];
  // Move out, exchange the geometry at zero opacity, then settle back.
  // Reversing the selector mid-motion simply reverses the same travel.
  let position=Number(fleet==='crab'), destination=position;
  function setFleet(kind,instant=false) {
    destination=Number(kind==='crab');
    if(instant) position=destination;
  }
  function changeHull(dt,softEntry) {
    const sign=Math.sign(destination-position);
    if(sign) position+=sign*Math.min(Math.abs(destination-position),dt/.82);
    const kind=position<.5?'fish':'crab';
    if(kind!==fleet) {
      scene.remove(vessel);
      fleet=kind;
      ({vessel,elements}=model(fleet));
      vessel.add(key,key.target);
      scene.add(vessel);
      renderer.shadowMap.needsUpdate=true;
      // On slower GPUs let the compositor ease the new view into place.
      if(softEntry && viewport?.animate) {
        viewport.animate([{opacity:.15,translate:'3% 0'},{opacity:1,translate:'0 0'}],
          {duration:420,easing:'ease-out'});
      }
    }
    const distance=kind==='fish'?-position:1-position;
    const offset=T.MathUtils.smoothstep(Math.abs(distance),0,.5);
    vessel.position.x=water.position.x=wash.position.x=Math.sign(distance)*offset*1.35;
    if(viewport && (offset || viewport.style.opacity)) viewport.style.opacity=offset?String(1-offset):'';
  }
  let dark=dusk(startTime);
  function lighting() {
    dark=dusk(elapsed+startTime);
    const shade=String(Math.round(dark*100)/100);
    if(background && shade!==background.style.getPropertyValue('--dusk')) {
      background.style.setProperty('--dusk',shade);
    }
    water.material.uniforms.night.value=dark;
    sky.intensity=1.21-.75*dark;
    key.intensity=1.83-1.42*dark;
    rim.intensity=2.43-.68*dark;
    rim.color.setRGB(1-.67*dark,.527-.08*dark,.191+.81*dark);
    elements.lights.visible=dark>.01;
    elements.lights.material.opacity=dark;
  }
  const point=new T.Vector3();
  let elapsed=0, progress=1, from=state.slice(), to=state.slice();
  let px=0, py=0;
  function pose(name,instant) {
    from=state.slice();
    to=[...views[name],...attributes.map(key=>key===name?1:0)];
    progress=instant ? 1 : 0;
  }
  function size(width,lowPower=false) {
    const resolution=Math.round(lowPower?Math.min(width,870):Math.min(1750,Math.max(660,width*Math.max(1.5,devicePixelRatio))));
    renderer.setSize(resolution,Math.round(resolution*3.98/8.1),false);
  }
  // Move the existing camera to a window on the accommodation deck.
  // Leave the selected station and user rotation intact for the return trip.
  function approach(t) {
    const aspect=canvas.width/canvas.height;
    const [heading,pitch,x,y,zoom]=state;
    const focus=1-(1-t)**3;
    const angle=T.MathUtils.clamp(heading+px,-.31,.77)*(1-focus);
    const tilt=T.MathUtils.clamp(pitch+py,.055,.38)*(1-focus);
    point.set(-2.765,2.145,1.27).applyMatrix4(vessel.matrixWorld);
    point.x=T.MathUtils.lerp(x,point.x,focus);
    point.y=T.MathUtils.lerp(y,point.y,focus);
    point.z*=focus;
    camera.top=8.1/aspect;
    camera.bottom=-camera.top;
    key.shadow.intensity=1-T.MathUtils.smoothstep(t,.42,.8);
    camera.zoom=zoom*Math.pow(122,t*t);
    camera.position.set(point.x-32*Math.sin(angle),point.y+32*Math.tan(tilt),point.z+32*Math.cos(angle));
    camera.lookAt(point);
    camera.updateProjectionMatrix();
    drawShip();
  }
  function frame(dt,dx,dy,moving,lowPower) {
    key.shadow.intensity=1;
    camera.top=3.98;
    camera.bottom=-3.98;
    elapsed+=moving && !lowPower?dt:0;
    wash.material.uniforms.time.value=water.material.uniforms.time.value=elapsed;
    progress=Math.min(1,progress+dt/.82);
    const u=progress*progress*(3-2*progress);
    for(let i=0;i<state.length;i++) state[i]=T.MathUtils.lerp(from[i],to[i],u);
    const [heading,pitch,x,y,zoom]=state;
    if(!moving || lowPower) position=destination;
    changeHull(dt,moving && lowPower);
    lighting();
    for(let index=0;index<attributes.length;index++) {
      const name=attributes[index], amount=state[5+index];
      const area=elements[name];
      if(name==='deck') {
        // A single lit surface avoids z-fighting and additive overexposure.
        const warmth=amount*(1-.45*dark);
        area.material.emissive.setRGB(.24*warmth+.025*dark,.133*warmth+.014*dark,.022*warmth);
        continue;
      }
      const accent=name==='bridge' ? .78 : name==='cabins' ? .32 : name==='cadet' ? .57 : 1;
      area.material.opacity=amount*accent+dark*(1-amount)*(name==='bridge' ? .21 : 0);
      area.visible=area.material.opacity>.001;
      const lid=elements[name+'Lid'];
      if(lid) {
        lid.material.opacity=1-amount*.956;
        area.material.emissive.setRGB(.092,.038,.005);
      }
    }
    const damp=moving?1-Math.exp(-dt*7):1;
    px+=(dx-px)*damp;
    py+=(dy-py)*damp;
    const angle=tour ? T.MathUtils.clamp(heading+px,-.31,.77) : T.MathUtils.clamp(heading+px,-.45,1.02);
    const elevation=T.MathUtils.clamp(pitch+py,.055,.38);
    camera.zoom=zoom;
    camera.position.set(x-32*Math.sin(angle),y+32*Math.tan(elevation),32*Math.cos(angle));
    camera.lookAt(x,y,0);
    camera.updateProjectionMatrix();
    vessel.position.y=moving ? .03*Math.sin(elapsed*1.52) : 0;
    vessel.rotation.x=moving ? .014*Math.sin(elapsed*1.26) : 0;
    vessel.rotation.z=moving ? .006*Math.sin(elapsed*1.43+.4) : 0;
    drawShip();
  }
  function project(coords) {
    point.set(...coords).applyMatrix4(vessel.matrixWorld).project(camera);
    return [(1+point.x)*.5,(1-point.y)*.5];
  }
  return {pose,size,frame,project,setFleet,approach,renderer,get darkness(){return dark;}};
}
