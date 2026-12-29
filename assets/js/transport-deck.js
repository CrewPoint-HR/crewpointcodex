// Insulated cargo holds, two pedestal cranes and a slung pallet of fish boxes.
// Shares ship-space coordinates with the aft bridge and machinery space.
export function buildTransportDeck({box,tube,rail,ball,part}) {
  const yellow=0xf5b32e, amber=0xe68c1b, white=0xe9f1ea, steel=0x78949d;
  const dark=0x173148, cable=0x223340, blue=0x368594;
  for (const x of [-4.6,-.65]) {
    const mid=x+1.98;
    // Hatch coamings, sliding panels, seals, dogs and ventilation trunks.
    box(steel,mid,1.43,0,2.95,.34,1.76);
    box(dark,mid,1.615,0,3.04,.055,1.82);
    for(let i=0;i<5;i++){
      part('deck');
      box(white,mid+(i-2)*.61,1.686,0,.599,.095,1.86);
      part('ship');
      for(const s of [-1,1]) box(amber,mid+(i-2)*.61,1.578,s*.921,.067,.153,.045);
    }
    for(const s of [-1,1]){
      box(white,x,1.6,s*.806,.421,.695,.42);
      box(steel,x,1.95,s*.806,.46,.046,.46);
      for(let i=0;i<4;i++) box(dark,x,1.707+i*.05,s*1.022,.32,.022,.018);
    }
    // Turntable with a railed maintenance platform and an offset glazed cab.
    tube(yellow,.305,[x,1.26,0],[x,2.57,0]);
    tube(dark,.323,[x,2.42,0],[x,2.49,0]);
    if(x<-1) part('crane',[x,2.49,0]);
    box(amber,x,2.55,0,.96,.08,1.1);
    for(const s of [-1,1]) {
      rail([x-.47,2.585,s*.54],[x+.47,2.585,s*.54],.21,.33);
      rail([x-.47*s,2.585,-.54],[x-.47*s,2.585,.54],.21,.36);
    }
    box(yellow,x,3.23,0,.62,1.3,.55);
    box(yellow,x-.05,4.087,0,.435,.61,.487);
    box(amber,x+.012,3.165,.38,.485,.675,.29);
    box(dark,x+.012,3.24,.39,.492,.366,.305);
    box(white,x+.012,3.49,.39,.55,.051,.365);
    for(let j=0;j<12;j++) box(steel,x-.331,2.73+j*.137,0,.035,.025,.284);
    for(const z of [-.135,.135]) tube(white,.016,[x-.35,2.61,z],[x-.35,4.32,z]);
    // Tapered boom with twin topping lifts and reeved falls.
    const tip=x+2.42;
    box(yellow,x+1.277,3.223,0,2.45,.195,.295,.213);
    box(amber,x+1.29,3.13,0,2.414,.052,.325,.213);
    for (const s of [-1,1]) {
      tube(cable,.017,[x,4.375,s*.181],[tip,3.52,s*.112]);
      tube(cable,.012,[x-.17,4.33,s*.155],[tip-.14,3.5,s*.106]);
      tube(dark,.113,[x-.044,4.35,s*.14],[x-.044,4.35,s*.265]);
    }
    tube(amber,.117,[tip,3.47,-.19],[tip,3.47,.19]);
    if(x<-1) part('falls',[tip,3.51,0]);
    for(const s of [-1,1]) tube(cable,.012,[tip,3.51,s*.088],[tip,2.91,s*.051]);
    if(x<-1) part('load',[tip,2.91,0]);
    box(yellow,tip,2.88,0,.132,.195,.18);
    box(dark,tip,2.885,0,.14,.061,.19);
    tube(cable,.023,[tip,2.79,0],[tip,2.67,0]);
    ball(dark,tip,2.68,0,.051);
    if(x<-1) {
      box(amber,tip,1.972,0,.98,.088,.712);
      for(const s of [-1,1]) for(const t of [-1,1])
        tube(cable,.013,[tip,2.69,0],[tip+s*.45,2.01,t*.33]);
      for(const dx of [-.23,.23]) for(const dz of [-.16,.16]) {
        for(let i=0;i<3;i++) box(white,tip+dx,2.08+i*.13,dz,.437,.122,.30);
        box(blue,tip+dx,2.208,dz,.049,.4,.32);
      }
    }
    part('lights');
    if(x>-1) ball(0xffda73,x+.31,3.73,0,.068);
    ball(0xffe6ba,x,1.965,.808,.05);
    part('ship');
  }
  // The removable side panel exposes insulated stowage and the air coolers.
  part('cold');
  box(dark,.45,.73,.604,4.9,.75,.054);
  box(steel,.45,.387,.91,4.9,.043,.659);
  for(const y of [.39,1.071]) box(yellow,.45,y,1.263,4.9,.04,.05);
  for(let i=0;i<6;i++) {
    const x=-1.73+i*.53;
    for(let j=0;j<3;j++) box(0xc3e6ee,x,.528+j*.197,1.011,.51,.174,.389);
    box(blue,x,.726,1.216,.054,.574,.021);
  }
  for(const x of [1.73,2.45]) {
    box(blue,x,.724,1.02,.68,.61,.29);
    tube(dark,.251,[x,.724,1.16],[x,.724,1.205]);
    for(let j=0;j<3;j++) box(white,x,.724,1.22,.443,.078,.024,j*Math.PI/3);
    tube(steel,.078,[x,.724,1.219],[x,.724,1.25]);
  }
  part('ship');
}
