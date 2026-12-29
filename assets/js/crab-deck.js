// Kamchatka-style pots. The forward trap hangs from the swivelling davit.
export function rigCrabber({box,ball,tube,cable,rail,shape,part,T}) {
  const yellow=0xf5a523, steel=0x5a7987, dark=0x142e41, white=0xeee9da;
  const teal=0x25736e, orange=0xff5922, silver=0xbacacc;
  const pot=new T.CylinderGeometry(.305,.474,.42,18);
  const ring=new T.CylinderGeometry(1,1,1,18);
  const upright=new T.Quaternion();
  function disc(color,x,y,z,r,h) {
    shape(ring,color,new T.Vector3(x,y,z),[r,h,r],upright);
  }
  function trap(x,y,z) {
    shape(pot,teal,new T.Vector3(x,y+.24,z),[1,1,1],upright);
    disc(dark,x,y+.026,z,.505,.052);
    disc(silver,x,y+.058,z,.494,.024);
    disc(0x448f86,x,y+.222,z,.414,.02);
    disc(0xe6a953,x,y+.455,z,.332,.048);
    disc(0x0b2433,x,y+.48,z,.248,.01);
    for(let i=0;i<10;i++) {
      const t=i*Math.PI/5, a=Math.cos(t), b=Math.sin(t);
      tube(i%5===0?yellow:dark,.016,[x+.473*a,y+.062,z+.473*b],[x+.304*a,y+.46,z+.304*b]);
    }
  }

  // Lashed stacks in the stern, clear of the sorting table and the hauler.
  for(const s of [-1,1]) {
    const z=s*.54;
    for(const [x,count] of [[4.22,3],[5.27,3],[6.32,2]]) {
      for(let j=0;j<count;j++) trap(x,1.278+.493*j,z);
      const top=1.278+.493*count;
      tube(yellow,.019,[x-.27,1.29,s*1.126],[x+.17,top,s*.837]);
      tube(yellow,.019,[x+.17,top,s*.837],[x+.17,top,s*.21]);
      ball(orange,x+.115,top+.077,z,.112);
      ball(white,x-.102,top+.05,z,.089);
    }
    for(let i=0;i<4;i++) {
      const x=3.69+i*1.048;
      tube(steel,.042,[x,1.26,s*1.15],[x,i===3?2.36:2.86,s*1.15]);
    }
    tube(silver,.037,[3.69,2.77,s*1.15],[5.79,2.77,s*1.15]);
    tube(silver,.037,[5.79,2.31,s*1.15],[6.8,2.31,s*1.15]);
    tube(steel,.045,[5.93,2.38,s*1.2],[5.93,4.0,s*1.2]);
    tube(steel,.03,[5.93,3.54,s*1.2],[6.66,1.31,s*1.16]);
    box(white,5.93,4,s*1.2,.19,.132,.24);
    cable([-2.1,5.16,0],[5.93,3.82,s*1.2],.42);
  }
  tube(silver,.043,[5.93,3.78,-1.2],[5.93,3.78,1.2]);
  tube(white,.029,[5.93,3.79,0],[5.93,4.76,0]);
  ball(orange,5.93,4.77,0,.065);

  // Two hinged hydraulic arms. Three slings meet over the pot being lifted.
  const base=[3.18,2.2,.01], elbow=[2.5,4.47,.33], head=[1.32,3.92,1.07];
  disc(steel,3.18,1.73,.01,.32,.906);
  disc(yellow,3.18,2.195,.01,.38,.27);
  part('crane',base);
  tube(yellow,.21,base,elbow);
  tube(yellow,.161,elbow,head);
  tube(steel,.092,[3.4,2.3,.01],[2.99,3.52,.18]);
  tube(silver,.048,[3,3.5,.18],[2.51,4.4,.36]);
  tube(steel,.071,[2.64,4.26,.46],[2.02,4.09,.85]);
  tube(silver,.041,[2.02,4.09,.85],[1.37,3.91,1.14]);
  for(const [x,y,z] of [elbow,head]) {
    tube(dark,.203,[x,y,z-.21],[x,y,z+.21]);
    tube(yellow,.12,[x,y,z+.21],[x,y,z+.24]);
  }
  const hook=[head[0],3.17,head[2]];
  part('falls',head);
  tube(dark,.023,head,hook);
  part('load',hook);
  ball(orange,...hook,.082,.11,.08);
  trap(hook[0],2.12,hook[2]);
  for(const angle of [0,2.094,4.189]) {
    tube(0xf1d596,.014,hook,[hook[0]+.46*Math.cos(angle),2.18,hook[2]+.46*Math.sin(angle)]);
  }
  part('ship');

  // Side roller, hydraulic pot hauler and stainless sorting bench.
  rail([-.3,1.255,1.52],[.73,1.255,1.52],.22);
  rail([-.3,1.255,-1.52],[1.61,1.255,-1.52],.22);
  box(steel,1.41,1.436,1.336,1.13,.321,.28);
  tube(yellow,.107,[.88,1.65,1.42],[1.947,1.65,1.42]);
  tube(dark,.112,[2.18,1.29,1.11],[2.18,2.03,1.11]);
  tube(yellow,.257,[2.18,2,1.05],[2.18,2,1.337]);
  tube(dark,.166,[2.18,2,1.337],[2.18,2,1.387]);
  tube(silver,.063,[2.18,2,1.387],[2.18,2,1.405]);
  for(const x of [2.67,3.44]) box(steel,x,1.47,.91,.07,.387,.79);
  box(silver,3.05,1.688,.91,.938,.083,.9);
  box(steel,3.05,1.735,.91,.8,.019,.82);
  for(let i=0;i<3;i++) {
    box(0xe06b30,.56+i*.46,1.447,-.98,.424,.331,.733);
    box(dark,.56+i*.46,1.615,-.98,.351,.012,.648);
  }
}
