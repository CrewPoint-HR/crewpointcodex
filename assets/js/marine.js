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
  let scrolling=false, scrollEnd;
  function updateFilms() {
    const save = reduced.matches || navigator.connection?.saveData || mobile.matches;
    if (pause) pause.hidden = !!save;
    for(const video of films) {
      if(save || scrolling || document.hidden || paused || !visibleFilms.has(video)) {
        clearTimeout(starts.get(video));
        starts.delete(video);
        video.pause();
      } else if(video.paused && !starts.has(video)) {
        // Let the first-screen entrance or an anchor jump finish before decoding.
        const delay=video.matches('.swell') ? 1550 : 340;
        starts.set(video,setTimeout(()=>{
          starts.delete(video);
          if (!video.src) video.src=video.dataset.film;
          video.play().catch(error=>{
            if(error.name!=='AbortError' && pause && video.matches('.swell')) pause.hidden=true;
          });
        },video.src?0:delay));
      }
    }
  }
  // Keep the last decoded frame during a gesture. Don't start a video
  // while passing through its section, including on anchor navigation.
  if (films.length) {
    window.addEventListener('scroll',()=>{
      if (!scrolling) {
        scrolling=true;
        updateFilms();
      }
      clearTimeout(scrollEnd);
      scrollEnd=setTimeout(()=>{
        scrolling=false;
        updateFilms();
      },220);
    },{passive:true});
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
  if (!intro || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  // The same curve drives the painted wake and the vessel. Refit it when a
  // paragraph wraps, without measuring the page during scroll.
  function animatePassage() {
    const steps = all('.voyage-steps li');
    const template = qs('#voyageLeg');
    const legs = steps.map((step,i) => {
      const lamp = document.createElement('i');
      lamp.className = 'port-light';
      lamp.setAttribute('aria-hidden','true');
      step.prepend(lamp);
      if (i===steps.length-1) return {lamp};
      const leg = template.content.firstElementChild.cloneNode(true);
      const ship = leg.querySelector('.leg-ship');
      const wake = leg.querySelector('.leg-wake');
      step.append(leg);
      return {lamp,leg,ship,wake};
    });
    const fit = () => {
      const heights = legs.map(({leg})=>leg?.offsetHeight);
      legs.forEach(({leg,ship},i)=>{
        if (!leg) return;
        const h = heights[i];
        const bend = i%2 ? 24 : -24;
        const d = 'M22 0 C'+(22+bend)+' '+h*.34+' '+(22-bend)+' '+h*.66+' 22 '+h;
        leg.querySelector('.leg-course').setAttribute('d',d);
        leg.querySelector('.leg-wake').setAttribute('d',d);
        ship.style.offsetPath = 'path("'+d+'")';
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    steps.forEach(step=>observer.observe(step));
    const route = gsap.timeline({
      defaults:{ease:'none'},
      scrollTrigger:{trigger:steps[0],endTrigger:steps.at(-1),start:'top 80%',end:'top 61%',scrub:.32}
    });
    steps.forEach((step,i)=>{
      const {lamp,leg,ship,wake} = legs[i];
      const at = 'port'+i;
      route.addLabel(at,i)
        .from(lamp,{opacity:0,scale:.48,duration:.22,ease:'power2.out'},at)
        .fromTo(step,{'--ink':'#ffe2ae'},{'--ink':'#152336',duration:.16},at)
        .from(step.querySelector('div span'),{x:-9,opacity:.7,duration:.3},at);
      if (!leg) return;
      route.fromTo(wake,{strokeDashoffset:1},{strokeDashoffset:0,duration:.86},at+'+=.14')
        .fromTo(ship,{offsetDistance:'0%'},{offsetDistance:'100%',duration:.86},at+'+=.14')
        .fromTo(ship,{opacity:0},{opacity:1,duration:.12},at+'+=.17')
        .to(ship,{opacity:0,duration:.12},at+'+=.85');
    });
    gsap.fromTo('.deckhand img',{scale:1.11,yPercent:-3},{
      scale:1.04,yPercent:1.8,ease:'none',
      scrollTrigger:{trigger:'.passage',start:'top bottom',end:'bottom top',scrub:.45}
    });
    gsap.from('.deckhand figcaption > *',{
      y:18,opacity:0,stagger:.08,duration:.64,ease:'power3.out',
      scrollTrigger:{trigger:'.deckhand',start:'bottom 112%',once:true}
    });
    return () => {
      observer.disconnect();
      legs.forEach(({lamp,leg})=>{lamp.remove();leg?.remove();});
    };
  }
  // The intro plays once. Rebuilding scroll effects on a preference change
  // should neither replay this sequence nor reset the visitor's scroll position.
  if (!reduced.matches) {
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
    reduced.addEventListener('change',()=>tl.progress(1),{once:true});
    pause?.addEventListener('click',()=>tl.progress(1),{once:true});
  }
  function parallax() {
    // Keep the full-size ocean and the gradient in one stationary layer.
    // Only the foreground moves relative to the native scroll.
    const transition = gsap.timeline({
      defaults:{ease:'power1.inOut'},
      scrollTrigger:{trigger:'.horizon',start:'top top',end:'bottom 22%',scrub:true}
    });
    transition.to('.hero-copy',{x:'-4vw',y:-64,duration:.62},.06)
      .to('.logbook',{x:'4vw',duration:.62},.06)
      .to('.watch,.tour-entry',{y:'-8vh',duration:.76},.05)
      .fromTo('.tide',{y:0,yPercent:101,opacity:0},{y:0,yPercent:0,opacity:1,duration:.76},.05);
  }
  let passage, sky;
  function syncSky() {
    sky?.revert();
    sky = !paused && !mobile.matches && !reduced.matches ? gsap.context(parallax) : null;
  }
  function syncMotion() {
    syncSky();
    passage?.revert();
    passage = null;
    if (!paused && !reduced.matches && qs('#voyageLeg') && CSS.supports('offset-path','path("M0 0L1 1")')) {
      passage = gsap.context(animatePassage);
    }
  }
  syncMotion();
  mobile.addEventListener('change',syncSky);
  reduced.addEventListener('change',syncMotion);
  pause?.addEventListener('click',syncMotion);

  // Accordion, package and role changes move the start of later scenes.
  let refit;
  const above = all('.horizon,#tour,#how,#career,#pricing,#trust,#reviews');
  let height = above.reduce((sum,el)=>sum+el.offsetHeight,0);
  const observer = new ResizeObserver(()=>{
    const next = above.reduce((sum,el)=>sum+el.offsetHeight,0);
    if (next === height) return;
    height = next;
    clearTimeout(refit);
    refit = setTimeout(()=>ScrollTrigger.refresh(),130);
  });
  above.forEach(el=>observer.observe(el));
})();
