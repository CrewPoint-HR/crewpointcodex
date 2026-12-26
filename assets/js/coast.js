(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenes = [...document.querySelectorAll('.scene')];
  let active = 0;
  const videos = document.querySelectorAll('video[data-src]');
  function updateMedia() {
    videos.forEach(video => {
      const box = video.getBoundingClientRect();
      const visible = box.top < innerHeight && box.bottom > 0 && !document.hidden;
      const selected = !video.matches('.scene') || video.matches('.current');
      if (motion.matches || navigator.connection?.saveData || !visible || !selected) {
        video.pause();
      } else {
        if (!video.src) video.src = video.dataset.src;
        video.loop = !video.matches('.scene');
        video.play().catch(() => {});
      }
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(updateMedia);
    videos.forEach(v => observer.observe(v));
  }
  document.addEventListener('visibilitychange', updateMedia);
  motion.addEventListener('change', updateMedia);
  document.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => {
      const next = (active + Number(button.dataset.step) + scenes.length) % scenes.length;
      const target = scenes[next];
      if (!target.src && target.tagName === 'IMG') target.src = target.dataset.src;
      scenes[active].classList.remove('current');
      target.classList.add('current');
      active = next;
      document.querySelector('.scene-index').textContent = String(active + 1).padStart(2,'0');
      document.querySelector('.scene-controls').style.setProperty('--position', (active+1)/scenes.length*100+'%');
      updateMedia();
    });
  });

  const tabs = document.querySelectorAll('.pricing-tab');
  tabs.forEach(tab => {
    tab.setAttribute('aria-pressed', tab.classList.contains('active'));
    tab.addEventListener('click', () => tabs.forEach(t => t.setAttribute('aria-pressed', t === tab)));
  });
  document.querySelector('[data-experienced]')?.addEventListener('click', () => tabs[1].click());
  document.querySelectorAll('[data-choice]').forEach(link => link.addEventListener('click', () => {
    const field = document.querySelector('#formPackage');
    field.value = link.dataset.choice;
    field.dispatchEvent(new Event('change', {bubbles:true}));
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.querySelector('.mobile-menu.active')) {
      document.querySelector('#burgerBtn').click();
    }
  });
})();
