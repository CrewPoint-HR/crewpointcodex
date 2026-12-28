import * as T from '../vendor/three/three.module.min.js';
import { buildTrawler } from './trawler-model.js?v=bridge2';
import { buildTanker, buildTransport } from './tanker-model.js?v=transport1';
import { buildContainer } from './container-model.js';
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

const tankerViews={
  deck:[.41,.317,-.08,2.56,1.025],
  bridge:[.52,.137,.43,2.76,1.06],
  engine:[.095,.074,.33,2.61,1.005],
  pump:[.255,.346,-.10,2.50,1.039],
  cabins:[.18,.148,.30,2.61,1.03],
  cadet:[.49,.236,-.55,2.48,1.036],
  general:[.4,.255,0,2.555,1.014]
};

const transportViews={
  ...tankerViews,
  deck:[.39,.245,-.10,2.56,1.024],
  cold:[.12,.078,.09,2.55,1.01],
  general:[.39,.187,0,2.605,1.025]
};

const worldViews={
  deck:[.449,.215,-.12,2.69,1.06],
  bridge:[.535,.117,.37,2.865,1.077],
  engine:[.087,.077,.20,2.739,.998],
  reefer:[.215,.203,.04,2.702,1.026],
  cabins:[.115,.133,.09,2.753,1.008],
  cadet:[.561,.281,-.48,2.735,1.071],
  general:[.324,.226,0,2.741,.99]
};

// Seconds of visible activity. All fleets share the same light and sea.
function dusk(seconds) {
  const phase=seconds%52;
  return T.MathUtils.smoothstep(phase,9,21)*(1-T.MathUtils.smoothstep(phase,34,48));
}

export function makeScene(canvas,gl,{tour=false,fleet='fish',viewport,background,startTime=0,lowPower=false}={}) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-8.1,8.1,3.98,-3.98,.1,95);
  const models=new Map();
  function model(kind) {
    if(!models.has(kind)) {
      const build={fish:buildTrawler,transport:buildTransport,crab:buildTrawler,tanker:buildTanker,world:buildContainer}[kind];
      models.set(kind,build(tour,kind==='crab'));
    }
    return models.get(kind);
  }
  // Delay hull construction until the first frame. In software mode a
  // visitor can read every job or visit the cabin without building a ship.
  let vessel,elements;
  const wash=foam();
  const water=makeWater();
  scene.add(water,wash);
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
  renderer.shadowMap.enabled=!lowPower;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  scene.add(sky,rim);
  // Reuse the map in hull coordinates so shadows stay on the same planks
  // while the ship rolls or travels, without re-baking every frame.
  const localShadow=new T.Matrix4(), inverse=new T.Matrix4();
  function drawShip() {
    if(!renderer.shadowMap.enabled) return renderer.render(scene,camera);
    const bake=renderer.shadowMap.needsUpdate;
    vessel.updateMatrixWorld(true);
    if(!bake) key.shadow.matrix.multiplyMatrices(localShadow,inverse.copy(vessel.matrixWorld).invert());
    renderer.render(scene,camera);
    if(bake) localShadow.multiplyMatrices(key.shadow.matrix,vessel.matrixWorld);
  }
  const attributes=['deck','bridge','engine','factory','pump','reefer','cold'];
  if(tour) attributes.push('cabins','cadet');
  const state=[...views.general,...attributes.map(()=>0)];
  // Exchange hulls in the middle of a short fade. A new selection during
  // travel replaces the pending hull without visiting any intermediate fleet.
  let wanted=fleet, travel=0, direction=1, snap=false;
  const order=['fish','transport','crab','tanker','world'];
  function setFleet(kind,instant=false) {
    wanted=kind;
    if(instant) travel=0;
    snap=instant;
    if(kind!==fleet && !travel) direction=Math.sign(order.indexOf(kind)-order.indexOf(fleet));
  }
  function changeHull(dt,instant) {
    if(wanted!==fleet) travel=Math.min(1,travel+dt/.41);
    else travel=Math.max(0,travel-dt/.41);
    if(instant) travel=0;
    if(!vessel || (wanted!==fleet && (instant || travel===1))) {
      if(vessel) {
        scene.remove(vessel);
        direction=-direction;
        progress=1;
      }
      fleet=wanted;
      ({vessel,elements}=model(fleet));
      vessel.add(key,key.target);
      scene.add(vessel);
      renderer.shadowMap.needsUpdate=true;
      const tanker=fleet==='tanker'||fleet==='transport';
      water.scale.set(fleet==='world'?1.078:tanker?1.045:1,1,tanker || fleet==='world' ? .815 : 1);
      wash.scale.copy(water.scale);
    }
    const fade=T.MathUtils.smoothstep(travel,0,1);
    vessel.position.x=water.position.x=wash.position.x=-direction*fade*1.35;
    if(viewport && (fade || viewport.style.opacity)) viewport.style.opacity=fade?String(1-fade):'';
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
    const angles=wanted==='transport'?transportViews:wanted==='world'?worldViews:wanted==='tanker'?tankerViews:views;
    to=[...angles[name],...attributes.map(key=>key===name?1:0)];
    progress=instant ? 1 : 0;
  }
  function size(width,lowPower=false) {
    const ratio=T.MathUtils.clamp(devicePixelRatio,1.25,1.65);
    const resolution=Math.round(lowPower?Math.min(width,620):Math.min(1440,Math.max(480,width*ratio)));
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
    if(fleet==='world') point.set(3.362,2.825,.821);
    else if(fleet==='tanker'||fleet==='transport') point.set(4.48,2.047,.986);
    else point.set(-2.765,2.145,1.27);
    point.applyMatrix4(vessel.matrixWorld);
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
    changeHull(dt,snap || !moving || lowPower);
    snap=false;
    if(wanted===fleet) progress=Math.min(1,progress+dt/.82);
    const u=progress*progress*(3-2*progress);
    for(let i=0;i<state.length;i++) state[i]=T.MathUtils.lerp(from[i],to[i],u);
    const [heading,pitch,x,y,zoom]=state;
    lighting();
    for(let index=0;index<attributes.length;index++) {
      const name=attributes[index], amount=state[5+index];
      const area=elements[name];
      if(!area) continue;
      if(name==='deck') {
        // A single lit surface avoids z-fighting and additive overexposure.
        const warmth=amount*(1-.45*dark);
        area.material.emissive.setRGB(.24*warmth+.025*dark,.133*warmth+.014*dark,.022*warmth);
        continue;
      }
      const accent=name==='bridge' ? .78 : name==='reefer' ? .305 : name==='pump' ? .52 : name==='cabins' ? .32 : name==='cadet' ? .57 : 1;
      area.material.opacity=amount*accent+dark*(1-amount)*(name==='bridge' ? .21 : 0);
      area.visible=area.material.opacity>.001;
      const lid=elements[name+'Lid'];
      if(lid) {
        lid.material.opacity=1-amount*.956;
        area.material.emissive.setRGB(.092,.038,.005);
      }
    }
    const damp=moving && !lowPower?1-Math.exp(-dt*7):1;
    px+=(dx-px)*damp;
    py+=(dy-py)*damp;
    const angle=tour ? T.MathUtils.clamp(heading+px,-.31,.77) : T.MathUtils.clamp(heading+px,-.45,1.02);
    const elevation=T.MathUtils.clamp(pitch+py,.055,.38);
    // Allow headroom above the aft mast when looking down the full hull.
    camera.zoom=zoom;
    if(fleet==='tanker'||fleet==='transport') {
      camera.zoom=Math.min(zoom,3.88/(Math.cos(elevation)*Math.max(5.86-y,y+.09)+
        Math.sin(elevation)*Math.abs(Math.sin(angle))*(angle>0?5.32:4.2)));
    } else if(fleet==='world') {
      // Keep the long bow, the foam and the mast inside the turning view.
      const ca=Math.cos(angle),sa=Math.sin(angle),ce=Math.cos(elevation),se=Math.sin(elevation);
      const top=ce*(6-y)+se*sa*(3.37-x);
      const bottom=ce*(y+.12)+se*(7*Math.abs(sa)+sa*x+ca*.83);
      const span=Math.max((7.62+x)*ca,(7.47-x)*ca+Math.abs(sa)*1.1);
      camera.zoom=Math.min(zoom,3.82/Math.max(top,bottom),7.94/span);
    }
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
  return {pose,size,frame,project,setFleet,approach,renderer,get fleet(){return fleet;},get darkness(){return dark;}};
}
