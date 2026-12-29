// Stage only nearby entrances. All browsers share the same keyframes and triggers.
(() => {
  'use strict';
  if (!window.IntersectionObserver || !Element.prototype.animate) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 920px)');
  const pause = document.querySelector('.soundless');
  const scenes = new Map();
  const running = new Map();
  const played = new Set();
  const wide = matchMedia('(min-width: 1025px)');
  const sticky = matchMedia('(max-width: 768px)');
  const observers = [];
  let viewportHeight, resizeTimer;

  // Desktop WebKit can skip a large portion of a timed entrance while
  // painting newly exposed content. Sample the same keyframes on each
  // rendered frame there. Keep native playback on phones and other engines.
  const desktopWebKit = navigator.vendor === 'Apple Computer, Inc.' &&
    matchMedia('(hover: hover) and (pointer: fine)').matches &&
    typeof KeyframeEffect === 'function' && typeof Animation === 'function';
  const playing = new Map();
  let frame = 0;
  function advance(now) {
    frame = 0;
    for (const [block, clock] of playing) {
      // Bound the distance travelled after a stall, not the frame rate.
      // Settle even after prolonged overload or returning from a hidden tab.
      clock.elapsed += Math.min(34, now - clock.last);
      clock.last = now;
      if (clock.elapsed >= clock.duration || now - clock.start > clock.duration + 900) {
        finish(block);
        continue;
      }
      clock.group.forEach(entry=>entry.sample(clock.elapsed));
    }
    if (playing.size) frame = requestAnimationFrame(advance);
  }
  function scene(selector, compose) {
    document.querySelectorAll(selector).forEach(block=>scenes.set(block,compose));
  }
  // Keep the first frame static until the reading threshold. Desktop
  // WebKit can prepare its effect in advance without starting its clock.
  const easeOut = () => narrow.matches ? 'cubic-bezier(.165,.84,.44,1)' : 'cubic-bezier(.25,.2,.26,1)';
  const easeBoth = () => narrow.matches ? 'cubic-bezier(.65,0,.35,1)' : 'cubic-bezier(.45,.04,.28,1)';
  function stage(block) {
    if (running.has(block)) return;
    const group = new Set();
    const manual=desktopWebKit && !narrow.matches;
    function from(el, transform, duration=800, delay=0, opacity=0, easing=easeOut()) {
      if (!el) return;
      const style=el.style;
      const saved={transform:style.transform,opacity:style.opacity};
      const willChange=style.willChange;
      // Fully transparent layers can skip rasterisation until the first
      // moving frame. Prepare desktop cards at 1% opacity instead.
      const start={transform,opacity:narrow.matches ? opacity : Math.max(opacity,.01)};
      // Prepare only nearby desktop layers. Movement and fade share
      // one effect so they always reach the end together.
      if (!narrow.matches) style.willChange=transform==='none' ? 'opacity' : 'transform, opacity';
      const frames=[start,{transform:'none',opacity:1}];
      const timing={duration,delay,easing,fill:'backwards'};
      let animation, done=false;
      if (manual) {
        animation=new Animation(new KeyframeEffect(el,frames,timing),document.timeline);
        animation.currentTime=0;
      } else Object.assign(style,start);
      function release() {
        if (!group.delete(entry)) return;
        if (!animation) Object.assign(style,saved);
        style.willChange=willChange;
        if (!group.size) running.delete(block);
      }
      const entry={
        end:duration+delay,
        play() {
          Object.assign(style,saved);
          animation=el.animate(frames,timing);
          animation.onfinish=animation.oncancel=release;
        },
        sample(elapsed) {
          if (done || elapsed<=delay) return;
          done=elapsed>=entry.end;
          animation.currentTime=done ? entry.end : elapsed;
        },
        cancel() {
          animation?.cancel();
          release();
        }
      };
      group.add(entry);
    }
    scenes.get(block)(block,from,narrow.matches);
    if (group.size) running.set(block,{group,manual});
  }
  function finish(block) {
    playing.delete(block);
    if (!playing.size && frame) {
      cancelAnimationFrame(frame);
      frame=0;
    }
    running.get(block)?.group.forEach(entry=>entry.cancel());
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
    from(block.querySelector('.tour-figure'),small?'translate(22%,12px) scale(.76) rotate(3deg)':'translate(34%,42px) scale(.76) rotate(3deg)',1150,0,1,easeBoth());
  });
  scene('.tour-info',(block,from,small)=>{
    from(block,small?'translateY(54px)':'translate(30%,24px)',840,0,.1,easeBoth());
  });
  scene('.tour-jobs',(block,from)=>{
    block.querySelectorAll('button').forEach((el,i)=>from(el,'translateY(38px)',560,i*65));
  });
  scene('.deckhand',(block,from,small)=>{
    from(block,small?'translateY(25px) scale(.97)':'translateX(60px) scale(.96)',930,0,.14,easeBoth());
  });
  scene('.deckhand figcaption',(block,from)=>{
    [...block.children].forEach((el,i)=>from(el,'translateY(18px)',640,i*80));
  });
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
  // The spread needs three columns. At tablet widths the third package
  // occupies a second row and should enter when that row is visible.
  scene('.pricing-panel.active',(block,from)=>{
    if (!wide.matches) return;
    const cards=block.querySelectorAll('.p-card');
    const spread='cubic-bezier(.37,.06,.26,1)';
    from(cards[1],'translate3d(0,36px,0)',750,0,1);
    from(cards[0],'translate3d(89%,48px,0) rotate(-3deg)',1040,45,.18,spread);
    from(cards[2],'translate3d(-89%,48px,0) rotate(3deg)',1040,45,.18,spread);
  });
  scene('.p-card',(block,from)=>{
    if (wide.matches) return;
    const left=block.matches(':first-child');
    from(block,left?'translate(-10%,36px) rotate(-2deg)':'translate(10%,36px) rotate(2deg)',780,0,.2);
  });
  scene('.trip-story',(block,from)=>from(block,'translateY(24px)',740));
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
  scene('.cta-video-bg',(block,from)=>from(block,'none',920,0,.08,easeBoth()));
  scene('.form-intro',(block,from,small)=>{
    from(block,small?'translateX(-36px)':'translateX(-96px)',840);
  });
  scene('#ctaForm',(block,from,small)=>{
    from(block,small?'translateY(32px)':'translateY(54px)',860);
  });

  scene('.guide-description, .guide-port, .guide-aside, .guide-rates, .guide-answers, .guide-stub, .guide-invite, .estimate, .o-head',
    (block,from)=>from(block,'translateY(17px)',740));
  scene('.crew-profile',(block,from,small)=>{
    const column=Array.from(block.parentElement.children).indexOf(block);
    from(block,'translateY(24px)',670,small?0:column*55,.35);
  });

  // A positive margin prepares the initial frame outside the viewport.
  // A separate inset starts playback only once the content can be seen.
  function watch(blocks,inset) {
    if (!blocks.length) return;
    const enter = new IntersectionObserver(entries=>{
      for (const {target,isIntersecting,boundingClientRect:rect} of entries) {
        if (!isIntersecting || played.has(target)) continue;
        played.add(target);
        if (rect.top<innerHeight*.25 || target.matches(':focus-within')) finish(target);
        else {
          // A fast anchor jump can cross both margins in a single frame.
          stage(target);
          const staged=running.get(target);
          if (!staged) continue;
          // Start on a fresh frame, after painting the newly exposed area.
          // Otherwise WebKit can charge the first paint to the animation.
          requestAnimationFrame(now=>{
            if (running.get(target)!==staged) return;
            const {group,manual}=staged;
            if (!manual) group.forEach(entry=>entry.play());
            else {
              const duration=Math.max(...Array.from(group,entry=>entry.end));
              playing.set(target,{group,duration,start:now,last:now,elapsed:0});
              if (!frame) frame=requestAnimationFrame(advance);
            }
          });
        }
      }
    },{rootMargin:'0px 0px -'+inset+'px'});
    observers.push(enter);
    for (const block of blocks) enter.observe(block);
  }
  const nearby = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting,boundingClientRect:rect} of entries) {
      if (isIntersecting && !played.has(target) && rect.top>=innerHeight*.25 && !target.matches(':focus-within')) {
        stage(target);
      }
    }
  },{rootMargin:'200px 0px'});
  // The initial translation can push a card back outside the preparation
  // margin. Clear it farther out so it cannot oscillate across that edge.
  const outside = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) {
        finish(target);
        played.delete(target);
      }
    }
  },{rootMargin:'360px 0px'});

  function settle(event) {
    const section=event.target.closest('section');
    if (!section) return;
    for (const block of scenes.keys()) {
      if (section.contains(block)) {
        played.add(block);
        finish(block);
      }
    }
  }
  function configure() {
    viewportHeight=innerHeight;
    nearby.disconnect();
    outside.disconnect();
    for (const observer of observers) observer.disconnect();
    observers.length=0;
    for (const block of running.keys()) finish(block);
    if (reduced.matches || pause?.getAttribute('aria-pressed')==='true') return;
    const regular=[], panels=[], spread=[];
    for (const block of scenes.keys()) {
      if (block.matches('.pricing-panel')) {
        if (!wide.matches || block.hidden) continue;
        spread.push(block);
      } else if (block.matches('.p-card') && wide.matches) continue;
      else if (block.matches('.tour-left,.tour-info,.deckhand,.chart-frame,.reviews-grid,.estimate,.crew-profile')) panels.push(block);
      else regular.push(block);
      nearby.observe(block);
      outside.observe(block);
    }
    // IntersectionObserver percentages are relative to width. Calculate
    // vertical insets in pixels and account for the sticky bar on phones.
    const bottom=sticky.matches ? 60 : 0;
    watch(regular,Math.round(Math.min(136,innerHeight*.12)+bottom));
    watch(panels,Math.round(Math.min(195,innerHeight*.19)+bottom/2));
    watch(spread,Math.round(Math.min(300,innerHeight*.28)));
  }
  document.addEventListener('focusin',settle);
  document.addEventListener('pointerdown',event=>{
    if (event.target.closest('button,a,input,select,summary,canvas')) settle(event);
  },{passive:true});
  narrow.addEventListener('change',configure);
  wide.addEventListener('change',configure);
  sticky.addEventListener('change',configure);
  window.addEventListener('resize',()=>{
    // Ignore small changes as the mobile address bar scrolls out of view.
    clearTimeout(resizeTimer);
    if (Math.abs(innerHeight-viewportHeight)>Math.max(90,viewportHeight*.12))
      resizeTimer=setTimeout(configure,160);
  });
  reduced.addEventListener('change',configure);
  pause?.addEventListener('click',configure);
  configure();
})();
