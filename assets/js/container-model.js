import * as T from '../vendor/three/three.core.min.js';
import { shipBuilder } from './ship-builder.js?v=gear1';

const ink=0x0b2032, navy=0x13365a, belt=0x214e72, oxide=0xc04630;
const glass=0x123b50, pearl=0xfffcf3, ivory=0xe1e6e4, steel=0x7995a4, dark=0x334654;
const gold=0xffc34f, amber=0xe9992b, orange=0xff6528, teal=0x277d7b;
const sides=[-1,1];
const bays=[-4.85,-3.49,-2.13,-.77,.59,1.95,4.78,6.14];

// One material and a single instanced draw for the whole load. Corrugation,
// door rods, stencils and roof seams are baked once into a small atlas.
function cargoAtlas() {
  const pixels=new Uint8Array(512*256*4);
  // Greyscale pattern tinted per instance. Write in texture coordinates
  // so the worker can produce the atlas without a canvas or a GPU context.
  function fill(shade,x,y,w,h) {
    for(let row=y;row<y+h;row++) {
      let i=((255-row)*512+x)*4;
      for(let j=0;j<w;j++,i+=4) {
        pixels[i]=pixels[i+1]=pixels[i+2]=shade;
        pixels[i+3]=255;
      }
    }
  }
  fill(0x92,0,0,512,256);
  for(const y of [0,128]) {
    fill(0xed,4,y+4,376,120);
    for(let i=0;i<30;i++) {
      const x=12+i*12;
      fill(0xab,x,y+10,5,106);
      fill(0xcd,x+2,y+10,4,106);
      fill(0xff,x+6,y+10,2,106);
    }
    for(const x of [5,371]) for(const v of [5,115]) fill(0x74,x,y+v,8,8);
    for(const x of [388,449]) {
      fill(0xd0,x,y+4,59,120);
      for(let j=0;j<5;j++) fill(0x99,x+2,y+11+22*j,55,13);
      for(const dx of [9,43]) {
        fill(0x73,x+dx,y+3,7,122);
        fill(0xff,x+dx,y+3,3,122);
        fill(0xfc,x+dx-4,y+79,13,4);
      }
    }
  }
  for(let i=0;i<3;i++) fill(0xff,308,18+i*7,i===0?47:26,4);
  fill(0xf7,32,83,28,20);
  fill(0x82,35,86,22,13);
  return pixels;
}

export function containers(pixels) {
  const map=new T.DataTexture(pixels,512,256);
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const geo=new T.BoxGeometry(1.24,.405,.384),uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++) {
    const end=i<8,top=i>=8 && i<16;
    uv.setXY(i,((end?385:1)+uv.getX(i)*(end?126:382))/512,
      ((top?1:129)+uv.getY(i)*126)/256);
  }
  const colors=[0xd65c3b,0x2d6993,0x338580,0xe7a74d,0xba4936,0x436483,0x418e9d,0xa53632,0xe4e4d7,0x226068];
  // Lower stacks at the bow, an open service alley beside the funnel aft.
  const tiers=[[2,3,3,3,2],[3,4,4,4,4],[4,4,4,4,3],[4,5,5,5,4],
    [3,4,4,4,3],[4,4,5,4,4],[3,4,4,4,3],[0,0,3,3,2]];
  const load=new T.InstancedMesh(geo,new T.MeshPhongMaterial({map,shininess:13}),
    tiers.flat().reduce((sum,n)=>sum+n,0));
  const matrix=new T.Matrix4(),tint=new T.Color();
  let n=0;
  bays.forEach((x,bay)=>{
    tiers[bay].forEach((height,row)=>{
      for(let j=0;j<height;j++) {
        const cold=bay===4 && row===4;
        const index=(bay*13+row*7+j*3+bay*j*2+row*j)%colors.length;
        load.setMatrixAt(n,matrix.makeTranslation(x,1.702+.416*j,(row-2)*.399));
        load.setColorAt(n++,tint.set(cold?0xe8f2ed:colors[index]));
      }
    });
  });
  load.castShadow=load.receiveShadow=true;
  return load;
}

export function buildContainer(tour) {
  const {box,ball,tube,face,rail,cable,part,finish}=shipBuilder();
  // Sheer line, waterline and flare. The hull panel under the tower
  // can open independently without making the rest of the hull transparent.
  const sections=[
    [-7.62,.014,1.98,-6.68,.012],[-7.48,.334,1.94,-6.5,.152],
    [-7.11,.684,1.88,-6.18,.37],[-6.48,.985,1.811,-5.64,.664],
    [-5.70,1.165,1.74,-5.06,.909],[-5.67,1.168,1.36,-5.05,.911],
    [-4.38,1.25,1.36,-4.25,1.122],[-3.18,1.268,1.36,-3.18,1.236],
    [-2.67,1.27,1.36,-2.67,1.27],[2.69,1.27,1.36,2.69,1.27],
    [5.05,1.27,1.36,5.05,1.27],[5.94,1.27,1.36,5.94,1.27],
    [6.83,1.215,1.36,6.69,1.06],[7.35,1.09,1.36,6.98,.91]
  ];
  function at([x,w,h,b,k],s,y=h) {
    return [b+(x-b)*y/h,y,s*(k+(w-k)*y/h)];
  }
  for(let i=0;i<sections.length-1;i++) {
    const a=sections[i],b=sections[i+1];
    for(const s of sides) {
      for(const [lo,hi,color] of [[-.2,.253,oxide],[.253,.324,0x803331],[.324,.385,ink],
        [.385,1.166,navy],[1.166,1.247,belt],[1.247,1.284,gold],[1.284,undefined,navy]]) {
        if(i===9 && s===1 && lo===.385) part('engineLid');
        face(color,at(a,s,lo),at(b,s,lo),at(b,s,hi),at(a,s,hi));
        part('ship');
      }
      tube(ivory,.014,at(a,s),at(b,s));
      if(i!==4) rail(at(a,s),at(b,s),.143,.49);
    }
    if(i>=5 && i<=8) part('deck');
    face(i<5?teal:dark,at(a,-1),at(b,-1),at(b,1),at(a,1));
    part('ship');
  }
  for(const a of [sections[0],sections.at(-1)]) {
    for(const [lo,hi,color] of [[-.2,.253,oxide],[.253,a[2],navy]]) {
      face(color,at(a,-1,lo),at(a,1,lo),at(a,1,hi),at(a,-1,hi));
    }
  }
  for(const s of sides) {
    for(let i=0;i<16;i++) {
      const x=-3.94+i*.691;
      box(ink,x,1.18,(i===0?1.255:1.27)*s,.168,.054,.022);
      if(i%3===2) box(ivory,x,1.10,1.273*s,.071,.051,.012);
    }
    for(const x of [-2.36,2.5,5.73]) {
      for(let j=0;j<8;j++) box(ivory,x,.135+j*.074,1.275*s,j%2?.056:.091,.016,.013);
    }
    box(ivory,.39,.594,s*1.276,.54,.022,.017);
    for(let j=0;j<12;j++) {
      const a=j*Math.PI/6;
      box(ivory,.39+.109*Math.cos(a),.594+.109*Math.sin(a),1.277*s,.018,.06,.015,a);
    }
    // Anchor and mooring equipment on the raised forecastle.
    ball(ink,-6.436,1.445,.901*s,.213,.134,.11);
    tube(steel,.045,[-6.41,1.47,.997*s],[-6.19,1.194,1.01*s]);
    tube(dark,.063,[-6.36,1.28,.975*s],[-6.06,1.195,1.024*s]);
    for(const x of [-6.26,-5.94,6.94,7.2]) {
      const y=x<0?1.756:1.36;
      tube(ink,.067,[x,y,.781*s],[x,y+.183,.781*s]);
      tube(steel,.084,[x,y+.168,.781*s],[x,y+.204,.781*s]);
    }
    tube(steel,.107,[-6.18,1.96,.17*s],[-6.18,1.96,.534*s]);
    for(const z of [.19,.37,.53]) tube(amber,.161,[-6.18,1.96,z*s],[-6.18,1.96,(z+.034)*s]);
    tube(dark,.037,[-6.18,2.07,.37*s],[-6.89,1.878,.28*s]);
    for(let j=0;j<3;j++) ball(ink,-6.79+j*.332,1.684,(.77+.103*j)*s,.084,.044,.053);
  }
  tube(ivory,.048,[-6.92,1.86,0],[-7,3.51,0]);
  tube(ivory,.018,[-7,3.51,0],[-7.02,3.91,0]);
  box(pearl,-7,3.371,0,.062,.052,1.07);
  for(const s of sides) {
    tube(steel,.016,[-6.97,2.94,0],[-7,3.37,.49*s]);
    tube(ivory,.016,[-7,3.37,.48*s],[-7,3.564,.48*s]);
    cable([-7,3.5,0],[-5.79,1.78,.92*s],.051);
  }
  // Hatch covers and paired diagonal lashing rods, picked out in work light.
  for(const x of bays) {
    box(ink,x,1.415,0,1.287,.114,2.052);
    box(steel,x,1.48,0,1.264,.033,2.02);
    for(const s of sides) {
      if(x>6 && s<0) continue;
      const z=s*1.01;
      for(const side of sides) {
        const end=x+side*.632;
        box(dark,end,1.90,z,.041,.88,.044);
        part('deck');
        tube(gold,.018,[end,1.446,z],[end-side*.349,2.319,z]);
        tube(ivory,.014,[end,2.313,z+.01*s],[end-side*.228,1.46,z+.01*s]);
        box(amber,end,1.522,z,.108,.094,.101);
        part('ship');
      }
      box(amber,x,1.382,1.122*s,1.325,.021,.041);
    }
  }
  // Refrigerated units, vent grilles and insulated cables to the power rack.
  for(let i=0;i<3;i++) {
    const y=1.7+i*.416;
    box(ivory,.205,y,1.002,.316,.354,.032);
    box(steel,.205,y+.031,1.027,.241,.241,.032);
    for(let j=0;j<5;j++) box(ink,.205,y-.048+j*.04,1.05,.196,.019,.018);
    box(0x44c698,.222,y-.117,1.026,.094,.033,.033);
    cable([.102,y-.114,1.044],[-.09,y-.06,1.098],.069,.017);
    part('reefer');
    box(gold,.59,y,1.004,1.209,.397,.014);
    box(gold,.204,y,1.067,.288,.32,.015);
    part('ship');
  }
  box(steel,-.09,2.032,1.069,.088,1.298,.122);
  // Slim white accommodation tower, recessed decks with exterior stairways.
  for(let i=0;i<6;i++) {
    const y=1.58+i*.415, w=i<2?1.32:1.209, d=i<3?1.826:1.586;
    box(ivory,3.362,y,0,w,.412,d);
    box(pearl,3.362,y+.181,0,w+.094,.054,d+.309);
    for(const s of sides) {
      const z=d/2*s;
      rail([2.71,y+.207,z+.136*s],[4.014,y+.207,z+.136*s],.113,.366);
      for(let j=-1;j<=1;j++) {
        const x=3.362+j*.307;
        box(glass,x,y,z+s*.008,.183,.157,.017);
        if((i+j)%3 || i===3) {
          part('lights');
          box(0xffd691,x,y,z+s*.021,.157,.138,.011);
          part('ship');
        }
      }
      if(i<5) {
        const sign=i%2===0?1:-1;
        const p=(dir,height)=>[3.362+sign*dir*.438,y+.206+height,(d/2+.201)*s];
        tube(ivory,.026,p(-1,0),p(1,.416));
        tube(steel,.013,p(-1,.114),p(1,.53));
      }
      if(tour) {
        part('cabins');
        box(gold,3.362,y,z+.012*s,w,.326,.006);
        part('ship');
      }
    }
  }
  // Wheelhouse with bridge wings extending out to both sides of the hull.
  box(navy,3.328,3.896,0,1.49,.064,2.834);
  box(pearl,3.328,4.012,0,1.446,.189,2.773);
  box(glass,3.29,4.212,0,1.438,.233,2.754);
  box(pearl,3.293,4.365,0,1.578,.091,2.864);
  box(navy,3.293,4.437,0,1.56,.055,2.846);
  for(const s of sides) {
    for(let i=0;i<=5;i++) box(pearl,2.58+i*.284,4.211,1.383*s,.029,.262,.028,-.11);
    for(let i=-4;i<=4;i++) box(ivory,3.29+s*.725,4.211,i*.321,.032,.261,.03);
    part('bridge');
    box(gold,3.29,4.212,1.381*s,1.433,.195,.005);
    box(gold,3.29+s*.723,4.212,0,.003,.203,2.74);
    part('ship');
    rail([2.56,4.46,1.386*s],[4.03,4.46,1.386*s],.121,.365);
    ball(s===1?oxide:0x36d792,2.606,4.48,1.387*s,.051);
    tube(ivory,.054,[2.964,4.46,.806*s],[2.964,4.677,.806*s]);
    ball(pearl,2.964,4.781,.806*s,.165,.187,.165);
    cable([2.59,4.45,1.25*s],[3.37,5.43,0],.056);
    tube(ivory,.022,[3.81,4.46,.646*s],[3.81,5.023,.646*s]);
    // Separate scanner bars above the bridge. The deck cargo stays lashed.
    part(s===1?'radar':'radarAft',[3.81,5.056,.646*s]);
    box(pearl,3.81,5.056,.646*s,.76,.072,.088);
    for(const side of sides) box(gold,3.81+side*.4,5.056,.646*s,.046,.078,.093);
    part('ship');
  }
  tube(pearl,.046,[3.37,4.45,0],[3.37,5.524,0]);
  tube(ivory,.019,[3.37,5.52,0],[3.37,5.913,0]);
  for(const [y,d] of [[4.868,1.576],[5.248,1.155],[5.536,.815]]) {
    box(pearl,3.37,y,0,.047,.051,d);
    for(const s of sides) {
      tube(steel,.016,[3.37,y-.217,0],[3.37,y,s*d*.448]);
      tube(ink,.011,[3.37,y,.468*d*s],[3.37,y+.184,.468*d*s]);
    }
  }
  // Starboard funnel, black exhausts and a free-fall boat on its stern ramp.
  box(ivory,6.128,2.079,-.663,1.094,1.429,.874);
  for(const [y,w,h,c] of [[3.028,.856,.945,navy],[3.527,.877,.194,gold],[3.756,.91,.327,ink]]) {
    box(c,6.142+(y-3)*.147,y,-.672,w,h,.81+(y-3)*.022,-.146);
  }
  for(const s of sides) for(const x of [6.1,6.41]) tube(dark,.085,[x,3.848,-.67+.205*s],[x+.065,4.094,-.67+.205*s]);
  for(const z of [.456,.83]) {
    tube(steel,.032,[6.72,2.794,z],[7.428,1.78,z]);
    tube(ivory,.034,[6.765,1.391,z],[6.797,2.69,z]);
  }
  box(orange,7.128,2.37,.638,1.031,.336,.414,-.91);
  ball(orange,7.391,2.004,.638,.199,.218,.209);
  box(0xff8134,7.143,2.561,.638,.561,.197,.422,-.91);
  box(glass,7.201,2.498,.858,.209,.095,.022,-.91);

  part('engine');
  box(ink,3.87,.779,.598,2.36,.814,.056);
  box(dark,3.87,.405,.93,2.36,.035,.682);
  for(const x of [2.69,5.05]) box(gold,x,.774,1.27,.045,.805,.05);
  for(const y of [.398,1.15]) box(gold,3.87,y,1.27,2.386,.037,.053);
  box(steel,3.87,.53,.951,2.043,.17,.473);
  box(teal,3.87,.74,.951,1.914,.291,.365);
  for(let j=0;j<7;j++) {
    const x=3.043+j*.279;
    box(amber,x,.912,.965,.236,.171,.313);
    box(ivory,x,1.015,.958,.217,.045,.302);
    tube(steel,.026,[x-.02,.884,1.12],[x+.077,.64,1.196]);
  }
  tube(pearl,.033,[2.893,.564,1.208],[4.833,.564,1.208]);
  if(tour) {
    part('cadet');
    for(let i=1;i<4;i++) {
      const a=sections[i],b=sections[i+1];
      const top=(a,s)=>[a[0],a[2]+.013,s*a[1]];
      face(gold,top(a,1),top(b,1),top(b,-1),top(a,-1));
    }
  }
  const aisles=[-5.51,-4.175,-2.81,-1.45,-.09,1.27,2.616,4.099,5.46,6.79];
  for(const s of sides) {
    for(const x of aisles) {
      box(dark,x,1.83,s*1.001,.061,.941,.087);
    }
  }
  part('lights');
  for(const s of sides) {
    for(const x of aisles) {
      box(0xffdb8c,x,1.556,s*1.182,.144,.049,.067);
      box(0xffbb53,x,1.376,s*1.135,.605,.019,.17);
      box(0xffd077,x,1.912,s*1.052,.041,.613,.022);
    }
    ball(0xffe9ae,-7,3.564,.48*s,.054);
  }
  ball(0xffe0a4,-7.02,3.92,0,.05);
  ball(0xff6325,3.37,5.91,0,.061);
  const model=finish({x:-1.14,y:.827,z:1.277,width:2.224,yaw:0});
  model.atlas=cargoAtlas();
  return model;
}
