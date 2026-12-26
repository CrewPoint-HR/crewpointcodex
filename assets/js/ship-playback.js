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

  function picture(image,crab,station,night,animate) {
    const ship=crab?'crabber':'trawler';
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
  return {observe,software,picture};
})();
