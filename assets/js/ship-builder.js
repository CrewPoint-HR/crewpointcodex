// Static ship fittings share a vertex-coloured buffer per moving or lit part.
import * as T from '../vendor/three/three.core.min.js';
const ivory=0xeee9d9, lead=0x77919a, rope=0x354752;
const v = xyz => new T.Vector3(...xyz);
const up = new T.Vector3(0,1,0);

export function shipBuilder() {
  const batches = new Map();
  const pivots = new Map();
  let part = 'ship';
  const cube = new T.BoxGeometry();
  const sphere = new T.SphereGeometry(1,12,8);
  const rod = new T.CylinderGeometry(1,1,1,12);
  const tint = new T.Color();
  const point = new T.Vector3();
  const normal = new T.Vector3();
  const matrix = new T.Matrix4();
  const basis = new T.Matrix3();
  const orientation = new T.Quaternion();
  const scale = new T.Vector3();

  function batch() {
    if (!batches.has(part)) batches.set(part,{p:[], n:[], c:[], i:[]});
    return batches.get(part);
  }
  function shape(geo, color, pos, size, rotation) {
    const {p,n,c,i} = batch();
    const base = p.length/3;
    const attr = geo.attributes;
    matrix.compose(pos,rotation,scale.set(...size));
    basis.getNormalMatrix(matrix);
    tint.set(color);
    for (let j=0;j<attr.position.count;j++) {
      point.fromBufferAttribute(attr.position,j).applyMatrix4(matrix).toArray(p,p.length);
      normal.fromBufferAttribute(attr.normal,j).applyNormalMatrix(basis).toArray(n,n.length);
      tint.toArray(c,c.length);
    }
    for (const index of geo.index.array) i.push(index+base);
  }
  function box(color,x,y,z,w,h,d,rz=0,rx=0,ry=0) {
    shape(cube,color,new T.Vector3(x,y,z),[w,h,d],orientation.setFromEuler(new T.Euler(rx,ry,rz)));
  }
  function ball(color,x,y,z,a,b=a,c=a) {
    shape(sphere,color,new T.Vector3(x,y,z),[a,b,c],orientation.identity());
  }
  function tube(color,r,a,b) {
    const start=v(a), end=v(b), dir=end.clone().sub(start);
    shape(rod,color,start.lerp(end,.5),[r,dir.length(),r],orientation.setFromUnitVectors(up,dir.normalize()));
  }
  function face(color,a,b,c,d) {
    const data=batch(), offset=data.p.length/3;
    const na = v(b).sub(v(a)).cross(v(c).sub(v(a))).normalize();
    tint.set(color);
    for (const vertex of [a,b,c,d]) {
      data.p.push(...vertex);
      na.toArray(data.n,data.n.length);
      tint.toArray(data.c,data.c.length);
    }
    data.i.push(offset,offset+1,offset+2,offset+2,offset+3,offset);
  }
  function rail(a,b,h=.2,step=.37) {
    const d=v(a).distanceTo(v(b)), count=Math.ceil(d/step);
    const at=(t,height)=>v(a).lerp(v(b),t).addScaledVector(up,height).toArray();
    tube(ivory,.014,at(0,h),at(1,h));
    tube(lead,.009,at(0,h*.53),at(1,h*.53));
    for (let i=0;i<=count;i++) tube(ivory,.012,at(i/count,0),at(i/count,h));
  }
  function cable(a,b,sag,r=.01) {
    let last=a;
    for (let i=1;i<=12;i++) {
      const t=i/12, next=v(a).lerp(v(b),t).toArray();
      next[1]-=4*sag*t*(1-t);
      tube(rope,r,last,next);
      last=next;
    }
  }

  return {box,ball,tube,face,rail,cable,shape,
    part(name,pivot) {
      part=name;
      if(pivot) pivots.set(name,pivot);
    },
    // Pure data. Transfer these buffers to the renderer without serialising
    // thousands of fittings or copying the vertex arrays a second time.
    finish(label) {
      const parts=[];
      for(const [name,{p,n,c,i}] of batches) {
        const pivot=pivots.get(name);
        if(pivot) {
          for(let j=0;j<p.length;j++) p[j]-=pivot[j%3];
        }
        const sphere=new T.Box3().setFromArray(p).getBoundingSphere(new T.Sphere());
        parts.push({name,pivot,center:sphere.center.toArray(),radius:sphere.radius,
          p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),
          i:p.length/3>=65535?new Uint32Array(i):new Uint16Array(i)});
      }
      return {parts,label};
    }
  };
}

export function assemble({parts,label:mark}) {
  const vessel=new T.Group();
  const {x=-3.25,y=.676,z=1.571,width=1.56,yaw=-.065}=mark || {};
  const elements = {};
  for(const {name,pivot,center,radius,p,n,c,i} of parts) {
    const geometry=new T.BufferGeometry();
    for(const [key,values] of [['position',p],['normal',n],['color',c]]) {
      geometry.setAttribute(key,new T.BufferAttribute(values,3));
    }
    geometry.setIndex(new T.BufferAttribute(i,1));
    geometry.boundingSphere=new T.Sphere(new T.Vector3(...center),radius);
    const solid=!!pivot||name==='ship'||name==='deck';
    const mat=new T.MeshPhongMaterial({
      vertexColors:true,side:T.DoubleSide,specular:0x233440,shininess:27,
      transparent:!solid,depthWrite:solid||name.endsWith('Lid'),forceSinglePass:true
    });
    if (['bridge','cabins','cadet','lights','pump','reefer'].includes(name)) {
      mat.emissive.set(0xff9418);
      mat.blending=T.AdditiveBlending;
    }
    const mesh=new T.Mesh(geometry,mat);
    if(pivot) mesh.position.fromArray(pivot);
    mesh.castShadow=name==='ship';
    mesh.receiveShadow=solid;
    mesh.name=name;
    mesh.renderOrder=name.endsWith('Lid') ? 3 : 1;
    vessel.add(mesh);
    elements[name]=mesh;
  }

  const paintName=new T.Mesh(new T.PlaneGeometry(width,width*.186),lettering());
  paintName.position.set(x,y,z);
  paintName.rotation.y=yaw;
  vessel.add(paintName);
  return {vessel,elements};
}

// All five hulls carry the same wordmark. Rasterise and upload it once.
let paint;
function lettering() {
  if(paint) return paint;
  const label=document.createElement('canvas');
  label.width=512;
  label.height=96;
  const brush=label.getContext('2d');
  brush.font='bold 73px sans-serif';
  brush.fillStyle='#fff9e3';
  brush.textAlign='center';
  brush.fillText('CREWPOINT',256,74,490);
  const texture=new T.CanvasTexture(label);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  paint=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.94});
  return paint;
}
