import * as T from '../vendor/three/three.module.min.js';

// Metres, facing the porthole at -Z. The same room folds out for four people.
// Batch all rigid fittings per hinge, including their bevels and paint.
export function makeCabin(renderer) {
  const room=new T.Scene();
  const camera=new T.PerspectiveCamera(33,1,.04,30);
  const wood=0xb87845, trim=0xe6b574, navy=0x173951, blue=0x2d6078;
  const brass=0xe4ac52, steel=0x91a9b3, white=0xeee7d6, dark=0x132e3d;
  const joints=[], walls=[];
  const phong=new T.MeshPhongMaterial({vertexColors:true,specular:0x151515,shininess:18});
  const lit=new T.MeshBasicMaterial({vertexColors:true});
  const cube=new T.BoxGeometry();
  const round=new T.BoxGeometry(1,1,1,3,3,3);
  const cylinder=new T.CylinderGeometry(1,1,1,14);
  const circle=new T.CylinderGeometry(1,1,1,64);
  const tint=new T.Color(), vertex=new T.Vector3(), normal=new T.Vector3();
  const rotation=new T.Euler();
  const half=new T.Vector3(), core=new T.Vector3(), axis=new T.Vector3();
  const batches=new Map();

  function batch(parent=room,x=0,y=0,z=0,material=phong) {
    const mesh=new T.Mesh(new T.BufferGeometry(),material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    batches.set(mesh,{pos:[],norm:[],col:[],idx:[]});
    return mesh;
  }
  function shape(group,geo,color,x,y,z,w,h,d,r=0,rx=0,ry=0) {
    const {pos,norm,col,idx}=batches.get(group);
    const base=pos.length/3, a=geo.attributes;
    half.set(w,h,d).multiplyScalar(.5);
    core.copy(half).addScalar(-r);
    rotation.set(rx,ry,0);
    tint.set(color);
    for(let i=0;i<a.position.count;i++) {
      vertex.fromBufferAttribute(a.position,i);
      if(r) {
        // Round the edges of a three-segment box, keeping the large faces flat.
        for(const k of ['x','y','z']) {
          const s=Math.sign(vertex[k]);
          axis[k]=s*core[k];
          normal[k]=Math.abs(vertex[k])>.4?s:0;
        }
        normal.normalize();
        vertex.copy(axis).addScaledVector(normal,r);
      } else {
        vertex.set(vertex.x*w,vertex.y*h,vertex.z*d);
        normal.fromBufferAttribute(a.normal,i);
      }
      vertex.applyEuler(rotation);
      pos.push(vertex.x+x,vertex.y+y,vertex.z+z);
      normal.applyEuler(rotation).toArray(norm,norm.length);
      tint.toArray(col,col.length);
    }
    for(const i of geo.index.array) idx.push(i+base);
  }
  const box=(g,c,x,y,z,w,h,d,r=0,ry=0)=>shape(g,r?round:cube,c,x,y,z,w,h,d,r,0,ry);
  const rod=(g,c,x,y,z,r,h,rx=0)=>shape(g,cylinder,c,x,y,z,r,h,r,0,rx);
  const disc=(g,c,x,y,z,r,h)=>shape(g,circle,c,x,y,z,r,h,r,0,Math.PI/2);
  const fixed=batch(), glow=batch(room,0,0,0,lit);
  const roof=batch();
  box(roof,white,0,2.485,0,3.8,.12,3.2);
  for(const z of [-1.32,-.15,1.05]) box(roof,steel,0,2.413,z,3.8,.036,.03);
  const tau=Math.PI*2;
  const horizontal=Math.PI/2;

  // Sectioned hull, plank floor, non-slip runner and rear bulkhead.
  box(fixed,dark,0,-.12,0,3.83,.21,3.28,.045);
  box(fixed,brass,0,-.067,1.643,3.78,.022,.012);
  for(let i=-9;i<=9;i++) {
    box(fixed,[0xb87e52,0xc38958,0xb47c50,0xc99160][(i+9)%4],i*.195,-.018,0,.191,.042,3.12);
  }
  box(fixed,navy,0,.013,.21,1.26,.018,2.1);
  for(const s of [-1,1]) {
    box(fixed,blue,.58*s,.024,.21,.019,.004,2.08);
    for(const offset of [.87,.93,.97]) box(fixed,offset===.93?trim:blue,0,.024,.21+offset*s,1.24,.004,.024);
  }
  box(fixed,white,0,1.21,-1.56,3.82,2.46,.11,.015);
  box(fixed,blue,0,.45,-1.48,3.69,.9,.08);
  box(fixed,trim,0,.91,-1.46,3.69,.05,.09,.009);
  for(let i=-2;i<=2;i++) box(fixed,0xbcb7a5,i*.42,1.66,-1.503,.009,1.47,.007);
  box(fixed,navy,0,2.43,-1.54,3.87,.083,.18,.018);
  box(fixed,brass,0,2.37,-1.466,3.8,.031,.023);

  // Porthole, flange and dogs.
  disc(fixed,navy,0,1.61,-1.47,.545,.105);
  disc(fixed,brass,0,1.61,-1.40,.501,.072);
  disc(fixed,dark,0,1.61,-1.35,.438,.064);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    rod(fixed,0x96602f,.47*Math.cos(a),1.61+.47*Math.sin(a),-1.355,.015,.029,horizontal);
  }
  const outside=new T.Mesh(new T.CircleGeometry(.407,64),new T.ShaderMaterial({
    uniforms:{night:{value:0},offset:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float night,offset;
      void main(){
        vec2 q=p+vec2(offset,0.);
        float sun=length(q-vec2(.65,.65));
        vec3 sky=mix(vec3(1.,.86,.64),vec3(.29,.69,.97),smoothstep(.45,1.07,q.y));
        sky=mix(sky,vec3(.035,.12,.25)+.14*(1.-q.y),night);
        sky+=vec3(.92,.9,.72)*(1.-smoothstep(.063,.074,sun)+.18*exp(-5.*sun));
        float peak=.43+sin(q.x*8.)*.047+sin(q.x*21.)*.018;
        if(q.y<peak)sky=mix(vec3(.38,.57,.67),vec3(.043,.13,.24),night);
        if(q.y<.392){
          float wave=sin(q.y*93.+sin(q.x*16.)+2.*sin(q.y*38.+q.x*5.));
          sky=mix(vec3(.03,.38,.55),vec3(.01,.13,.24),night)+wave*.04+q.y*.19;
          sky+=vec3(1.,.9,.68)*smoothstep(.53,1.,wave)*exp(-9.*abs(q.x-.65));
        }
        gl_FragColor=vec4(sky,1.);
      }`
  }));
  outside.position.set(0,1.61,-1.311);
  room.add(outside);

  // Writing desk and stool in the shared passage.
  box(fixed,wood,0,.79,-1.16,1.54,.088,.64,.018);
  box(fixed,trim,0,.835,-1.16,1.55,.026,.64,.01);
  box(fixed,blue,0,.695,-1.09,1.42,.12,.44);
  box(fixed,brass,0,.695,-.858,.25,.021,.033);
  for(const s of [-1,1]) {
    box(fixed,navy,s*.65,.36,-1.16,.077,.72,.54);
    for(const z of [-.67,-.36]) rod(fixed,wood,s*.173,.232,z,.026,.426);
  }
  box(fixed,wood,0,.45,-.515,.445,.07,.421,.028);
  box(fixed,blue,0,.511,-.515,.458,.105,.431,.046);
  box(fixed,navy,-.32,.865,-1.06,.25,.038,.327,.012,-.19);
  box(fixed,white,-.32,.89,-1.06,.233,.014,.294,0,-.19);
  for(let i=0;i<5;i++) box(fixed,steel,-.304-i*.006,.899,-1.136+i*.03,.155,.003,.006,0,-.19);
  rod(fixed,white,.419,.92,-1.1,.063,.144);
  rod(fixed,0x613620,.419,.994,-1.1,.053,.004);
  for(const y of [.89,.956]) box(fixed,white,.494,y,-1.1,.059,.014,.019);
  box(fixed,white,.523,.923,-1.1,.012,.08,.019);

  function bedding(g,s,x) {
    box(g,white,x,.112,0,.866,.156,2.014,.055);
    box(g,0x306283,x,.163,.241,.88,.143,1.562,.063);
    box(g,0x467e99,x,.185,-.443,.885,.132,.197,.046);
    box(g,0xeff3e8,x,.235,-.762,.625,.186,.353,.089,.055*s);
    // Folded wool blanket at the foot.
    box(g,navy,x,.211,.704,.887,.118,.433,.048);
    for(const z of [.576,.61]) box(g,trim,x,.271,z,.83,.006,.014);
  }
  for(const s of [-1,1]) {
    const x=s*1.299;
    const wall=batch();
    walls.push({s,wall});
    box(wall,0xe5e2d4,1.868*s,1.205,0,.112,2.44,3.102);
    box(wall,blue,1.81*s,.49,0,.039,.98,3.1);
    box(wall,trim,1.79*s,.984,0,.06,.051,3.1);
    box(wall,navy,1.865*s,2.43,0,.172,.081,3.18,.014);
    box(wall,navy,1.865*s,1.18,1.555,.172,2.47,.07);
    for(const z of [-.89,.2,1.29]) box(wall,0xb7b8ac,1.81*s,1.69,z,.01,1.39,.018);

    // Individual lockers, vents and a warm reading light for each bunk.
    box(fixed,wood,1.305*s,1.174,-1.207,1.029,2.343,.571,.02);
    box(fixed,navy,1.305*s,.542,-.92,.963,1.05,.05);
    for(const dx of [-.238,.238]) {
      box(fixed,blue,x+dx,1.708,-.924,.451,1.156,.062,.015);
      box(fixed,brass,x+dx*.32,1.552,-.864,.024,.195,.04,.008);
      for(let j=0;j<4;j++) box(fixed,dark,x+dx,2.05+j*.043,-.891,.237,.019,.016);
    }
    box(fixed,trim,x,1.113,-.907,1.013,.048,.118,.008);
    box(fixed,wood,x,.997,-.888,.388,.133,.067,.018);
    box(glow,0xffdc92,x,.976,-.838,.339,.09,.054,.021);
    const lamp=new T.PointLight(0xffbb66,.51,1.24,1.62);
    lamp.position.set(x,.957,-.709);
    room.add(lamp);

    box(fixed,dark,x,.106,.183,.842,.212,2.02,.022);
    box(fixed,wood,x,.27,.183,.953,.33,2.12,.025);
    box(fixed,trim,x,.427,.183,.969,.051,2.138,.012);
    for(const z of [-.302,.648]) {
      box(fixed,trim,s*.816,.265,z,.032,.222,.898,.014);
      box(fixed,navy,s*.795,.311,z,.019,.043,.19);
    }
    box(fixed,blue,x,.262,1.25,.84,.209,.029,.012);
    box(fixed,brass,x,.305,1.27,.216,.037,.021);
    bedding(batch(room,0,.433,.18),s,x);
    box(fixed,wood,x,.52,1.196,.971,.18,.091,.022);

    for(const z of [-.805,1.135]) {
      box(fixed,wood,s*1.751,.953,z,.117,.923,.096,.008);
      rod(fixed,brass,s*1.73,1.437,z,.052,.109,horizontal);
    }
    // A real hinged upper berth. The rail retracts and the ladder swings
    // under the berth before it closes against the bulkhead.
    const bunk=batch(room,s*1.74,1.435,.18);
    const bx=-s*.441;
    box(bunk,wood,bx,0,0,.95,.092,2.11,.018);
    box(bunk,trim,bx,.029,0,.96,.035,2.122,.009);
    box(bunk,0xcb915a,bx,-.053,0,.797,.025,1.965,.01);
    box(bunk,navy,bx-s*.259,-.072,-.015,.042,.034,.32,.012);
    bedding(bunk,s,bx);
    for(const z of [-1.025,1.025]) box(bunk,wood,bx,.154,z,.955,.315,.063,.012);
    const rail=batch(bunk,-s*.91,0,-.343);
    for(const z of [-.626,.626]) rod(rail,brass,0,.23,z,.023,.47);
    for(const y of [.288,.451]) rod(rail,y>.4?brass:steel,0,y,0,.027,1.294,horizontal);
    const ladder=batch(bunk,-s*.979,-.078,.762);
    for(const z of [-.19,.19]) rod(ladder,steel,0,-.655,z,.025,1.315);
    for(let i=0;i<5;i++) rod(ladder,brass,0,-.119-i*.274,0,.023,.4,horizontal);
    for(const z of [-.19,.19]) box(bunk,brass,-s*.945,-.062,.762+z,.113,.05,.058,.008);
    joints.push({s,bunk,rail,ladder});
  }
  for(const [mesh,{pos,norm,col,idx}] of batches) {
    for(const [name,values] of [['position',pos],['normal',norm],['color',col]])
      mesh.geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
    mesh.geometry.setIndex(idx);
  }
  batches.clear();

  // Local contact shadows are fixed. No shadow map update on camera moves.
  const source=document.createElement('canvas');
  source.width=source.height=96;
  const ctx=source.getContext('2d');
  const shade=ctx.createRadialGradient(48,48,3,48,48,48);
  shade.addColorStop(0,'#000918bc');
  shade.addColorStop(.58,'#00091870');
  shade.addColorStop(1,'#00091800');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,96,96);
  const contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(source),transparent:true,depthWrite:false});
  const quad=new T.PlaneGeometry(1,1);
  function shadow(x,y,z,w,d) {
    const plane=new T.Mesh(quad,contact);
    plane.rotation.x=-horizontal;
    plane.position.set(x,y,z);
    plane.scale.set(w,d,1);
    room.add(plane);
  }
  shadow(0,.026,-.56,.94,.81);
  shadow(0,.026,-1.28,2.5,1.23);
  shadow(.42,.85,-1.1,.24,.21);
  for(const s of [-1,1]) {
    shadow(s*1.16,.027,.02,1.32,3.45);
    shadow(s*1.3,.027,.96,1.47,1.105);
    shadow(s*1.3,.597,-.55,.88,.63);
  }
  const ambient=new T.HemisphereLight(0xfffaff,0x897864,1.7);
  const light=new T.DirectionalLight(0xffedd4,1.67);
  light.position.set(-2.2,4,2.9);
  const fill=new T.PointLight(0x9fe5ff,1.35,3.7,1.65);
  fill.position.set(0,1.52,-1.073);
  const ceiling=new T.PointLight(0xffbf78,.76,4.3,1.5);
  ceiling.position.set(0,2.37,.38);
  room.add(ambient,light,fill,ceiling);

  const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
  function draw(beds,inside,turn,night,arrival=0) {
    const aspect=renderer.domElement.width/renderer.domElement.height;
    const spread=smooth(beds,0,.64);
    for(const {s,bunk,rail,ladder} of joints) {
      bunk.rotation.z=-s*horizontal*(1-spread);
      bunk.position.x=s*mix(1.47,1.74,spread);
      ladder.rotation.z=s*horizontal*(1-smooth(beds,.6,.87));
      ladder.scale.y=.56+.44*smooth(beds,.83,1);
      rail.scale.y=Math.max(.01,smooth(beds,.58,1));
    }
    ambient.intensity=night ? .53 : 1.55;
    light.intensity=night ? .29 : 1.45;
    fill.intensity=night ? .23 : 1.22;
    ceiling.intensity=night?2.45:.47;
    outside.material.uniforms.night.value=night?1:0;
    outside.material.uniforms.offset.value=-.16*turn;
    // Dolly from a cutaway above the deck to a person's eye line in the aisle.
    const angle=mix(-.178+turn-.39*arrival,.04+turn*.12,inside);
    const radius=Math.max(7.23,8.45/aspect);
    const distance=mix(radius+.67*arrival,1.61,inside);
    camera.aspect=aspect;
    camera.fov=mix(34,Math.max(58,85/aspect),inside);
    camera.position.set(distance*Math.sin(angle),mix(1.07+radius*.55,1.56,inside),distance*Math.cos(angle));
    camera.lookAt(Math.sin(turn)*inside*2.35,mix(.92,1.027,inside),-1.11*inside);
    roof.visible=camera.position.y<2.416;
    camera.updateProjectionMatrix();
    for(const {s,wall} of walls) wall.visible=camera.position.x*s<1.78;
    renderer.render(room,camera);
  }
  // Compile without drawing into the ship's visible framebuffer.
  function prepare() {
    renderer.compileAsync?.(room,camera).catch(()=>{});
  }
  return {draw,prepare};
}
