(() => {
  'use strict';
  const qs = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 920px)');
  const intro = qs('.pitch');
  const routeBox = qs('.logbook');
  const pause = qs('.soundless');
  let paused = false;
  let movement, flightTimer;
  function fitScene() {
    if (intro) qs('.horizon').style.setProperty('--intro-height', intro.offsetHeight + qs('header').offsetHeight + 'px');
  }
  if (intro) {
    fitScene();
    new ResizeObserver(fitScene).observe(intro);
    let hoverFrame;
    routeBox.addEventListener('pointermove', e => {
      if(e.pointerType !== 'mouse' || reduced.matches) return;
      cancelAnimationFrame(hoverFrame);
      hoverFrame=requestAnimationFrame(()=>{
        const r = routeBox.getBoundingClientRect();
        routeBox.style.setProperty('--x', e.clientX-r.left+'px');
        routeBox.style.setProperty('--y', e.clientY-r.top+'px');
      });
    });
  }
  const films=all('[data-film]');
  const visibleFilms=new Set();
  const starts=new Map();
  function updateFilms() {
    const save = reduced.matches || navigator.connection?.saveData || mobile.matches;
    if (pause) pause.hidden = !!save;
    for(const video of films) {
      if(save || document.hidden || paused || !visibleFilms.has(video)) {
        clearTimeout(starts.get(video));
        starts.delete(video);
        video.pause();
      } else if(video.paused && !starts.has(video)) {
        // Allow navigation to a section further down the page to finish first.
        starts.set(video,setTimeout(()=>{
          starts.delete(video);
          if (!video.src) video.src=video.dataset.film;
          video.play().catch(error=>{
            if(error.name!=='AbortError' && pause && video.matches('.swell')) pause.hidden=true;
          });
        },video.src?0:340));
      }
    }
  }
  pause?.addEventListener('click', () => {
    paused = !paused;
    if (paused) stopFlight();
    pause.setAttribute('aria-pressed',String(paused));
    pause.setAttribute('aria-label',paused?'Возобновить движение':'Приостановить движение');
    pause.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    updateFilms();
  });
  const visibility = new IntersectionObserver(entries=>{
    for(const entry of entries) {
      if(entry.isIntersecting) visibleFilms.add(entry.target);
      else visibleFilms.delete(entry.target);
    }
    updateFilms();
  });
  films.forEach(v => visibility.observe(v));
  document.addEventListener('visibilitychange',updateFilms);
  [reduced,mobile].forEach(m => m.addEventListener('change',updateFilms));
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && qs('.mobile-menu.active')) qs('#burgerBtn').click();
  });
  // The paths stay in the SVG. Sample their geometry once and animate a separate
  // layer, so flying over the map does not repaint coastlines, labels or shadows.
  const routes = all('.routes button');
  const courses = all('.courses path');
  const destinations = all('.destination');
  const marker = qs('.bearing');
  const tracks = new Map();
  let selected = 0, inView = false;
  function track(path) {
    if (tracks.has(path)) return tracks.get(path);
    const length = path.getTotalLength();
    const points = Array.from({length:49}, (_,i)=>path.getPointAtLength(length*i/48));
    const unit = 100/32; // SVG units to percentages of the carrier's width.
    let heading = 0;
    const frames = points.map(({x,y},i) => {
      const prev = points[i-1] || points[i];
      const next = points[i+1] || points[i];
      const angle = Math.atan2(next.y-prev.y,next.x-prev.x)*180/Math.PI;
      // Preserve the short turn through west (180 to -180 degrees).
      heading += ((angle-heading+540)%360)-180;
      return {
        transform:'translate('+(x*unit-50)+'%,'+(y*unit-50)+'%) rotate('+heading+'deg)',
        opacity:Math.min(1,i/3,(48-i)/4)
      };
    });
    const data = {frames,duration:Math.min(1850,1080+length*1.6)};
    tracks.set(path,data);
    return data;
  }
  function stopFlight() {
    clearTimeout(flightTimer);
    movement?.cancel();
    movement = null;
  }
  function sail() {
    stopFlight();
    if (!marker?.animate || reduced.matches || paused || document.hidden || !inView) return;
    const {frames,duration} = track(courses[selected]);
    movement = marker.animate(frames,{duration,easing:'cubic-bezier(.27,.14,.67,.91)'});
  }
  routes.forEach((button,index) => {
    button.addEventListener('click', () => {
      const current = document.getElementById(button.getAttribute('aria-controls'));
      const outset = current.hidden;
      selected = index;
      routes.forEach((el,i) => {
        el.setAttribute('aria-pressed',String(i===index));
        document.getElementById(el.getAttribute('aria-controls')).hidden = i!==index;
        courses[i].classList.toggle('active',i===index);
        destinations[i].setAttribute('visibility',i===index?'visible':'hidden');
      });
      if (outset && current.animate && !reduced.matches && !paused)
        current.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
          {duration:320,easing:'ease-out'});
      if (!inView) {
        const rect=marker.parentElement.getBoundingClientRect();
        inView=rect.top<innerHeight && rect.bottom>0;
      }
      sail();
    });
  });
  if (marker) {
    // Don't use a one-shot scroll trigger. A visitor can pass the chart on
    // the way to the form, or return to it after opening a different section.
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        inView = false;
        stopFlight();
      } else if (!inView && entry.intersectionRatio >= .5) {
        inView = true;
        flightTimer = setTimeout(sail,180);
      }
    },{threshold:[0,.5]}).observe(marker.parentElement);
    reduced.addEventListener('change',stopFlight);
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden && movement?.playState==='running') movement.pause();
      else if (movement?.playState==='paused') movement.play();
    });
  }
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  // Refresh only if expanding a step actually pushed the next section down.
  if (intro) {
    const hero = qs('.horizon');
    let height = hero.offsetHeight, refresh;
    new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.height);
      if (next === height) return;
      height = next;
      clearTimeout(refresh);
      refresh = setTimeout(() => ScrollTrigger.refresh(),100);
    }).observe(hero);
  }
  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', () => {
    if (intro) {
      gsap.from('.voyage-steps li:not(:last-child)', {
        '--line':0,stagger:1,ease:'none',duration:1,
        scrollTrigger:{trigger:'.voyage-steps',start:'top 73%',end:'bottom 68%',scrub:.4}
      });
      const tl = gsap.timeline({defaults:{ease:'power3.out',duration:.74}});
      tl.from('.header .logo-icon',{clipPath:'inset(0 49% 0 49%)',duration:.9})
        .from('.header .logo-name',{opacity:.68,x:-10},.13)
        .from('.enrol',{opacity:0,y:8},.05)
        .from('.pitch h1 span',{opacity:0,y:22,stagger:.09},.12)
        .from('.pitch p,.voyage-actions',{opacity:0,y:12,stagger:.08},.33)
        .from('.tour-entry',{opacity:0,duration:.55},.78)
        .from('.logbook',{opacity:0,y:18},.31)
        .from('.itinerary details',{opacity:0,x:12,stagger:.1,duration:.5},.47)
        .from('.itinerary details',{'--draw':0,stagger:.12,duration:.55},.54)
        .from('.facts>div,.deck-links',{opacity:0,y:10,stagger:.07,duration:.5},.6);
    }
  });
  if(intro) media.add('(min-width: 921px) and (prefers-reduced-motion: no-preference)', () => {
    gsap.to('.trawler,.tour-entry',{
      y:()=>qs('.trawler').offsetHeight*.06,ease:'none',
      scrollTrigger:{trigger:'.horizon',start:'top top',end:'bottom top',scrub:.5,invalidateOnRefresh:true}
    });
  });
})();
