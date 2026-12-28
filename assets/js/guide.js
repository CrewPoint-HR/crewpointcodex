// Keep career links usable when shared from the map, the footer or another tab.
(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const cover = one('#career-paths');
  if (!cover) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const chapters = all('[data-chapter]');
  const choices = all('[data-pick]');
  const jobs = all('[data-work]');
  const rates = all('[data-fee]');
  const dial = one('.guide-dial');
  const trip = window.crewTrip;
  const query = new URLSearchParams(location.search);
  const routeFor = plan=>({docs:'start',start:'start',pro:'comfort',upgrade:'comfort',
    crab:'capital','start-crab':'capital',global:'global'})[plan];
  let current;

  function priceFor(plan) {
    for (const rate of rates) rate.open = rate.dataset.fee === plan;
  }
  function show(view) {
    trip.estimate(view.dataset.plan);
  }
  trip.onPlanChange = plan => {
    const view=chapters.find(item=>item.dataset.chapter===routeFor(plan));
    if (view.dataset.chapter==='comfort') {
      const transfer=trip.codes().vessel==='transport';
      const type=transfer?'transport':'tanker';
      const name=transfer?'Перегрузчик':'Танкер';
      const ship=view.querySelector('.guide-ship');
      const link=view.querySelector('.guide-tour');
      ship.src='assets/images/'+type+'-bridge.webp';
      ship.alt=name;
      link.href='index.html?vessel='+type+'&station=bridge#tour';
      link.querySelector('span').textContent=name+' в 3D';
    }
    priceFor(plan);
    if (current === view) return;
    current = view;
    view.parentElement.setAttribute('data-ready','');
    const key = view.dataset.chapter;
    for (const chapter of chapters) chapter.hidden = chapter !== view;
    for (const job of jobs) job.hidden = job.dataset.work !== key;
    for (const choice of choices) {
      if (choice.dataset.pick === key) choice.setAttribute('aria-current','true');
      else choice.removeAttribute('aria-current');
    }
    dial.style.setProperty('--bearing', (chapters.indexOf(view) * 23) + 'deg');
    view.querySelector('.guide-model').prepend(dial);
    view.querySelector('img').loading = 'eager';
  };
  function readRoute() {
    const view = chapters.find(item => '#' + item.id === location.hash);
    if (view) {
      show(view);
      // The target may have been hidden when the browser followed its fragment.
      cover.scrollIntoView({block:'start',behavior:'instant'});
    } else if (!current) {
      const plan = trip.currentPlan();
      if (['start','comfort','capital','global'].includes(query.get('route')) && !trip.shared) trip.estimate(plan);
      else trip.onPlanChange(plan);
    }
  }
  function choose(view) {
    show(view);
    if (location.protocol !== 'file:' && location.hash !== '#' + view.id) {
      const url = new URL(location.href);
      url.hash = view.id;
      for (const key of ['plan','route','salary','months','travel','vessel','station','cabin']) url.searchParams.delete(key);
      history.replaceState(history.state,'',url);
    }
    if (cover.getBoundingClientRect().top < -60) {
      cover.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
    }
  }
  choices.forEach((choice,index) => {
    choice.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button) return;
      event.preventDefault();
      choose(chapters[index]);
    });
  });
  window.addEventListener('hashchange',readRoute);
  readRoute();
  const saved = trip.codes().plan;
  if (!trip.shared && !query.has('route') && !location.hash.startsWith('#path-') &&
      !routeFor(saved) && rates.some(rate => rate.dataset.fee === saved)) priceFor(saved);
  for (const view of chapters) {
    view.querySelector('[href="#calc"]')?.addEventListener('click',()=>{
      if (routeFor(trip.currentPlan())!==view.dataset.chapter) trip.estimate(view.dataset.plan);
      else trip.selectPlan(trip.currentPlan(),true);
    });
  }
  for (const link of all('[data-cost]')) {
    link.addEventListener('click',() => {
      const plan=trip.currentPlan();
      priceFor(routeFor(plan)===current.dataset.chapter ? plan : link.dataset.cost);
    });
  }

  // A horizontal swipe on the ship changes the route, a vertical one scrolls.
  let start;
  const views = one('.guide-views');
  views.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0 || !event.target.closest('.guide-model') ||
        event.target.closest('a')) return;
    start = {id:event.pointerId,x:event.clientX,y:event.clientY};
    views.setPointerCapture(event.pointerId);
  });
  views.addEventListener('pointercancel',() => { start = null; });
  views.addEventListener('pointerup',event => {
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 52 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
    const next = chapters.indexOf(current) - Math.sign(dx);
    choose(chapters[(next + chapters.length) % chapters.length]);
  });

  // Give each port its own photo and caption, with no automatic cycling.
  for (const controls of all('.guide-ports')) {
    const photos = [...controls.previousElementSibling.querySelectorAll('figure')];
    let index = 0;
    function selectPort(step) {
      index = (index + step + photos.length) % photos.length;
      photos.forEach((photo,i) => { photo.hidden = i !== index; });
      controls.querySelector('span').textContent = 'Порт ' + (index + 1) + ' из ' + photos.length;
    }
    controls.hidden = false;
    selectPort(0);
    controls.querySelectorAll('button').forEach(button => {
      button.addEventListener('click',() => selectPort(Number(button.dataset.step)));
    });
  }

  // Keep the selected heading clear of the header as a previous row shrinks.
  // Stop following at the first user gesture, including a new tap.
  for (const summary of all('.guide-columns summary, .guide-invite summary')) {
    summary.addEventListener('click', () => {
      const row = summary.parentElement;
      if (row.open) return;
      requestAnimationFrame(() => {
        if (!row.open) return;
        const top = one('header').getBoundingClientRect().bottom + 12;
        const bottom = innerHeight - (one('.sticky-bar.visible')?.offsetHeight || 0) - 16;
        function keepVisible() {
          const rect = row.getBoundingClientRect();
          const target = Math.max(top, Math.min(rect.top, bottom - rect.height));
          if (Math.abs(rect.top - target) >= 1) window.scrollBy({top:rect.top - target,behavior:'instant'});
        }
        keepVisible();
        const motion = row.getAnimations?.({subtree:true}) || [];
        if (!motion.length) return;
        const observer = new ResizeObserver(keepVisible);
        observer.observe(row);
        const controller = new AbortController();
        const stop = () => {
          observer.disconnect();
          controller.abort();
        };
        for (const event of ['pointerdown','wheel','touchmove','keydown']) {
          window.addEventListener(event,stop,{signal:controller.signal,passive:true});
        }
        Promise.allSettled(motion.map(effect => effect.finished)).then(stop);
      });
    });
  }

  const search = one('#guideSearch');
  const answers = all('.guide-answers details');
  const normalize = value => value.toLocaleLowerCase('ru').replace(/ё/g,'е')
    .replace(/[^а-яa-z0-9]+/g,' ').trim();
  const texts = answers.map(answer => normalize(answer.textContent + " " + answer.dataset.terms));
  search.closest('label').hidden = false;
  function findAnswers() {
    const terms = normalize(search.value);
    const words = terms.split(' ').filter(word=>!['как','какая','какие','что','где','у','и','на','в','за','ли','по'].includes(word));
    const matches = answers.filter((answer,i) => {
      answer.hidden = !words.every(word => texts[i].includes(word));
      return !answer.hidden;
    });
    if (matches.length === 1) matches[0].open = true;
    one('.guide-empty').hidden = matches.length > 0;
    one('.guide-results').textContent = !terms ? '' : matches.length ?
      'Найдено вопросов — ' + matches.length : 'Такого вопроса пока нет. Уточните у менеджера или посмотрите цены.';
  }
  search.addEventListener('input',findAnswers);
  window.addEventListener('pageshow',findAnswers);

  const share = one('#guideShare');
  const feedback = one('#guideFeedback');
  const invitation = one('.guide-links a').href;
  share.hidden = false;
  share.addEventListener('click',async () => {
    feedback.textContent = '';
    if (navigator.share) {
      try {
        await navigator.share({title:'CrewPoint',text:'Работа в море с CrewPoint. При первом звонке назови моё имя менеджеру.',url:invitation});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(invitation);
      feedback.textContent = 'Ссылка для друга скопирована';
    } catch {
      feedback.textContent = 'Ссылка для отправки другу — ' + invitation;
    }
  });

  // Let the page remain readable if motion is disabled or unsupported.
  if (!window.IntersectionObserver || !Element.prototype.animate) return;
  const entries = new IntersectionObserver(items => {
    for (const item of items) {
      if (!item.isIntersecting) continue;
      const el = item.target;
      entries.unobserve(el);
      if (reduced.matches || el.matches(':focus-within') || item.boundingClientRect.top < 90) continue;
      // Match the calculator's entrance. A control must stay still once focused.
      const entrance = el.animate([
        {opacity:0,transform:'translateY(17px)'},
        {opacity:1,transform:'none'}
      ],{duration:740,easing:'cubic-bezier(.16,.76,.19,1)'});
      const finish = () => entrance.finish();
      el.addEventListener('focusin',finish);
      entrance.onfinish = entrance.oncancel = () => el.removeEventListener('focusin',finish);
    }
  },{rootMargin:'0px 0px 12px'});
  all('.guide-description, .guide-port, .guide-aside, .guide-rates, .guide-answers, .guide-stub, .guide-invite, .form-intro, #ctaForm')
    .forEach(el => entries.observe(el));
})();
