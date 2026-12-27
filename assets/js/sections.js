// Play each entrance as one group. Only the small-screen panels that
// follow the finger need a scrubbed GSAP timeline.
(() => {
  'use strict';
  if (document.body.classList.contains('light-motion') || !window.IntersectionObserver || !Element.prototype.animate) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 920px)');
  const pause = document.querySelector('.soundless');
  const scenes = new Map();
  const running = new Map();
  const played = new Set();
  const tracked = new Map();

  function scene(selector, compose) {
    document.querySelectorAll(selector).forEach(block=>scenes.set(block,compose));
  }
  // Use native transform and opacity keyframes. The browser can composite
  // them while the main thread is loading images or starting WebGL.
  const easeOut = 'cubic-bezier(.16,1,.3,1)';
  const easeBoth = 'cubic-bezier(.65,0,.35,1)';
  function play(block) {
    const group = new Set();
    function from(el, transform, duration=800, delay=0, opacity=0, easing=easeOut) {
      if (!el) return;
      const anim = el.animate([{transform,opacity},{transform:'none',opacity:1}],
        {duration,delay,easing,fill:'backwards'});
      group.add(anim);
      anim.onfinish = () => {
        group.delete(anim);
        if (!group.size && running.get(block)===group) running.delete(block);
      };
    }
    if (document.body.classList.contains('compact-motion')) {
      // Keep the title reveal. Photos, cards and full-width backdrops stay
      // in the page surface rather than moving on large independent layers.
      if (!document.body.classList.contains('slow-scroll')) {
        from(block.querySelector('h2'),'translateY(22px)',520,0,.25);
      }
    } else {
      scenes.get(block)(block,from,narrow.matches);
    }
    if (group.size) running.set(block,group);
  }
  function finish(block) {
    // All final keyframes are the element's natural style.
    running.get(block)?.forEach(animation=>animation.cancel());
    running.delete(block);
  }
  scene('.tour-heading, .atlas-intro, .preparation > div:first-child, #pricing .text-center, #reviews .text-center',
    (block,from,small)=>{
      from(block.querySelector('.label'),'translateX(-36px)',520);
      from(block.querySelector('h2'),small?'translateY(30px)':'translateY(62px)',780);
      const along = !small && block.matches('.tour-heading,.atlas-intro');
      from(block.querySelector('p'),along?'translateX(78px)':'translateY(24px)',800,180);
    });

  scene('.tour-left',(block,from,small)=>{
    from(block.querySelector('.tour-helm'),small?'translateX(-32px)':'translateX(-76px)',680);
    // Keep the leader lines and pins attached to the ship.
    from(block.querySelector('.tour-figure'),'translate(30%,36px) scale(.8) rotate(3deg)',960,0,1,easeBoth);
  });
  scene('.tour-info',(block,from,small)=>{
    from(block,small?'translateY(54px)':'translate(30%,24px)',840,0,.1,easeBoth);
  });
  scene('.tour-jobs',(block,from)=>{
    block.querySelectorAll('button').forEach((el,i)=>from(el,'translateY(38px)',560,i*65));
  });
  scene('.deckhand',(block,from)=>from(block,'translateX(60px) scale(.94)',920,0,.15));
  scene('.preparation .voyage-steps',(block,from,small)=>{
    from(block,small?'translateX(34px)':'translateX(88px)',950,0,.35);
  });
  scene('.chart-frame',(block,from,small)=>{
    block.querySelectorAll('.routes button').forEach((el,i)=>{
      from(el,small?'translateY(24px)':'translateX(-54px)',640,i*90);
    });
    if (!small) from(block.querySelector('.paths'),'translateX(58px)',750,140);
  });
  scene('.paths',(block,from,small)=>{
    if (small) from(block,'translateY(32px)',650);
  });
  scene('.assistance',(block,from)=>{
    block.querySelectorAll(':scope > :not([hidden])').forEach((el,i)=>from(el,'translateY(32px)',620,i*80));
  });
  scene('.pricing-panel',(block,from,small)=>{
    if (small) return;
    const cards=block.querySelectorAll('.p-card');
    from(cards[1],'translateY(55px) scale(.94)',750,0,1);
    from(cards[0],'translate(91%,74px) rotate(-6deg) scale(.89)',990,20,1,easeBoth);
    from(cards[2],'translate(-91%,74px) rotate(6deg) scale(.89)',990,20,1,easeBoth);
  });
  scene('.p-card',(block,from,small)=>{
    if (!small) return;
    const left=block.matches(':first-child');
    from(block,left?'translate(-13%,56px) rotate(-2deg)':'translate(13%,56px) rotate(2deg)',780,0,.2);
  });
  scene('.diligence > div:first-child',(block,from,small)=>{
    from(block,small?'translateX(-42px)':'translateX(-130px)',840);
  });
  scene('.registry > div',(block,from,small)=>{
    from(block,small?'translateX(52px)':'translateX(112px)');
  });
  scene('.reviews-grid',(block,from,small)=>{
    if (small) return;
    [...block.children].forEach((el,i)=>{
      from(el,'translateY('+(i===1?138:78)+'px) rotate('+(i-1)*5+'deg)',900,i*130);
    });
  });
  scene('.review-card',(block,from,small)=>{
    if (small) from(block,'translateY(55px) rotate(2deg) scale(.94)',720);
  });
  scene('#form',(block,from,small)=>{
    from(block.querySelector('.cta-video-bg'),'translateY(48px)',980,0,.08,easeBoth);
    from(block.querySelector('.form-intro'),small?'translateX(-40px)':'translateX(-115px)',840,160);
  });
  scene('#ctaForm',(block,from,small)=>{
    from(block,small?'translateY(48px) scale(.94)':'translateY(95px) scale(.94)',860);
  });

  // Tie the large panels to actual travel. Use an untransformed parent as
  // a reference, and finish early enough for the controls to be fully usable.
  function track(selector, anchor, distance, compose) {
    const block = document.querySelector(selector);
    // The comparison table can be open at a breakpoint or motion change.
    if (!block || block.hidden) return;
    const tl = gsap.timeline({paused:true,defaults:{ease:'power3.out',duration:.8}});
    compose(tl,block);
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
  function settle(event) {
    const section = event.target.closest('section');
    if (!section) return;
    for (const block of tracked.keys()) {
      if (section.contains(block)) release(block);
    }
    for (const block of running.keys()) {
      if (section.contains(block)) finish(block);
    }
    for (const block of scenes.keys()) {
      if (section.contains(block)) played.add(block);
    }
  }
  const enter = new IntersectionObserver(entries=>{
    for (const {target, isIntersecting, boundingClientRect:rect} of entries) {
      if (!isIntersecting || played.has(target)) continue;
      played.add(target);
      if (rect.top < innerHeight*.25 || target.matches(':focus-within')) continue;
      play(target);
    }
  },{rootMargin:'0px 0px 32px'});
  const exit = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting,boundingClientRect:rect} of entries) {
      if (isIntersecting) continue;
      finish(target);
      if (rect.top>innerHeight) played.delete(target);
    }
  },{rootMargin:'140px 0px'});
  function configure() {
    enter.disconnect();
    exit.disconnect();
    for (const block of running.keys()) finish(block);
    for (const block of tracked.keys()) release(block);
    if (reduced.matches || pause?.getAttribute('aria-pressed')==='true') return;
    if (narrow.matches && window.gsap && window.ScrollTrigger) {
      track('.tour-left','.tour-layout',510,tl=>{
        tl.from('.tour-helm',{x:-32,opacity:0,duration:.68},0)
          .from('.tour-figure',{xPercent:22,y:12,scale:.76,rotation:3,duration:1.15,ease:'power2.inOut'},0);
      });
      track('.deckhand','.passage',520,(tl,block)=>{
        tl.from(block,{clipPath:'inset(35% 0% 35% 0% round 28px)',scale:.94,duration:1.13,ease:'power3.inOut'});
      });
      track('.chart-frame','.chart-frame',490,tl=>{
        tl.from('.routes button',{opacity:0,y:24,stagger:.09,duration:.64});
      });
      track('#form','#form',510,tl=>{
        tl.from('.cta-video-bg',{opacity:.08,y:48,duration:1.12,ease:'power3.inOut'},0)
          .from('.form-intro',{x:-40,opacity:0,duration:.84},.16);
      });
    }
    const compact=document.body.classList.contains('compact-motion');
    for (const block of scenes.keys()) {
      if (tracked.has(block) || (compact && !block.querySelector('h2'))) continue;
      // Package switches have their own animation in packages.js.
      if (block.matches('.pricing-panel:not(.active)')) continue;
      enter.observe(block);
      exit.observe(block);
    }
  }
  document.addEventListener('focusin',settle);
  document.addEventListener('pointerdown',event=>{
    if (event.target.closest('button,a,input,select,summary,canvas')) settle(event);
  },{passive:true});
  window.addEventListener('motionchange',configure);
  narrow.addEventListener('change',configure);
  reduced.addEventListener('change',configure);
  pause?.addEventListener('click',configure);
  configure();
})();
