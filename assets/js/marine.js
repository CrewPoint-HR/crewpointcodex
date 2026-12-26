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
  let movement;
  function fitScene() {
    if (intro) qs('.horizon').style.setProperty('--intro-height', intro.offsetHeight + qs('header').offsetHeight + 'px');
  }
  if (intro) {
    fitScene();
    new ResizeObserver(fitScene).observe(intro);
    routeBox.addEventListener('pointermove', e => {
      if(e.pointerType !== 'mouse' || reduced.matches) return;
      const r = routeBox.getBoundingClientRect();
      routeBox.style.setProperty('--x', e.clientX-r.left+'px');
      routeBox.style.setProperty('--y', e.clientY-r.top+'px');
    });
  }
  function updateFilms() {
    const save = reduced.matches || navigator.connection?.saveData;
    if (pause) pause.hidden = !!save || mobile.matches;
    all('[data-film]').forEach(v => {
      const r = v.getBoundingClientRect();
      if (save || document.hidden || paused || mobile.matches || r.top >= innerHeight || r.bottom <= 0) {
        v.pause();
      } else {
        if (!v.src) v.src = v.dataset.film;
        v.play().catch(() => { if (pause && v.matches('.swell')) pause.hidden = true; });
      }
    });
  }
  pause?.addEventListener('click', () => {
    paused = !paused;
    if (paused && movement) movement.progress(1);
    pause.setAttribute('aria-pressed',String(paused));
    pause.setAttribute('aria-label',paused?'Возобновить движение':'Приостановить движение');
    pause.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    updateFilms();
  });
  const visibility = new IntersectionObserver(updateFilms);
  all('[data-film]').forEach(v => visibility.observe(v));
  document.addEventListener('visibilitychange',updateFilms);
  [reduced,mobile].forEach(m => m.addEventListener('change',updateFilms));
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && qs('.mobile-menu.active')) qs('#burgerBtn').click();
  });
  // Distances on this diagram represent career changes, not sailing directions.
  const routes = all('.routes button');
  const courses = all('.courses path');
  const marker = qs('.bearing');

  function sail(path) {
    movement?.kill();
    marker.setAttribute('visibility','hidden');
    if (!window.gsap || reduced.matches || paused) return;
    const length = path.getTotalLength();
    const progress = {at:0};
    movement = gsap.to(progress,{
      at:length, duration:1.65, ease:'power2.inOut',
      onUpdate(){
        const p = path.getPointAtLength(progress.at);
        const q = path.getPointAtLength(progress.at + 1);
        const angle = Math.atan2(q.y-p.y, q.x-p.x)*180/Math.PI;
        marker.setAttribute('visibility','visible');
        marker.setAttribute('transform', 'translate('+p.x+' '+p.y+') rotate('+angle+')');
      },
      onComplete(){marker.setAttribute('visibility','hidden');}
    });
  }
  routes.forEach((button,index) => {
    button.addEventListener('click', () => {
      const current = document.getElementById(button.getAttribute('aria-controls'));
      const outset = current.hidden;
      routes.forEach((el,i) => {
        el.setAttribute('aria-pressed',String(i===index));
        document.getElementById(el.getAttribute('aria-controls')).hidden = i!==index;
        courses[i].classList.toggle('active',i===index);
        all('.destination')[i].setAttribute('visibility',i===index?'visible':'hidden');
      });
      if (outset && window.gsap && !reduced.matches && !paused)
        gsap.fromTo(current, {opacity:.4,y:5}, {opacity:1,y:0,duration:.38,overwrite:true});
      sail(courses[index]);
    });
  });
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  if (routes.length) {
    ScrollTrigger.create({trigger:'.chart',start:'top 78%',once:true,onEnter(){
      sail(courses[routes.findIndex(btn=>btn.getAttribute('aria-pressed')==='true')]);
    }});
  }
  all('.itinerary details').forEach(item => item.addEventListener('toggle', () => {
    if (item.open && !reduced.matches && !paused) {
      gsap.from(item.querySelector('div'),{opacity:0,y:-4,duration:.28});
    }
    ScrollTrigger.refresh();
  }));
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
        .from('.logbook',{opacity:0,y:18},.31)
        .from('.rose',{rotation:-32,duration:1.65},.36)
        .from('.itinerary details',{opacity:0,x:12,stagger:.1,duration:.5},.47)
        .from('.itinerary details',{'--draw':0,stagger:.12,duration:.55},.54)
        .from('.facts>div,.deck-links',{opacity:0,y:10,stagger:.07,duration:.5},.6);
    }
  });
  if(intro) media.add('(min-width: 921px) and (prefers-reduced-motion: no-preference)', () => {
    gsap.to('.trawler',{yPercent:8,ease:'none',scrollTrigger:{trigger:'.horizon',start:'top top',end:'bottom top',scrub:.5}});
  });
})();
