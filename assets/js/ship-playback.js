// Both pages keep the still visible while a visitor scrolls past the ship.
window.shipPlayback = (() => {
  function observe(element, change) {
    let inView=false, playing=false, timer;
    function set(value) {
      if(playing===value) return;
      playing=value;
      change(value);
    }
    function settle() {
      clearTimeout(timer);
      set(false);
      if(inView && !document.hidden) timer=setTimeout(()=>set(true),180);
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

  const names={fish:'Рыболовный траулер',crab:'Краболовное судно',tanker:'Танкер'};
  const prefixes={fish:'trawler',crab:'crabber',tanker:'tanker'};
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
  function picture(image,fleet,station,night,animate) {
    const ship=prefixes[fleet];
    const src='assets/images/'+ship+'-'+station+(night?'-night':'')+'.webp';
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
  return {observe,software,picture,names,tankerStations,tankerPoints};
})();
