// CrewPoint stern trawler. X runs from bow to stern. Y = 0 is the waterline.
// Bake fixed details into vertex-coloured buffers, rather than drawing each
// individual rail post, window and cable as a separate object every frame.
import { rigCrabber } from './crab-deck.js';
import * as T from '../vendor/three/three.module.min.js';

const navy = 0x143a5c, dark = 0x0b2238, steel = 0x48677a, lead = 0x77919a;
const ivory = 0xeee9d9, white = 0xf8f8ed, amber = 0xe89939, orange = 0xdd5220;
const glass = 0x123142, rope = 0x354752, gold = 0xffc153, mint = 0x2a8586;
const v = xyz => new T.Vector3(...xyz);
const up = new T.Vector3(0,1,0);

export function buildTrawler(tour=false,crab=false) {
  const vessel = new T.Group();
  const batches = new Map();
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

  // Hull stations: x on deck, half beam, sheer, stem rake, waterline beam.
  const stations=[
    [-7.15,.016,1.94,.97,.01],[-6.94,.37,1.91,.92,.19],[-6.5,.76,1.83,.81,.45],
    [-5.95,1.05,1.71,.59,.78],[-5.25,1.31,1.59,.37,1.09],[-4.5,1.47,1.51,.19,1.32],
    [-3.65,1.545,1.44,.07,1.48],[-2.8,1.56,1.36,0,1.54],[-1.95,1.56,1.28,0,1.56],
    [-1.4,1.56,1.24,0,1.56],[1.3,1.56,1.24,0,1.56],[1.65,1.56,1.24,0,1.56],
    [4.25,1.56,1.24,0,1.56],[5.3,1.54,1.24,-.08,1.48],[6.26,1.46,1.26,-.32,1.3],[6.84,1.33,1.3,-.48,1.12]
  ];
  function hullPoint([x,width,sheer,rake,beam],height,side) {
    const t=height<1 ? height : 1;
    return [x+rake*(1-t),height<=1?height:1+(sheer-1)*(height-1),side*(beam+(width-beam)*t)];
  }
  const hull=crab?0xb0452e:navy;
  const paint=[[0,.115,crab?dark:0xaf4229],[.115,.16,crab?steel:0xcc6c42],[.16,1,hull],[1,1.28,hull],
    [1.28,1.44,crab?ivory:0xf2b65f],[1.44,1.8,crab?0x782d25:0x26526e],[1.8,2,ivory]];
  for (let i=0;i<stations.length-1;i++) {
    const a=stations[i], b=stations[i+1];
    const mid = i===9 || i===11;
    for (const s of [1,-1]) {
      for (const [low,high,color] of paint) {
        if (mid && s===1 && low===.16) part=i===9?'engineLid':'factoryLid';
        face(color,hullPoint(a,low,s),hullPoint(b,low,s),hullPoint(b,high,s),hullPoint(a,high,s));
        part='ship';
      }
      tube(ivory,.023,hullPoint(a,2,s),hullPoint(b,2,s));
      if (i<6 || i>=11) rail(hullPoint(a,2,s),hullPoint(b,2,s),.18);
      if (i>1 && i<7) tube(steel,.017,hullPoint(a,.92,s),hullPoint(b,.92,s));
    }
    face(i<6?lead:0x516975,hullPoint(a,2,1),hullPoint(b,2,1),hullPoint(b,2,-1),hullPoint(a,2,-1));
  }
  for (const [x,w,h,r,b] of [stations[0],stations.at(-1)]) {
    face(hull,[x+r,0,-b],[x+r,0,b],[x,h,w],[x,h,-w]);
  }
  for (const s of [-1,1]) {
    for (const [x,z] of [[-5.45,1.22],[-4.97,1.36],[-4.53,1.46],[-4.1,1.51],[-3.67,1.55],[-3.24,1.56],[-2.8,1.57]]) {
      ball(0xbfc6bf,x,1.13,s*z,.083,.08,.04);
      ball(dark,x,1.13,s*(z+.014),.064,.062,.04);
    }
    for (const x of [-2.4,-2.05,-1.7,-1.35,-1,-.65,-.3,.05,.4,.75,1.1,1.45,1.8,2.15,2.5,2.85,3.2,3.55,3.9,4.25,4.6,4.95]) {
      box(dark,x,1.035,s*1.564,.17,.053,.015);
    }
    for (const x of [-2.28,-1.49,1.47,4.52,5.1]) {
      box(steel,x,.64,s*1.568,.07,.87,.04);
      box(dark,x,.61,s*1.596,.043,.86,.025);
    }
    // Hull seams, hawse holes and the waterline rubbing strake.
    for(const [x,y,z] of [[-5.22,.857,1.29],[-4.73,.84,1.41],[-4.29,.83,1.47]]) {
      ball(lead,x,y,z*s,.11,.06,.044);
      ball(dark,x,y,(z+.018)*s,.084,.045,.045);
    }
    for (const x of [-1.4,1.58,4.35]) {
      box(lead,x,.917,s*1.564,.15,.044,.019);
      box(amber,x,.958,s*1.57,.11,.025,.02);
    }
    for (let j=0;j<4;j++) {
      box(ivory,4.91,.198+j*.075,s*1.562,.067,.018,.02);
    }
    // Raised foredeck, bollards, anchor pockets and draft marks.
    ball(dark,-5.91,1.3,s*.99,.213,.13,.105);
    tube(lead,.036,[-5.94,1.34,s*1.05],[-5.83,1.06,s*1.01]);
    tube(steel,.065,[-6.02,1.15,s*.95],[-5.7,1.12,s*1.08]);
    for (let j=0;j<7;j++) box(ivory,-4.02-.21*(j/7),.12+j*.077,s*(1.432+j*.008),.064,.021,.028);
    for (const x of [-6.15,-5.71,-5.15]) {
      tube(dark,.06,[x,1.72,s*.62],[x,1.96,s*.62]);
      box(steel,x,1.94,s*.62,.18,.036,.16);
    }
  }
  tube(ivory,.024,[-6.8,1.92,0],[-6.97,2.75,0]);
  cable([-6.97,2.7,0],[-2.07,5.46,0],.22);

  // Stacked accommodation decks with walkways and individual scuttles.
  for (const [x,y,w,d] of [[-2.55,1.63,4.2,2.76],[-2.52,2.12,3.49,2.48],[-2.41,2.59,2.8,2.08]]) {
    box(ivory,x,y,0,w,.5,d);
    box(steel,x,y-.204,0,w+.02,.08,d+.02);
    box(white,x,y+.226,0,w+.19,.078,d+.18);
    for (const s of [1,-1]) {
      for(let j=0;j<Math.floor((w-.24)/.42);j++) {
        const px=x-w/2+.24+j*.42;
        if(j===2) {
          box(lead,px,y-.015,s*(d/2+.01),.24,.39,.021);
          box(glass,px,y+.058,s*(d/2+.03),.134,.115,.013);
        } else {
          box(steel,px,y+.025,s*(d/2+.01),.22,.195,.02);
          box(j%4===0?0xffd797:glass,px,y+.025,s*(d/2+.027),.169,.144,.019);
        }
      }
      rail([x-w/2-.06,y+.25,s*(d/2+.07)],[x+w/2+.06,y+.25,s*(d/2+.07)],.165,.32);
      for (let j=0;j<6;j++) {
        box(glass,x+s*(w/2+.01),y+.05,(j-2.5)*.303,.02,.16,.18);
      }
    }
  }
  // Polygonal wheelhouse with canted glazing and wraparound bridge wings.
  box(steel,-2.55,2.852,0,3.17,.085,3.04);
  box(white,-2.55,2.909,0,3.14,.085,3.04);
  const wheel=[[-4.03,-.89],[-3.57,-1.41],[-1.62,-1.41],[-1.27,-1.02],
    [-1.27,1.02],[-1.62,1.41],[-3.57,1.41],[-4.03,.89]];
  const pane=(a,b,t,y,k)=>[-2.6+(2.6+a[0]+(b[0]-a[0])*t)*k,y,(a[1]+(b[1]-a[1])*t)*k];
  for(let i=0;i<wheel.length;i++) {
    const a=wheel[i],b=wheel[(i+1)%wheel.length];
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.36);
    face(ivory,pane(a,b,0,2.94,.965),pane(a,b,1,2.94,.965),pane(a,b,1,3.11,.965),pane(a,b,0,3.11,.965));
    for(let j=0;j<count;j++) {
      const lo=j/count,hi=(j+1)/count;
      face(j%3===0?0x2a5061:glass,pane(a,b,lo,3.11,.965),pane(a,b,hi,3.11,.965),pane(a,b,hi,3.45,1.03),pane(a,b,lo,3.45,1.03));
      tube(ivory,.02,pane(a,b,lo,3.1,.965),pane(a,b,lo,3.45,1.03));
      tube(0x608096,.012,pane(a,b,lo,3.34,1.014),pane(a,b,hi,3.34,1.014));
    }
    face(white,pane(a,b,0,3.44,1.07),pane(a,b,1,3.44,1.07),pane(a,b,1,3.54,1.07),pane(a,b,0,3.54,1.07));
    face(lead,pane(a,b,0,3.54,1.07),pane(a,b,1,3.54,1.07),[-2,3.54,0],[-3.2,3.54,0]);
    tube(navy,.025,pane(a,b,0,3.488,1.072),pane(a,b,1,3.488,1.072));
  }
  box(lead,-2.58,3.54,0,2.11,.02,2.37);
  for (const s of [-1,1]) {
    rail([-3.55,3.55,s*1.44],[-1.6,3.55,s*1.44],.14);
    box(steel,-2.12,3.63,s*.71,.33,.23,.33);
    ball(white,-2.13,3.88,s*.71,.23,.253,.23);
    ball(s===1?0x63d6a5:orange,-3.6,3.64,s*1.42,.066);
    for(let i=0;i<4;i++) {
      tube(lead,.019,[-3.45+i*.58,3.54,s*1.14],[-3.46+i*.58,3.95+i*.075,s*1.22]);
    }
    tube(steel,.038,[-2.6,3.54,s*.38],[-2.12,4.92,0]);
    cable([-3.91,3.53,s*.85],[-2.08,5.3,0],.09);
  }
  // Mast, navigation lamps, radar and stays.
  tube(ivory,.085,[-2.1,3.54,0],[-2.1,4.95,0]);
  tube(white,.029,[-2.1,4.82,0],[-2.1,5.68,0]);
  for (const [y,w] of [[4.29,1.92],[4.83,1.35],[5.19,.95]]) {
    box(ivory,-2.1,y,0,.098,.047,w);
    for (const s of [-1,1]) {
      tube(lead,.018,[-2.1,y-.28,0],[-2.1,y,s*w*.42]);
      tube(steel,.012,[-2.1,y,s*w*.49],[-2.1,y+.27,s*w*.49]);
      ball(amber,-2.1,y+.27,s*w*.49,.04);
    }
  }
  for(const [x,y,w] of [[-3.4,4.1,1.08],[-2.42,4.67,.81]]) {
    tube(lead,.04,[x,3.54,0],[x,y,0]);
    box(white,x,y,0,w,.064,.09,0,0,.26);
    box(navy,x,y-.06,0,.2,.08,.22);
  }
  ball(orange,-2.1,5.68,0,.06);

  // Exhaust stack with louvres and a pair of small tenders.
  box(ivory,-.44,2.12,0,.913,1.48,1.21);
  box(navy,-.38,2.71,0,.8,1.45,1.07,-.12);
  box(crab?orange:amber,-.33,3.02,0,.82,.16,1.08,-.12);
  box(dark,-.269,3.42,0,.88,.25,1.12,-.12);
  for(const s of [-1,1]) {
    for(let j=0;j<4;j++) box(steel,-.415,2.54+j*.075,s*.544,.46,.032,.02);
    for(const z of [.2,.41]) tube(dark,.095,[-.3,3.46,s*z],[-.21,3.78,s*z]);
    box(lead,-.4,1.62,s*1.04,1.29,.71,.65);
    box(white,-.4,2.05,s*1.04,1.48,.085,.75);
    ball(orange,-.48,2.24,s*1.06,.665,.211,.255);
    ball(0xff8234,-.413,2.34,s*1.06,.385,.206,.238);
    box(glass,-.39,2.406,s*1.281,.284,.094,.022);
    for(const x of [-1.14,.17]) {
      tube(lead,.032,[x,2.05,s*.96],[x,2.62,s*1.28]);
      tube(lead,.032,[x,2.6,s*1.28],[x,2.54,s*1.47]);
    }
  }

  // The actual work surface receives the tint. A second translucent slab
  // would share its lower face with the deck and flicker as the ship rolls.
  part='deck';
  box(0x38545f,3.54,1.256,0,6.11,.04,2.77);
  part='ship';
  if(crab) {
    rigCrabber({box,ball,tube,cable,rail,shape,T});
  } else {
    // Trawl winches, hanging floats, hydraulic crane and stern gantry.
    for (const s of [1,-1]) {
      rail([-.45,1.26,s*1.52],[1.65,1.26,s*1.52],.22,.345);
      for(const x of [1.01,2.05]) {
        box(dark,x,1.36,s*.84,.9,.16,.96);
        tube(mint,.325,[x,1.755,s*.51],[x,1.755,s*1.14]);
        for(let j=0;j<13;j++) {
          const z=s*(.51+.05*j);
          tube(j%3===0?0x236061:0x398782,.334,[x,1.755,z],[x,1.755,z+.027]);
        }
        for(const z of [.48,1.17]) {
          tube(amber,.411,[x,1.755,s*z],[x,1.755,s*(z+.05)]);
          tube(steel,.32,[x,1.755,s*(z+.05)],[x,1.755,s*(z+.07)]);
          tube(dark,.131,[x,1.755,s*(z+.07)],[x,1.755,s*(z+.115)]);
          box(lead,x,1.56,s*(z+.105),.18,.44,.085);
        }
      }
      for (let j=0;j<8;j++) ball(j%2?orange:amber,3.04+j*.172,1.49,s*1.19,.084);
      box(dark,5.62,1.38,s*1.18,1.0,.22,.48);
      box(amber,5.79,2.365,s*1.21,.255,2.116,.255,-.14);
      box(amber,5.48,2.26,s*1.21,.164,2.316,.24,-.442);
      box(lead,6.24,2.16,s*1.21,.122,1.91,.132,.307);
      box(amber,5.88,2.96,s*1.21,.41,.19,.31);
      box(steel,5.96,3.43,s*1.21,.45,.21,.34);
      tube(steel,.048,[5.93,3.53,s*1.2],[5.93,3.98,s*1.2]);
      ball(white,5.93,4.0,s*1.2,.085);
      cable([-2.1,5.16,0],[5.93,3.77,s*1.2],.36,.012);
      cable([2.11,2.04,s*.86],[5.87,3.34,s*.93],.16,.025);
      for(let i=0;i<8;i++) box(steel,5.7+i*.034,1.57+i*.219,s*1.353,.22,.036,.035);
    }
    box(amber,5.935,3.36,0,.37,.325,2.66);
    box(lead,5.88,3.61,0,.18,.11,2.86);
    rail([5.91,3.64,-1.23],[5.91,3.64,1.23],.19,.36);
    for(const z of [-.85,-.37,.37,.85]) {
      tube(dark,.131,[5.91,3.203,z-.07],[5.91,3.203,z+.07]);
      tube(rope,.018,[5.91,3.18,z],[6.68,1.31,z]);
    }
    box(steel,6.35,1.32,0,.92,.16,1.56);
    tube(0x247578,.326,[4.39,1.62,-.91],[4.39,1.62,.91]);
    for(let j=0;j<23;j++){
      const z=-.9+.08*j;
      tube(0x1d515a,.34,[4.39,1.62,z],[4.39,1.62,z+.018]);
    }
    for(const s of [-1,1]) {
      tube(lead,.42,[4.39,1.62,s*.91],[4.39,1.62,s*1.01]);
      box(amber,4.39,1.46,s*1.038,.42,.41,.12);
    }
    // Articulated crane on the far side of the working deck.
    tube(steel,.25,[2.8,1.27,-1.03],[2.8,2.25,-1.03]);
    tube(amber,.31,[2.8,2.16,-1.03],[2.8,2.42,-1.03]);
    box(amber,3.21,2.9,-1.03,.29,1.61,.3,-.64);
    box(amber,4.24,3.08,-1.03,1.53,.216,.244,-.608);
    box(dark,4.92,2.617,-1.03,.64,.117,.127,-.608);
    tube(steel,.067,[2.59,2.36,-1.03],[3.3,3.11,-1.03]);
    tube(lead,.037,[3.19,3.0,-1.03],[3.69,3.49,-1.03]);
    tube(rope,.016,[5.19,2.48,-1.03],[5.19,1.91,-1.03]);
    ball(amber,5.19,1.87,-1.03,.077);
    for(const [x,y] of [[2.83,2.35],[3.66,3.48],[4.82,2.69]]) {
      tube(steel,.135,[x,y,-.84],[x,y,-1.23]);
    }
  }

  // Hull openings are physically recessed bays. The external plates are
  // separate meshes so their opacity can follow the selected job.
  for(const [name,x,w] of [['engine',-.05,2.7],['factory',2.95,2.6]]) {
    part=name;
    box(dark,x,.49,.79,w,1.08,.04);
    box(steel,x,.16,1.16,w,.035,.8);
    for(const y of [.185,.983]) box(gold,x,y,1.565,w,.04,.05);
    for(const s of [-1,1]) {
      box(steel,x+s*w/2,.576,1.17,.04,.85,.77);
      box(gold,x+s*w/2,.58,1.565,.04,.84,.05);
    }
    for(let j=0;j<6;j++) box(lead,x-w/2+.24+j*.42,.57,.84,.048,.8,.046);
    for(let i=0;i<3;i++) box(0xffde81,x-.85+i*.85,.91,1.11,.39,.04,.045);
  }
  part='engine';
  box(lead,-.08,.315,1.27,1.95,.19,.42);
  box(0xa3672b,-.08,.514,1.26,1.81,.27,.39);
  for(let i=0;i<6;i++) {
    const x=-.82+i*.287;
    box(amber,x,.66,1.286,.226,.199,.31);
    box(0xffdaa4,x,.764,1.286,.213,.04,.322);
    tube(lead,.032,[x,.66,1.416],[x+.09,.49,1.492]);
  }
  tube(ivory,.034,[-.93,.48,1.47],[.83,.48,1.47]);
  tube(steel,.144,[.93,.38,1.23],[1.22,.38,1.23]);
  part='factory';
  for(let j=0;j<2;j++) {
    box(lead,2.973,.324+j*.39,1.24,2.34,.097,.488);
    for(let i=0;i<6;i++) {
      box(i%2?mint:amber,2.064+i*.36,.46+j*.39,1.24,.317,.166,.345);
    }
  }
  for(const x of [1.83,2.96,4.11]) box(ivory,x,.583,1.47,.05,.79,.06);

  part='bridge';
  for(let j=0;j<wheel.length;j++){
    const a=wheel[j],b=wheel[(j+1)%wheel.length];
    face(gold,pane(a,b,0,3.12,.976),pane(a,b,1,3.12,.976),pane(a,b,1,3.44,1.039),pane(a,b,0,3.44,1.039));
  }

  if (tour) {
    // Additional work areas for the seafarer tour only.
    part='cabins';
    for (const [x,y,w,d] of [[-2.55,1.63,4.2,2.76],[-2.52,2.12,3.49,2.48]]) {
      box(gold,x,y,d/2+.011,w,.37,.017);
      for (const side of [-1,1]) box(gold,x+side*(w/2+.011),y,0,.017,.37,d);
    }
    part='cadet';
    for(let i=1;i<5;i++){
      const a=stations[i], b=stations[i+1];
      const over=(st,s)=>[st[0],st[2]+.025,st[1]*s];
      face(gold,over(a,1),over(b,1),over(b,-1),over(a,-1));
    }
  }
  // Light individual windows and the floodlights on the gantry after dusk.
  part='lights';
  for (const [x,y,w,d] of [[-2.55,1.63,4.2,2.76],[-2.52,2.12,3.49,2.48],[-2.41,2.59,2.8,2.08]]) {
    for(let j=0;j<Math.floor((w-.24)/.42);j++) {
      if(j===2 || (j+Math.floor(y*6))%5===0) continue;
      box(0xffcd6b,x-w/2+.24+j*.42,y+.025,d/2+.04,.167,.143,.01);
    }
    for(let j=0;j<6;j+=2) box(0xffda8c,x-w/2-.022,y+.05,(j-2.5)*.303,.01,.16,.18);
  }
  for (const side of [1,-1]) {
    ball(white,5.93,4,side*1.2,.09);
    ball(gold,-3.6,3.64,side*1.42,.07);
  }
  for (const x of [-4.56,-3.64,-2.81]) ball(gold,x,1.137,1.591,.048);
  for(const x of [1.01,2.05,3.65,4.94]) ball(gold,x,1.46,1.535,.039);

  const elements = {};
  for(const [name,{p,n,c,i}] of batches) {
    const geometry=new T.BufferGeometry();
    for(const [key,values] of [['position',p],['normal',n],['color',c]]) {
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,3));
    }
    geometry.setIndex(i);
    const solid=name==='ship'||name==='deck';
    const mat=new T.MeshPhongMaterial({
      vertexColors:true,side:T.DoubleSide,specular:0x233440,shininess:27,
      transparent:!solid,depthWrite:solid||name.endsWith('Lid'),forceSinglePass:true
    });
    if (['bridge','cabins','cadet','lights'].includes(name)) {
      mat.emissive.set(0xff9418);
      mat.blending=T.AdditiveBlending;
    }
    const mesh=new T.Mesh(geometry,mat);
    mesh.castShadow=name==='ship';
    mesh.receiveShadow=solid;
    mesh.name=name;
    mesh.renderOrder=name.endsWith('Lid') ? 3 : 1;
    vessel.add(mesh);
    elements[name]=mesh;
  }

  // Painted lettering on the port bow.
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
  const paintName=new T.Mesh(new T.PlaneGeometry(1.56,.29),new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.94}));
  paintName.position.set(-3.25,.676,1.571);
  paintName.rotation.y=-.065;
  vessel.add(paintName);
  return {vessel,elements};
}
