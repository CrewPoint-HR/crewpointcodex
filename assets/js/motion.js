// Home page only. Full-size translucent layers at 4K/5K can exhaust the
// compositor's tile budget even when scripts take very little time.
(() => {
  const mode = new URLSearchParams(location.search).get('motion');
  const body = document.body;
  const desktop = matchMedia('(min-width:921px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let struggling = false;
  function choose() {
    const pixels = innerWidth * innerHeight * devicePixelRatio ** 2;
    const compact = mode === 'lite' || (mode !== 'full' && desktop.matches &&
      (pixels >= 7500000 || struggling));
    if (compact === body.classList.contains('compact-motion')) return;
    body.classList.toggle('compact-motion',compact);
    window.dispatchEvent(new Event('motionchange'));
  }
  body.classList.toggle('light-motion', mode === 'lite');
  choose();
  if (mode === 'lite' || mode === 'full') return;
  window.addEventListener('resize',choose);

  // Only count consecutive animation frames during a continuous scroll.
  // Time between wheel events alone also includes the user's pauses.
  let scrolling = false, previous, count = 0, misses = 0;
  function measure(now) {
    if (!scrolling || document.hidden) {
      previous = undefined;
      count = misses = 0;
      return;
    }
    scrolling = false;
    if (previous !== undefined) {
      count++;
      if (now - previous > 40) misses++;
    }
    if (misses >= 4) {
      struggling = true;
      window.removeEventListener('scroll',sample);
      body.classList.add('slow-scroll');
      choose();
      return;
    }
    if (count === 12) count = misses = 0;
    previous = now;
    requestAnimationFrame(measure);
  }
  function sample() {
    if (scrolling || !desktop.matches || document.hidden || reduced.matches) return;
    scrolling = true;
    if (previous === undefined) requestAnimationFrame(measure);
  }
  window.addEventListener('scroll',sample,{passive:true});
})();
