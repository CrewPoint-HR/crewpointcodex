(async () => {
  'use strict';
  const qs = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 920px)');
  const intro = qs('.pitch');
  const pause = qs('.soundless');
  let paused = false;
  function fitScene() {
    if (intro) qs('.horizon').style.setProperty('--intro-height', intro.offsetHeight + qs('header').offsetHeight + 'px');
  }
  if (intro) {
    fitScene();
    new ResizeObserver(fitScene).observe(intro);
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
  // Older mobile engines cannot transition ::details-content. Only intercept
  // explicit clicks there, so find-in-page and scripted selections still work.
  if (Element.prototype.animate && !CSS.supports('selector(details::details-content) and (transition-behavior:allow-discrete)')) {
    const running = new WeakMap();
    function slide(row, open, group) {
      const start = row.getBoundingClientRect().height;
      running.get(row)?.animation.cancel();
      // Temporarily release the closing sibling so the browser leaves its body visible.
      if (group && !open) row.removeAttribute('name');
      if (group && open) row.setAttribute('name',group);
      row.open = true;
      const end = open ? row.offsetHeight : row.firstElementChild.offsetHeight + row.offsetHeight - row.clientHeight;
      const animation = row.animate({height:[start+'px',end+'px'],overflow:['hidden','hidden']},
        {duration:360,easing:'cubic-bezier(.27,.58,.23,1)',fill:'both'});
      running.set(row,{animation,open,group});
      animation.onfinish = () => {
        if (running.get(row)?.animation !== animation) return;
        running.delete(row);
        if (!open) row.open = false;
        if (group && !open) row.setAttribute('name',group);
        animation.cancel();
      };
    }
    document.addEventListener('click',event => {
      const row = event.target.closest('main details > summary')?.parentElement;
      if (!row || event.defaultPrevented || reduced.matches || paused) return;
      event.preventDefault();
      const last = running.get(row);
      const group = last?.group || row.getAttribute('name');
      const open = !(last?.open ?? row.open);
      if (open && group) {
        for (const peer of all('main details[open][name]')) {
          if (peer !== row && peer.getAttribute('name') === group) slide(peer,false,group);
        }
      }
      slide(row,open,group);
    });
  }
  // Career choices work independently of GSAP and the 3D renderer.
  const routes = all('#career .routes button');
  function chooseRoute(button) {
    const choice = button.getAttribute('aria-controls');
    const estimate = qs('#mapEstimate');
    estimate.href='details.html?route='+choice+'#calc';
    estimate.querySelector('span').textContent=choice==='global'?'Обсудить контракт':'Рассчитать доход';
    window.crewTrip.selectRoute(choice);
    if (button.getAttribute('aria-pressed')==='true') return;
    for (const route of routes) {
      const current = route===button;
      route.setAttribute('aria-pressed',String(current));
      document.getElementById(route.getAttribute('aria-controls')).hidden = !current;
    }
    const url = new URL(location.href);
    if (url.hash==='#career' && url.searchParams.get('career')!==choice && url.protocol!=='file:') {
      url.searchParams.set('career',choice);
      history.replaceState(history.state,'',url);
    }
  }
  routes.forEach((button,index)=>{
    button.addEventListener('click',()=>chooseRoute(button));
    button.addEventListener('keydown',event=>{
      const n = routes.length;
      const next = {ArrowUp:(index+n-1)%n,ArrowDown:(index+1)%n,Home:0,End:n-1}[event.key];
      if (next===undefined) return;
      event.preventDefault();
      routes[next].focus();
      chooseRoute(routes[next]);
    });
  });
  const requested = new URLSearchParams(location.search).get('career');
  const initial = routes.find(route=>route.getAttribute('aria-controls')===requested);
  if (initial) chooseRoute(initial);

  if (!intro || !window.gsap) return;
  const timelines = CSS.supports('animation-timeline: scroll(root)') &&
    CSS.supports('animation-range: entry 0% entry 100%') && CSS.supports('view-timeline-inset: 0 29%');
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
    if (!timelines) animateLegs(steps,legs);
    return () => {
      observer.disconnect();
      legs.forEach(({lamp,leg})=>{lamp.remove();leg?.remove();});
    };
  }
  // Fallback for browsers without view timelines.
  function animateLegs(steps,legs) {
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
      .to('.watch',{y:'-8vh',duration:.76},.05)
      .fromTo('.tide',{y:0,yPercent:101,opacity:0},{y:0,yPercent:0,opacity:1,duration:.76},.05);
  }
  // Loading ScrollTrigger starts its frame loop even without any triggers.
  // Only older engines need it, and the intro above is independent of it.
  if (!timelines) {
    // The local UMD build expects a classic script, not an ES module.
    await new Promise(resolve=>{
      const plugin=document.createElement('script');
      plugin.src='assets/vendor/ScrollTrigger.min.js';
      plugin.onload=plugin.onerror=resolve;
      document.head.append(plugin);
    });
    if (!window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
  }

  // Retire the scroll timelines as soon as their section is out of range.
  // In particular, the SVG wake and number colours need paint on WebKit.
  const horizon=qs('.horizon'), route=qs('.passage');
  const legs=qs('.voyage-steps');
  function setLocalMotion(section,active) {
    section.classList.toggle('native-drift',active);
    if (section===route) legs.classList.toggle('native-legs',active);
  }
  const localMotion = timelines && new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries)
      setLocalMotion(target,isIntersecting && !paused && !reduced.matches);
  },{rootMargin:'160px 0px'});
  let passage, sky;
  function syncMotion() {
    const enabled = !paused && !reduced.matches;
    if (localMotion) {
      localMotion.disconnect();
      for (const section of [horizon,route]) {
        setLocalMotion(section,false);
        if (enabled && (section===route || !mobile.matches)) localMotion.observe(section);
      }
    } else {
      sky?.revert();
      sky = enabled && !mobile.matches ? gsap.context(parallax) : null;
    }
    passage?.revert();
    passage = null;
    if (enabled && qs('#voyageLeg') && CSS.supports('offset-path','path("M0 0L1 1")')) {
      passage = gsap.context(animatePassage);
    }
  }
  syncMotion();
  mobile.addEventListener('change',syncMotion);
  reduced.addEventListener('change',syncMotion);
  pause?.addEventListener('click',syncMotion);

  if (timelines) return;
  // Accordion and role changes above the passage can shift its start.
  let refit;
  const above = all('.horizon,#tour,#how');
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
