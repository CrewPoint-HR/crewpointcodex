// Both pages keep the still visible while a visitor scrolls past the ship.
window.shipPlayback = (() => {
  function observe(element, change) {
    let inView=false, playing=false, timer, frame;
    function set(value) {
      if(playing===value) return;
      playing=value;
      change(value);
    }
    function settle() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      set(false);
      if(!inView || document.hidden) return;
      // A long paint can let a timer run before the next scroll event.
      // Check the position again across two rendered frames before loading GL.
      const top=window.scrollY;
      timer=setTimeout(()=>{
        frame=requestAnimationFrame(()=>{
          frame=requestAnimationFrame(()=>{
            if(!inView || document.hidden) return;
            if(window.scrollY!==top) settle();
            else set(true);
          });
        });
      },260);
    }
    new IntersectionObserver(([entry])=>{
      inView=entry.isIntersecting && entry.intersectionRatio>=.24;
      settle();
    },{threshold:.24}).observe(element);
    window.addEventListener('scroll',()=>{if(inView) settle();},{passive:true});
    document.addEventListener('visibilitychange',settle);
  }

  // Software WebGL can block scrolling for hundreds of milliseconds per draw.
  // Reserve those renders for direct manipulation and the interior view.
  function software(gl) {
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    return !!info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }

  const names={fish:'Рыболовный траулер',transport:'Перегрузчик',crab:'Краболовное судно',tanker:'Танкер',world:'Контейнеровоз'};
  const prefixes={fish:'trawler',transport:'transport',crab:'crabber',tanker:'tanker',world:'container'};
  // Use the same ship-space points on the tour and in the owner's brief.
  const tankerStations=[
    {key:'deck',anchor:[-2.62,1.6,.75],pin:[.33,.12]},
    {key:'bridge',anchor:[4.01,3.69,1.34],pin:[.91,.14]},
    {key:'engine',anchor:[4.52,.72,1.27],pin:[.808,.96]},
    {key:'pump',anchor:[-.30,1.8,1.28],pin:[.502,.96]},
    {key:'cabins',anchor:[4.48,2.047,.986],pin:[.96,.541]},
    {key:'cadet',anchor:[-5.92,1.86,.43],pin:[.086,.255]}
  ];
  // Normalised scene.project() outputs captured with the matching WebP views.
  const tankerPoints={
    deck:[[0.3719,0.6852],[0.7703,0.3461],[0.7981,0.6977],[0.5195,0.6432],[0.7886,0.526],[0.1729,0.6943]],
    bridge:[[0.3512,0.6924],[0.7468,0.3661],[0.7735,0.7522],[0.5002,0.6534],[0.762,0.573],[0.1534,0.6829]],
    engine:[[0.3222,0.6368],[0.7352,0.3732],[0.7662,0.7461],[0.4686,0.6144],[0.7621,0.5764],[0.1165,0.604]],
    pump:[[0.3557,0.6708],[0.7768,0.3654],[0.8073,0.7214],[0.5083,0.643],[0.8002,0.5467],[0.1458,0.662]],
    cabins:[[0.3259,0.6533],[0.7473,0.3743],[0.7784,0.7513],[0.477,0.6297],[0.7727,0.5763],[0.1158,0.6253]],
    cadet:[[0.4089,0.6559],[0.7879,0.3235],[0.8137,0.6782],[0.5509,0.613],[0.8033,0.5089],[0.2194,0.6615]]
  };
  const transportStations=[
    {key:'deck',anchor:[-2.18,2.22,0],pin:[.365,.143]},
    {key:'bridge',anchor:[4.01,3.69,1.34],pin:[.91,.14]},
    {key:'engine',anchor:[4.52,.72,1.27],pin:[.808,.96]},
    {key:'cold',anchor:[1.73,.724,1.27],pin:[.52,.96]},
    {key:'cabins',anchor:[4.48,2.047,.986],pin:[.96,.541]},
    {key:'cadet',anchor:[-5.92,1.86,.43],pin:[.086,.255]}
  ];
  const transportPoints={
    deck:[[0.3784,0.5671],[0.7725,0.3489],[0.8006,0.7115],[0.6375,0.7441],[0.7915,0.5381],[0.1701,0.6688]],
    bridge:[[0.3518,0.5948],[0.7468,0.3661],[0.7735,0.7522],[0.6151,0.7769],[0.762,0.573],[0.1534,0.6829]],
    engine:[[0.345,0.5513],[0.7352,0.3732],[0.7662,0.7461],[0.5939,0.748],[0.7621,0.5764],[0.1165,0.604]],
    cold:[[0.3595,0.5444],[0.7526,0.3643],[0.7837,0.7387],[0.611,0.7415],[0.7791,0.5681],[0.1312,0.5986]],
    cabins:[[0.3449,0.5584],[0.7473,0.3743],[0.7784,0.7513],[0.6039,0.7603],[0.7727,0.5763],[0.1158,0.6253]],
    cadet:[[0.411,0.5544],[0.7879,0.3235],[0.8137,0.6782],[0.6614,0.7163],[0.8033,0.5089],[0.2194,0.6615]]
  };
  const worldStations=[
    {key:'deck',anchor:[-2.594,1.97,1.02],pin:[.322,.132]},
    {key:'bridge',anchor:[3.29,4.212,1.38],pin:[.845,.094]},
    {key:'engine',anchor:[3.87,.782,1.27],pin:[.813,.963]},
    {key:'reefer',anchor:[.215,2.12,1.06],pin:[.537,.967]},
    {key:'cabins',anchor:[3.362,2.825,.821],pin:[.958,.334]},
    {key:'cadet',anchor:[-6.103,1.93,.538],pin:[.086,.206]}
  ];
  const worldPoints={
    deck:[[0.3831,0.6503],[0.7402,0.2953],[0.7713,0.7315],[0.5499,0.5972],[0.7286,0.4605],[0.1626,0.6864]],
    bridge:[[0.3651,0.658],[0.7138,0.3142],[0.7432,0.769],[0.5271,0.6158],[0.6989,0.4924],[0.148,0.6851]],
    engine:[[0.334,0.6083],[0.697,0.3265],[0.732,0.7538],[0.5066,0.5876],[0.6985,0.4945],[0.1161,0.6116]],
    reefer:[[0.3508,0.6329],[0.7197,0.3264],[0.7541,0.7534],[0.5252,0.5994],[0.7166,0.4869],[0.1272,0.6452]],
    cabins:[[0.3414,0.6205],[0.7076,0.3337],[0.7427,0.7613],[0.5153,0.5969],[0.7081,0.4984],[0.121,0.6242]],
    cadet:[[0.4246,0.6583],[0.7374,0.2968],[0.7636,0.6886],[0.5697,0.5907],[0.7231,0.4433],[0.2294,0.7128]]
  };
  // The public link describes a vessel. The existing brief and quote use
  // "world" for the wider international fleet, regardless of vessel type.
  const vessel=new URLSearchParams(location.search).get('vessel');
  const requested=vessel==='container'?'world':vessel;
  const layouts={
    transport:{stations:transportStations,points:transportPoints},
    tanker:{stations:tankerStations,points:tankerPoints},
    world:{stations:worldStations,points:worldPoints}
  };
  function picture(image,fleet,station,night,animate) {
    const ship=prefixes[fleet];
    const version=fleet==='fish'||fleet==='crab'?'?v=bridge2':'';
    const src='assets/images/'+ship+'-'+station+(night?'-night':'')+'.webp'+version;
    const previous=image.getAttribute('src');
    if(previous===src) return;
    image.src=src;
    if(!previous || !animate || !image.animate) return;
    const switching=!previous.includes('/'+ship+'-');
    // Keep rapid selections from revealing a stale route or fleet.
    image.decode().then(()=>{
      if(image.getAttribute('src')!==src) return;
      image.getAnimations().forEach(animation=>animation.cancel());
      image.animate([{opacity:.35,translate:switching?'3% 0':'0 0'},{opacity:1,translate:'0 0'}],
        {duration:switching?400:240,easing:'ease-out'});
    }).catch(()=>{});
  }
  return {observe,software,picture,names,layouts,requested};
})();
