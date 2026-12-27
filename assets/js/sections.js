// Home-page scenes. Native scroll sets the pace and an anchor jump never
// waits for an animation. Observe real positions, including after a plan swap.
(() => {
  'use strict';
  if (!window.gsap || !window.IntersectionObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 920px)');
  const pause = document.querySelector('.soundless');
  const scenes = new Map();
  const running = new Map();
  const played = new Set();
  const tracked = new Map();

  // Allocate moving layers just before the panels arrive. A permanent
  // will-change on every card can be expensive on high-density displays.
  const panels = document.querySelectorAll('.horizon,.tour-layout,.chart-frame,.pricing-panel,.reviews-grid');
  const prepare = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) target.classList.toggle('in-view',isIntersecting);
  },{rootMargin:'180px 0px'});

  function scene(selector, compose) {
    document.querySelectorAll(selector).forEach(block=>scenes.set(block,compose));
  }

  // Titles rise into place while the description enters from the side.
  function headline(tl, block, small) {
    tl.from(block.querySelector('.label'),{x:-36,opacity:0,duration:.52},0)
      .from(block.querySelector('h2'),{
        y:small?30:62,opacity:0,duration:.78,ease:'power3.out'
      },0);
    const description = block.querySelector('p');
    if (description) {
      const along = !small && block.matches('.tour-heading,.atlas-intro');
      tl.from(description,{x:along?78:0,y:along?0:24,opacity:0},.2);
    }
  }
  scene('.tour-heading, .atlas-intro, .preparation > div:first-child, #pricing .text-center, #reviews .text-center',headline);

  // The model, leader lines and pins must travel as a single unit.
  scene('.tour-left',(tl,block,small)=>{
    tl.from('.tour-helm',{x:small?-32:-76,opacity:0,duration:.68},0)
      .from('.tour-figure',{xPercent:small?22:34,y:small?12:42,scale:.76,rotation:3,
        duration:1.15,ease:'power2.inOut'},0);
  });
  scene('.tour-info',(tl,block,small)=>{
    tl.from(block,{xPercent:small?0:30,y:small?54:24,opacity:.1,duration:.95,ease:'power2.inOut'});
  });
  scene('.tour-jobs',tl=>{
    tl.from('.tour-jobs button',{opacity:0,y:38,stagger:.065,duration:.56});
  });

  // Widen the portrait independently of the subtle zoom inside it.
  scene('.deckhand',(tl,block,small)=>{
    tl.from(block,{clipPath:small?'inset(35% 0% 35% 0% round 28px)':'inset(0% 65% 0% 5% round 40px)',
      x:small?0:60,scale:.94,duration:1.13,ease:'power3.inOut'});
  });
  scene('.preparation .voyage-steps',(tl,block,small)=>{
    tl.from(block,{x:small?34:88,opacity:.35,duration:.95});
  });

  // Unfold the map around its centre. The plane and geographical labels
  // share a single parent, so their relative positions never change.
  scene('.chart-frame',(tl,block,small)=>{
    tl.from(block,{clipPath:'inset(0% 41% 0% 41%)',duration:1.02,ease:'power3.inOut'},0)
      .from('.routes button',{yPercent:-95,stagger:.08,duration:.64},.26);
    if (!small) tl.from('.paths',{xPercent:55,opacity:0,duration:.72},.38);
  });
  scene('.paths',(tl,block,small)=>{
    if (small) tl.from(block,{y:48,opacity:0,duration:.7});
  });

  // On wide screens deal the cards from the centre of the row. When stacked,
  // each card gets its own entrance as its top reaches the phone viewport.
  scene('.assistance',tl=>tl.from('.assistance > :not([hidden])',{y:32,opacity:0,stagger:.08,duration:.62}));
  scene('.pricing-panel',(tl,block,small)=>{
    if (small) return;
    const cards = block.querySelectorAll('.p-card');
    tl.from(cards[1],{y:55,scale:.94,duration:.75},0)
      .from([cards[0],cards[2]],{
        xPercent:i=>i?-91:91,y:74,rotation:i=>i?6:-6,scale:.89,
        transformOrigin:'50% 12%',duration:1.12,ease:'power2.inOut'
      },.02);
  });
  scene('.p-card',(tl,block,small)=>{
    if (small) tl.from(block,{y:56,xPercent:block.matches(':first-child')?-13:13,
      rotation:block.matches(':first-child')?-2:2,transformOrigin:'50% 16%',opacity:.2,duration:.78});
  });
  scene('.diligence > div:first-child',(tl,block,small)=>{
    tl.from(block,{x:small?-42:-130,opacity:0,duration:.84});
  });
  scene('.registry > div',(tl,block,small)=>{
    tl.from(block,{x:small?52:112,opacity:0,duration:.8});
  });
  scene('.reviews-grid',(tl,block,small)=>{
    if (small) return;
    tl.from(block.children,{y:i=>i===1?138:78,rotation:i=>(i-1)*5,opacity:0,
      transformOrigin:'50% 100%',duration:.9,stagger:.13});
  });
  scene('.review-card',(tl,block,small)=>{
    if (small) tl.from(block,{y:55,rotation:2,scale:.94,opacity:0,duration:.72});
  });

  // Keep the input fields still as soon as the user begins interacting.
  scene('#form',(tl,block,small)=>{
    tl.from('.cta-video-bg',{opacity:.08,y:48,
      duration:1.12,ease:'power3.inOut'},0)
      .from('.form-intro',{x:small?-40:-115,opacity:0,duration:.84},.16);
  });
  scene('#ctaForm',(tl,block,small)=>{
    tl.from(block,{y:small?48:95,scale:.94,opacity:0,duration:.86});
  });

  // Tie the large panels to actual travel. Use an untransformed parent as
  // a reference, and finish early enough for the controls to be fully usable.
  function track(selector, anchor, distance=300) {
    const block = document.querySelector(selector);
    // The comparison table can be open at a breakpoint or motion change.
    if (!block || block.hidden) return;
    const tl = gsap.timeline({paused:true,defaults:{ease:'power3.out',duration:.8}});
    scenes.get(block)(tl,block,narrow.matches);
    // Follow the scroll while the user moves. If they stop part-way
    // through an opening, finish it so labels and buttons are never obscured.
    const playhead = {position:0};
    let settled = false;
    const drive = gsap.to(playhead,{
      position:1,paused:true,ease:'none',duration:1,
      onUpdate() {
        if (playhead.position===0) settled = false;
        if (!settled) tl.pause().progress(playhead.position);
      }
    });
    const trigger = ScrollTrigger.create({
      trigger:anchor,animation:drive,scrub:.23,
      start:'top bottom',end:()=>'+='+Math.min(innerHeight*.55,distance),
      onScrubComplete(st) {
        if (st.progress>0 && !settled) {
          settled = true;
          if (st.progress<1) tl.play();
        }
      }
    });
    tracked.set(block,{trigger,tl});
  }
  function release(block) {
    const entry = tracked.get(block);
    if (!entry) return;
    entry.trigger.kill(false);
    entry.tl.revert();
    tracked.delete(block);
    played.add(block);
  }
  const finish = block => running.get(block)?.progress(1);
  function settle(event) {
    const section = event.target.closest('section');
    if (!section) return;
    for (const block of tracked.keys()) {
      if (section.contains(block)) release(block);
    }
    for (const block of running.keys()) {
      if (section.contains(block)) finish(block);
    }
  }
  const enter = new IntersectionObserver(entries=>{
    for (const {target, isIntersecting, boundingClientRect:rect} of entries) {
      if (!isIntersecting || played.has(target)) continue;
      played.add(target);
      if (rect.top < innerHeight*.25 || target.matches(':focus-within')) continue;
      const tl = gsap.timeline({
        paused:true,defaults:{duration:.8,ease:'power3.out',clearProps:'transform,transformOrigin,opacity,clipPath'},
        onComplete:()=>running.delete(target)
      });
      scenes.get(target)(tl,target,narrow.matches);
      if (tl.duration()) {
        running.set(target,tl);
        tl.play();
      } else tl.kill();
    }
  });
  // Re-arm only after a full pass back above the scene. The extra space
  // avoids retriggering a scene on tiny trackpad movements at its boundary.
  const exit = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting,boundingClientRect:rect} of entries) {
      if (isIntersecting) continue;
      finish(target);
      if (rect.top>innerHeight) played.delete(target);
    }
  },{rootMargin:'140px 0px'});
  function configure() {
    prepare.disconnect();
    panels.forEach(panel=>panel.classList.remove('in-view'));
    enter.disconnect();
    exit.disconnect();
    for (const block of running.keys()) finish(block);
    for (const block of tracked.keys()) release(block);
    if (reduced.matches || pause?.getAttribute('aria-pressed')==='true') return;
    if (!narrow.matches) panels.forEach(panel=>prepare.observe(panel));
    if (window.ScrollTrigger) {
      track('.tour-left','.tour-layout',510);
      if (!narrow.matches) track('.tour-info','.tour-layout',455);
      track('.deckhand','.passage',520);
      track('.chart-frame','.chart-frame',490);
      if (!narrow.matches) track('.pricing-panel.active','.pricing-panel.active',490);
      track('#form','#form',510);
    }
    for (const block of scenes.keys()) {
      if (tracked.has(block)) continue;
      // Package switches have their own animation in packages.js.
      if (block.matches('.pricing-panel') && window.ScrollTrigger) continue;
      enter.observe(block);
      exit.observe(block);
    }
  }
  document.addEventListener('focusin',settle);
  document.addEventListener('pointerdown',event=>{
    if (event.target.closest('button,a,input,select,summary,canvas')) settle(event);
  },{passive:true});
  narrow.addEventListener('change',configure);
  reduced.addEventListener('change',configure);
  pause?.addEventListener('click',configure);
  configure();
})();
