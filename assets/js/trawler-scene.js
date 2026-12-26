import * as T from '../vendor/three/three.module.min.js';
import { buildTrawler } from './trawler-model.js';

// Transparent strips of reflected light, hull shadow and foam. Generated once
// in ship coordinates so the wake follows the heading on each camera change.
function buildWake() {
  const image=document.createElement('canvas');
  image.width=1024;
  image.height=384;
  const ctx=image.getContext('2d');
  let seed=5;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const shadow=ctx.createRadialGradient(512,192,60,512,192,502);
  shadow.addColorStop(0,'#00080ff0');
  shadow.addColorStop(.71,'#000b17ba');
  shadow.addColorStop(1,'#00081000');
  ctx.save();
  ctx.translate(0,104);
  ctx.scale(1,.46);
  ctx.fillStyle=shadow;
  ctx.fillRect(0,-320,1024,1100);
  ctx.restore();
  for(let i=0;i<6400;i++) {
    const t=random(), x=130+t*791;
    const spread=random()**2;
    const radius=87*Math.min(1,Math.sqrt(t*3.1))*(1-.12*t);
    const depth=radius+(5+25*t+98*Math.exp(-t*16))*spread+random()*11;
    const y=192+(i%2===0 ? -1:1)*depth;
    ctx.fillStyle=i%4===0?'#99d6ec':'#d0ecfa';
    ctx.globalAlpha=(1-spread)*(.10+.58*Math.exp(-t*8)+.16*Math.pow(t,6))*random();
    ctx.fillRect(x-7,y,3+random()*18,random()*4);
  }
  for(let j=0;j<1750;j++) {
    const x=random()*660+166, f=random(), y=269+f*113;
    ctx.fillStyle=x>550?'#d99745':(j%11===1?'#e1edf0':'#154371');
    ctx.globalAlpha=(1-f)*.12*random();
    ctx.fillRect(x+random()*22,y,random()*31,random()*2);
  }
  const map=new T.CanvasTexture(image);
  map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(17.2,6.6),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.94}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(.2,-.04,0);
  mesh.renderOrder=-5;
  return mesh;
}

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

export function makeScene(canvas,gl,{tour=false}={}) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-8.1,8.1,3.98,-3.98,.1,95);
  const {vessel,elements}=buildTrawler(tour);
  const wash=foam();
  scene.add(vessel,buildWake(),wash);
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
  const attributes=['deck','bridge','engine','factory'];
  if(tour) attributes.push('cabins','cadet');
  const state=[...views.general,...attributes.map(()=>0)];
  let dark=0, targetLight=0;
  function night(enabled,instant=false) {
    targetLight=enabled?1:0;
    if(instant) dark=targetLight;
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
  function frame(dt,dx,dy,moving,lowPower) {
    elapsed+=moving && !lowPower?dt:0;
    wash.material.uniforms.time.value=elapsed;
    progress=Math.min(1,progress+dt/.82);
    const u=progress*progress*(3-2*progress);
    for(let i=0;i<state.length;i++) state[i]=T.MathUtils.lerp(from[i],to[i],u);
    const [heading,pitch,x,y,zoom]=state;
    if(tour) {
      dark=T.MathUtils.lerp(dark,targetLight,1-Math.exp(-dt*7));
      sky.intensity=1.21-.75*dark;
      key.intensity=1.83-1.42*dark;
      rim.intensity=2.43-.68*dark;
      rim.color.setRGB(1-.67*dark,.527-.08*dark,.191+.81*dark);
      elements.lights.visible=dark>.01;
      elements.lights.material.opacity=dark;
    }
    for(let index=0;index<attributes.length;index++) {
      const name=attributes[index], amount=state[5+index];
      const area=elements[name];
      const accent=name==='bridge' ? .78 : name==='deck' ? .37 : name==='cabins' ? .32 : name==='cadet' ? .57 : 1;
      area.material.opacity=amount*accent+dark*(1-amount)*(name==='deck' ? .13 : name==='bridge' ? .21 : 0);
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
    renderer.render(scene,camera);
  }
  function project(coords) {
    point.set(...coords).applyMatrix4(vessel.matrixWorld).project(camera);
    return [(1+point.x)*.5,(1-point.y)*.5];
  }
  return {pose,size,frame,project,night};
}
