import { shipBuilder } from './ship-builder.js?v=gear1';
import { buildTransportDeck } from './transport-deck.js?v=gear1';
import * as T from '../vendor/three/three.core.min.js';

// Product tanker. X increases towards the stern, Y=0 is the waterline.
const ink=0x0a2333, red=0xbd4029, rust=0x873323;
const deck=0x27756e, white=0xfaf8ee, ivory=0xe6e6d7, glass=0x123447, silver=0xc2cdcb;
const dark=0x344e5a, steel=0x748991, gold=0xffbf46, ochre=0xe5962c, orange=0xf56323;
const sides=[-1,1];

export const buildTanker = tour => buildCargoShip(tour,false);
export const buildTransport = tour => buildCargoShip(tour,true);

// The two models share the hull, aft accommodation and machinery only.
function buildCargoShip(tour,transport) {
  const builder=shipBuilder();
  const {box,ball,tube,face,rail,cable,part,finish}=builder;
  const hull=transport?0x143964:0x104457, chine=transport?0x286192:0x166273;
  // Deck edge and waterline are independent so the flared bow and transom
  // meet the foam along the full length of the vessel.
  const stations=[
    [-7.42,.025,1.76,-6.46,.01],[-7.26,.36,1.735,-6.29,.155],
    [-6.92,.68,1.68,-5.95,.367],[-6.43,.94,1.617,-5.59,.635],
    [-5.81,1.135,1.565,-5.1,.89],[-5.22,1.22,1.53,-4.45,1.075],
    [-5.196,1.22,1.26,-4.44,1.075],[-4.08,1.256,1.26,-3.73,1.20],
    [-3,1.27,1.26,-2.92,1.25],[-2,1.27,1.26,-2,1.27],
    [2.9,1.27,1.26,2.9,1.27],[3.38,1.27,1.26,3.38,1.27],
    [5.65,1.27,1.26,5.65,1.27],[6.34,1.22,1.26,6.18,1.12],
    [6.98,1.04,1.26,6.60,.91],[7.20,.80,1.26,6.7,.76]
  ];
  const at=([x,w,h,b,k],y,s)=>[b+(x-b)*y/h,y,s*(k+(w-k)*y/h)];
  const edge=(a,s)=>[a[0],a[2],a[1]*s];
  for(let i=0;i<stations.length-1;i++) {
    const a=stations[i], b=stations[i+1];
    for(const s of sides) {
      for(const [lo,hi,color] of [[-.15,.28,red],[.28,.335,rust],[.335,.37,ink],
        [.37,1.09,hull],[1.09,1.165,chine],[1.165,1.20,gold],[1.20,null,hull]]) {
        if(transport && i===9 && s===1 && lo===.37) part('coldLid');
        if(i===11 && s===1 && lo===.37) part('engineLid');
        face(color,at(a,lo,s),at(b,lo,s),at(b,hi??b[2],s),at(a,hi??a[2],s));
        part('ship');
      }
      tube(ivory,.018,edge(a,s),edge(b,s));
      if(i!==5) rail(edge(a,s),edge(b,s),.15,.46);
    }
    if(i>=6 && i<=9) part('deck');
    face(i<6?deck:i<10?0x28665f:0x445c61,edge(a,1),edge(b,1),edge(b,-1),edge(a,-1));
    part('ship');
  }
  for(const a of [stations[0],stations.at(-1)]) {
    for(const [lo,hi,color] of [[-.12,.28,red],[.28,a[2],hull]]) {
      face(color,at(a,lo,-1),at(a,lo,1),at(a,hi,1),at(a,hi,-1));
    }
  }
  for(const s of sides) {
    for(let i=0;i<14;i++) {
      const x=-3.85+i*.71;
      box(ink,x,1.056,1.27*s,.146,.036,.016);
      if(i%3===0) {
        box(silver,x,.935,1.273*s,.109,.052,.02);
        box(ochre,x,.977,1.28*s,.081,.023,.022);
      }
    }
    // Anchor pockets, load line, draft scales, forward mooring winches.
    ball(ink,-6.21,1.17,.94*s,.222,.149,.108);
    tube(steel,.04,[-6.22,1.21,s*.98],[-6.07,.93,s*.965]);
    tube(dark,.061,[-6.22,.992,s*.91],[-5.92,.93,s*1.03]);
    for(const x of [-2,3.18,5.84]) {
      for(let j=0;j<7;j++) box(ivory,x,.14+j*.069,(x===5.84?1.222:1.275)*s,.064,.015,.018);
    }
    if(!transport || s===-1) {
      box(ivory,.32,.55,1.28*s,.49,.018,.017);
      for(let i=0;i<10;i++){
        const a=Math.PI*i/5;
        box(ivory,.32+.088*Math.cos(a),.55+.088*Math.sin(a),1.28*s,.02,.061,.016,a);
      }
    }
    for(const x of [-5.8,-5.48,6.49,6.78]) {
      const y=x<0?1.57:1.26;
      tube(ink,.063,[x,y,.825*s],[x,y+.18,.825*s]);
      tube(steel,.082,[x,y+.16,.825*s],[x,y+.19,.825*s]);
    }
    tube(silver,.124,[-5.88,1.74,.16*s],[-5.88,1.74,.59*s]);
    for(const z of [.17,.36,.57]) tube(ochre,.17,[-5.88,1.74,z*s],[-5.88,1.74,(z+.034)*s]);
    tube(dark,.042,[-5.89,1.86,.355*s],[-6.61,1.68,.342*s]);
    for(let i=0;i<3;i++) ball(ink,-6.68+i*.34,1.484,(.654+i*.138)*s,.088,.046,.045);
  }
  // High foremast, stays, navigation lights and the forward safety rail.
  tube(white,.05,[-6.72,1.65,0],[-6.77,3,0]);
  tube(white,.022,[-6.77,3,0],[-6.79,3.62,0]);
  box(ivory,-6.77,2.99,0,.065,.045,1.07);
  for(const s of sides) {
    cable([-6.77,3,.01*s],[-5.51,1.59,.86*s],.045);
    tube(steel,.018,[-6.76,2.57,0],[-6.77,3,.48*s]);
    tube(white,.013,[-6.77,3,.48*s],[-6.77,3.24,.48*s]);
    ball(gold,-6.77,3.24,.48*s,.043);
  }
  ball(white,-6.79,3.63,0,.054);

  if (transport) buildTransportDeck(builder);
  else fitPipes(builder);

  // Aft accommodation block. Stepped decks leave space for both lifeboats.
  const floors=[[4.54,1.537,2.41,2.13],[4.48,2.027,2.07,1.91],[4.42,2.51,1.92,1.86],[4.32,2.99,1.64,1.78]];
  for(const [x,y,w,d] of floors) {
    box(ivory,x,y,0,w,.513,d);
    box(white,x,y+.222,0,w+.16,.075,d+.15);
    box(steel,x,y-.196,0,w+.016,.051,d+.021);
    for(const s of sides) {
      rail([x-w/2-.048,y+.252,s*(d/2+.066)],[x+w/2+.048,y+.252,s*(d/2+.066)],.142,.32);
      for(let i=0;i<5;i++) {
        const z=s*(d/2+.009), xx=x+(i-2)*.282;
        box(dark,xx,y+.02,z,.16,.155,.028);
        box(glass,x-w/2-.01,y+.02,(i-2)*.318,.026,.136,.18);
        if((i+Math.round(y*2))%3) {
          part('lights');
          box(0xffce72,xx,y+.02,z+s*.019,.141,.126,.012);
          box(0xffdd94,x-w/2-.028,y+.02,(i-2)*.318,.014,.124,.169);
          part('ship');
        }
      }
      if(tour && y<2.8) {
        part('cabins');
        box(gold,x,y,s*(d/2+.003),w,.356,.008);
        part('ship');
      }
    }
    if(tour && y<2.8) {
      part('cabins');
      box(gold,x-w/2-.004,y,0,.007,.369,d);
      part('ship');
    }
  }
  // Wide bridge wings and angled dark glazing.
  box(white,4.078,3.255,0,1.78,.095,2.81);
  box(ink,4.06,3.31,0,1.74,.054,2.807);
  box(ivory,4.063,3.46,0,1.51,.29,2.62);
  box(glass,4.01,3.687,0,1.56,.27,2.668);
  for(const s of sides) {
    for(let j=0;j<6;j++) box(ivory,3.25+j*.3,3.69,1.338*s,.03,.306,.041,-.1);
    for(let j=0;j<9;j++) box(ivory,4.01+s*.792,3.69,(j-4)*.322,.046,.285,.031);
    part('bridge');
    box(gold,4.01,3.69,s*1.336,1.553,.215,.003);
    box(gold,4.01+s*.782,3.69,0,.002,.215,2.63);
    part('ship');
    rail([3.33,3.945,s*1.36],[4.82,3.945,s*1.36],.128);
    ball(s===1?red:0x25b895,3.33,3.969,1.336*s,.061);
  }
  box(white,4.01,3.865,0,1.823,.122,2.829);
  box(hull,4.01,3.95,0,1.815,.059,2.82);
  tube(white,.048,[4.17,3.96,0],[4.15,5.42,0]);
  tube(white,.021,[4.15,5.4,0],[4.15,5.77,0]);
  for(const [y,w] of [[4.42,1.58],[4.9,1.21],[5.31,.78]]) {
    box(white,4.15,y,0,.053,.049,w);
    for(const s of sides) {
      tube(steel,.019,[4.15,y-.28,0],[4.15,y,s*w*.48]);
      tube(ink,.012,[4.15,y,s*w*.47],[4.15,y+.2,s*w*.47]);
    }
  }
  for(const s of sides) {
    ball(white,3.53,4.22,.819*s,.204,.219,.204);
    tube(silver,.044,[3.53,3.95,.819*s],[3.53,4.16,.819*s]);
    cable([3.21,3.96,1.11*s],[4.16,5.37,0],.06);
    tube(white,.018,[4.62,3.93,s*.76],[4.62,4.62,s*.76]);
    box(white,4.62,4.65,s*.76,.82,.052,.116,0,0,.23);
  }
  ball(red,4.15,5.785,0,.056);
  // Funnel with a gold stripe, fleet mark, davits and survival craft.
  box(ivory,5.685,2.04,0,1.005,1.57,1.32);
  box(hull,5.765,3.12,0,.837,1.426,1.13,-.112);
  box(gold,5.794,3.44,0,.86,.197,1.16,-.112);
  box(ink,5.84,3.79,0,.87,.346,1.19,-.112);
  for(const s of sides) {
    for(const z of [.16,.39]) tube(dark,.089,[5.85,3.86,z*s],[5.92,4.17,z*s]);
    for(let i=0;i<4;i++) box(steel,5.72,2.73+i*.086,.573*s,.493,.038,.023);
    for(const x of [5.14,6.46]) tube(ivory,.04,[x,1.52,.806*s],[x,2.35,1.218*s]);
    ball(orange,5.82,1.922,1.08*s,.68,.25,.242);
    ball(0xff8534,5.91,2.045,1.08*s,.377,.171,.225);
    box(glass,5.91,2.061,1.305*s,.274,.089,.019);
    for(let j=0;j<6;j++)box(white,3.24-j*.052,1.36+j*.093,s*1.05,.157,.039,.271);
  }
  // Recessed engine bay behind its own removable hull panel.
  part('engine');
  box(ink,4.515,.73,.68,2.27,.78,.058);
  box(dark,4.515,.38,.97,2.27,.039,.64);
  for(const x of [3.38,5.65]) box(gold,x,.73,1.27,.044,.741,.05);
  for(const y of [.386,1.078]) box(gold,4.515,y,1.27,2.276,.038,.04);
  box(steel,4.52,.52,.96,1.98,.16,.467);
  box(orange,4.52,.688,.98,1.84,.211,.39);
  for(let i=0;i<6;i++){
    const x=3.76+i*.299;
    box(ochre,x,.83,.973,.243,.176,.32);
    box(white,x,.934,.973,.219,.046,.31);
    tube(silver,.025,[x,.819,1.11],[x+.082,.664,1.212]);
  }
  tube(ivory,.041,[3.61,.58,1.197],[5.431,.58,1.197]);
  if(tour){
    part('cadet');
    for(let i=1;i<5;i++) {
      const a=stations[i],b=stations[i+1];
      const top=(a,s)=>[a[0],a[2]+.016,a[1]*s];
      face(gold,top(a,1),top(b,1),top(b,-1),top(a,-1));
    }
  }
  part('lights');
  for(const s of sides) {
    for(const x of [-4.51,-3.25,-2.02,-.54,.86,2.45,3.2]) ball(0xffdf9a,x,1.43,1.258*s,.043);
    if (!transport) for(const x of [-4.63,-1.96,2.66]) ball(0xffe9bd,x,2.5,-.67+s*.24,.047);
    ball(0xffda91,3.33,3.97,1.34*s,.068);
  }
  ball(gold,-6.79,3.63,0,.066);
  ball(gold,4.15,5.79,0,.06);
  return finish({x:-3.127,y:.743,z:1.277,width:1.64,yaw:-.014});
}

function fitPipes({box,ball,tube,rail,cable,shape,part}) {
  // Raised pipe rack, expansion bends, colour-coded couplings and catwalk.
  const ring=new T.TorusGeometry(1,.15,5,12);
  function valve(x,y,z) {
    tube(steel,.021,[x,y-.18,z],[x,y,z]);
    shape(ring,red,new T.Vector3(x,y,z),[.081,.081,.081],new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2));
    box(red,x,y,z,.158,.019,.019);
    box(red,x,y,z,.019,.019,.158);
  }
  const pipes=[[-.51,ochre],[-.29,silver],[-.075,white],[.14,silver],[.36,red],[.585,silver]];
  for(const [z,color] of pipes) {
    const r=z===.36?.057:.073;
    let last=[-4.93,1.31,z];
    for(const [x,y] of [[-4.93,1.52],[-4.82,1.62],[-3.2,1.62],[-3.06,1.82],[-2.69,1.82],
      [-2.55,1.62],[1.32,1.62],[1.47,1.81],[1.82,1.81],[1.98,1.62],[2.89,1.62],[3.08,1.39]]) {
      tube(color,r,last,[x,y,z]);
      last=[x,y,z];
    }
    for(const x of [-4.01,-2.28,-.93,.84,2.34]) tube(dark,r+.017,[x,1.62,z],[x+.046,1.62,z]);
  }
  for(const x of [-4.45,-3.38,-2.25,-1.16,.66,1.16,2.16,2.83]) {
    box(ochre,x,1.493,0,.094,.091,1.57);
    for(const s of sides) box(steel,x,1.38,.66*s,.083,.24,.086);
  }
  box(dark,-.87,1.975,-.17,8.3,.068,.44);
  box(ochre,-.87,2.016,-.17,8.3,.023,.4);
  for(const s of sides) {
    const z=-.17+s*.21;
    rail([-5,2.03,z],[3.27,2.03,z],.195,.49);
    for(const x of [-4.78,-3.51,-2.16,-.83,.61,1.14,2.35,3.1]) {
      box(steel,x,1.774,z,.034,.405,.039);
    }
    for(const x of [-4.35,-3.05,-1.62,1.04,2.33]) {
      const zz=.948*s;
      tube(dark,.206,[x,1.27,zz],[x,1.35,zz]);
      tube(silver,.177,[x,1.35,zz],[x,1.395,zz]);
      box(ochre,x,1.413,zz,.23,.036,.036);
      tube(steel,.05,[x+.32,1.26,zz],[x+.32,1.70,zz]);
      tube(white,.077,[x+.32,1.69,zz],[x+.32,1.757,zz]);
    }
    // Midship hose connections and their hand wheels.
    box(dark,-.294,1.39,s*.981,1.655,.225,.58);
    for(let j=0;j<4;j++) {
      const x=-.85+.365*j;
      tube(silver,.102,[x,1.51,.77*s],[x,1.826,.77*s]);
      tube(j%2?white:ochre,.106,[x,1.785,.72*s],[x,1.785,1.212*s]);
      tube(dark,.141,[x,1.785,1.202*s],[x,1.785,1.257*s]);
      tube(orange,.105,[x,1.785,1.259*s],[x,1.785,1.283*s]);
      valve(x,2.04,.964*s);
      part('pump');
      tube(gold,.139,[x,1.785,1.26*s],[x,1.785,1.29*s]);
      box(gold,x,1.789,.976*s,.201,.205,.466);
      part('ship');
    }
    // Hose crane, jib, rams, cable and hook.
    const ax=s===1?1.95:-2.36, dir=-s;
    const p=(u,y)=>[ax+u*dir,y,.84*s];
    const boom=(c,r,a,b)=>tube(c,r,p(...a),p(...b));
    boom(ivory,.152,[0,1.27],[0,2.15]);
    boom(ochre,.18,[0,2.11],[0,2.39]);
    if(s===1) part('crane',p(0,2.32));
    boom(gold,.102,[-.055,2.32],[.32,2.77]);
    boom(ochre,.088,[.32,2.77],[1.67,2.47]);
    boom(steel,.032,[.08,2.38],[1.3,2.53]);
    boom(dark,.019,[.31,2.77],[.4,3.02]);
    boom(ink,.014,[.4,3.02],[1.72,2.47]);
    if(s===1) part('falls',p(1.68,2.49));
    boom(ink,.012,[1.68,2.49],[1.68,2.2]);
    if(s===1) part('load',p(1.68,2.2));
    ball(orange,...p(1.68,2.18),.059);
    if(s===1) {
      tube(steel,.018,p(1.68,2.18),p(1.68,2.083));
      tube(steel,.018,p(1.68,2.083),p(1.74,2.107));
      part('ship');
    }
  }
  // Isolated pump platform and vent risers along the cargo deck.
  for (const x of [-4.63,-1.96,2.66]) {
    tube(white,.053,[x,1.32,-.67],[x,2.76,-.67]);
    tube(ochre,.085,[x,2.68,-.67],[x,2.81,-.67]);
    box(dark,x,2.831,-.67,.187,.04,.175);
    box(white,x,2.52,-.67,.06,.044,.56);
  }
}
