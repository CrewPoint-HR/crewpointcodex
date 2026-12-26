(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const form = byId('request');
  const vessel = byId('vesselType');
  const rating = byId('rating');
  const count = byId('berths');
  const date = byId('boarding');
  const urgent = byId('urgent');
  const fleet = byId('costFleet');
  const daily = byId('dailyCost');
  const ownDays = byId('ownDays');
  const agencyDays = byId('agencyDays');
  const rate = byId('rate');
  const money = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const rub = amount => money.format(amount) + ' ₽';
  const days = value => {
    const form = new Intl.PluralRules('ru').select(value);
    return value + ' ' + ({one:'день',few:'дня',many:'дней'})[form];
  };
  const set = (id, text) => { byId(id).textContent = text; };
  const active = () => vessel.selectedOptions[0];

  // Both selectors use the tariffs and specimen daily losses from the request.
  for (const option of vessel.options) fleet.add(option.cloneNode(true));
  function select(field, value) {
    if (field.value === value) return;
    field.value = value;
    field.dispatchEvent(new Event('change', {bubbles:true}));
  }
  function quote() {
    const data = active().dataset;
    const usd = 'usd' in data;
    const price = Number(data.fee) * count.valueAsNumber * (urgent.checked ? 130 : 100) / 100;
    return {usd, price, formatted:money.format(price) + (usd ? ' $' : ' ₽')};
  }
  function compare() {
    const {usd, price, formatted} = quote();
    byId('exchange').hidden = !usd;
    set('ownTerm', days(ownDays.value));
    set('agencyTerm', days(agencyDays.value));
    ownDays.setAttribute('aria-valuetext', days(ownDays.value));
    agencyDays.setAttribute('aria-valuetext', days(agencyDays.value));
    set('countLabel', count.validity.valid ? count.valueAsNumber + ' чел. · ' + (urgent.checked ? 'срочно, +30%' : 'стандарт') : 'Уточните количество');
    const invalid = !count.validity.valid || !daily.validity.valid;
    const needsRate = usd && (!rate.value || !rate.validity.valid);
    const independent = daily.valueAsNumber * ownDays.valueAsNumber;
    const downtime = daily.valueAsNumber * agencyDays.valueAsNumber;
    const fee = price * (usd ? rate.valueAsNumber : 1);
    const total = downtime + fee;
    const valid = !invalid && !needsRate;
    const scale = Math.max(total, independent, 1);
    byId('ownBar').style.width = (valid ? 100*independent/scale : 0) + '%';
    byId('agencyBar').style.width = (valid ? 100*total/scale : 0) + '%';
    set('ownTotal', invalid ? '—' : rub(independent));
    set('agencyTotal', invalid ? '—' : needsRate ? rub(downtime) + ' + ' + formatted : rub(total));
    set('costDetails', invalid ? '' : 'Простой ' + rub(downtime) + ' + подбор от ' + formatted +
      (valid && usd ? ' (' + rub(fee) + ')' : ''));
    byId('balance').classList.toggle('hint', !valid);
    if (!valid) {
      set('balanceLabel', 'Для сравнения затрат');
      set('balance', !count.validity.valid ? 'Укажите от 1 до 999 человек в заявке' :
        invalid ? 'Укажите потери от 0 до 1 млрд ₽ в сутки' : 'Введите курс доллара в рублях');
      return;
    }
    const diff = Math.round((independent - total)*100)/100;
    set('balanceLabel', diff > 0 ? 'Возможная экономия с CrewPoint' :
      diff < 0 ? 'Самостоятельный поиск дешевле на' : 'Затраты одинаковы');
    set('balance', rub(Math.abs(diff)));
  }
  const today = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  };
  function update() {
    const {formatted} = quote();
    set('estimate', count.validity.valid ? 'от ' + formatted : '—');
    for (const step of all('[data-step]')) {
      step.disabled = count.validity.valid && (step.dataset.step==='1' ?
        count.valueAsNumber >= Number(count.max) : count.valueAsNumber <= Number(count.min));
    }
    set('dateText', date.value ? date.value.split('-').reverse().join('.') : 'Уточним');
    const left = (date.valueAsNumber - Date.parse(date.min)) / 86400000;
    const advice = byId('dateAdvice');
    advice.hidden = !date.value || left >= (urgent.checked ? 7 : 14);
    advice.textContent = left < 0 ? 'Выберите сегодняшнюю или будущую дату.' :
      left < 7 ? 'До посадки меньше недели. Менеджер уточнит, успеем ли мы к этой дате.' :
      'До посадки меньше 14 дней. Рассмотрите срочный подбор.';
    compare();
  }
  function resetDays() {
    agencyDays.min = urgent.checked ? 1 : 10;
    agencyDays.max = urgent.checked ? 7 : 14;
    agencyDays.value = urgent.checked ? 7 : 12;
    update();
  }
  date.min = today();
  date.addEventListener('focus', () => {date.min = today();});
  vessel.addEventListener('change', () => {
    select(fleet, vessel.value);
    daily.value = active().dataset.loss;
    update();
  });
  fleet.addEventListener('change', () => select(vessel, fleet.value));
  urgent.addEventListener('change', resetDays);
  for (const el of [date, count]) el.addEventListener('input', update);
  for (const el of [daily, rate, ownDays, agencyDays]) el.addEventListener('input', compare);
  for (const button of all('[data-step]')) {
    button.addEventListener('click', () => {
      if (!count.validity.valid) count.value = 1;
      else count.stepUp(Number(button.dataset.step));
      update();
    });
  }
  for (const link of all('[data-fleet]')) {
    link.addEventListener('click', () => {
      select(vessel, link.dataset.fleet);
      if (link.dataset.role) select(rating, link.dataset.role);
    });
  }
  resetDays();
  form.querySelector('[type=submit]').disabled = false;
  window.addEventListener('pageshow', () => {
    select(fleet, vessel.value);
    if (agencyDays.max !== (urgent.checked ? '7' : '14')) resetDays();
    else update();
  });

  // Draft stays on the page until the visitor chooses a messenger.
  const draft = byId('draft');
  const dialog = byId('draftDialog');
  const copy = byId('copyBrief');
  let original;
  function refreshLinks() {
    copy.textContent = 'Скопировать текст';
    copy.disabled = !draft.value.trim();
    for (const [id,address] of [['draftTg',window.CREWPOINT.tgOwner],['draftWa',window.CREWPOINT.waOwner]]) {
      const url = new URL(address);
      if (draft.value.trim()) url.searchParams.set('text', draft.value.trim());
      byId(id).href = url.href;
    }
  }
  draft.addEventListener('input',refreshLinks);
  copy.addEventListener('click',async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      copy.textContent = 'Текст скопирован';
    } catch {
      draft.focus();
      draft.select();
      copy.textContent = 'Текст выделен. Скопируйте его вручную';
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    date.min = today();
    if (!form.reportValidity()) return;
    const text = [
      'Здравствуйте! Нужен подбор экипажа.',
      'Флот — ' + active().text,
      'Должность — ' + (rating.value==='Другая должность' ? 'уточню в чате' : rating.value),
      'Количество — ' + count.valueAsNumber + ' чел.',
      'Дата посадки — ' + (date.value ? byId('dateText').textContent : 'по согласованию'),
      'Срок подбора — ' + (urgent.checked ? 'до 7 дней (+30%)' : '10–14 дней'),
      'Ориентир по стоимости — от ' + quote().formatted + '.',
      'Подтвердите, пожалуйста, сроки и стоимость.'
    ].join('\n');
    if (!draft.value.trim() || original !== text) draft.value = text;
    original = text;
    refreshLinks();
    dialog.showModal();
  });
  const cinema = byId('filmDialog');
  const video = cinema.querySelector('video');
  byId('watchFilm').addEventListener('click', () => {
    cinema.showModal();
    video.play().catch(() => { /* Native controls remain available. */ });
  });
  cinema.addEventListener('close', () => video.pause());
  for (const modal of all('.o-modal')) {
    modal.querySelector('.o-close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', event => {
      const r = modal.getBoundingClientRect();
      if (event.target===modal && (event.clientX<r.left || event.clientX>r.right ||
        event.clientY<r.top || event.clientY>r.bottom)) modal.close();
    });
  }

  const rail = byId('vessels');
  const controls = all('.rail-nav button');
  function edges() {
    controls[0].disabled = rail.scrollLeft <= 1;
    controls[1].disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
  }
  controls.forEach((button,index) => button.addEventListener('click', () => {
    const stride = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
    rail.scrollBy({left:stride*(index?1:-1), behavior:motion.matches?'smooth':'instant'});
  }));
  rail.addEventListener('scroll',edges,{passive:true});
  new ResizeObserver(edges).observe(rail);
  edges();

  const stages = all('.stages button');
  const checklist = document.querySelector('.checklist');
  const stacked = window.matchMedia('(max-width: 768px)');
  function placeChecklist() {
    // When stacked, keep the checklist next to the selected step.
    if (stacked.matches) document.querySelector('.stages [aria-pressed=true]').after(checklist);
    else document.querySelector('.stages').after(checklist);
  }
  placeChecklist();
  stacked.addEventListener('change', placeChecklist);
  stages.forEach((button,index) => button.addEventListener('click', () => {
    stages.forEach(el => el.setAttribute('aria-pressed',String(el===button)));
    placeChecklist();
    if (stacked.matches) button.scrollIntoView({block:'start',behavior:motion.matches?'smooth':'instant'});
    set('stageNumber','0' + (index+1) + ' / 04');
    set('stagePeriod',button.dataset.period);
    set('stageTitle',button.querySelector('b').textContent);
    byId('checkItems').replaceChildren(...button.dataset.items.split('|').map(text => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
    if (motion.matches && window.gsap) {
      gsap.from('#checkItems li',{opacity:0,y:6,duration:.32,stagger:.065,ease:'power2.out'});
    }
  }));

  // Only publish approved, anonymised case studies with a specific result.
  const cases = [];
  for (const entry of cases) {
    const card = byId('caseTemplate').content.cloneNode(true);
    for (const field of card.querySelectorAll('[data-case]')) field.textContent = entry[field.dataset.case];
    byId('case-studies').querySelector('.case-grid').append(card);
  }
  byId('case-studies').hidden = !cases.length;
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.bridge-intro > *',{opacity:0,y:14,duration:.55,stagger:.08,ease:'power3.out',clearProps:'transform,opacity'});
      gsap.from('.brief',{opacity:0,y:17,duration:.65,delay:.1,ease:'power3.out',clearProps:'transform,opacity'});
      gsap.from('.bridge-scene img',{scale:1.04,duration:1.8,ease:'power2.out',clearProps:'transform'});
      gsap.from('.crew-profile',{y:18,duration:.65,stagger:.07,ease:'power2.out',clearProps:'transform',
        scrollTrigger:{trigger:'.crew-grid',start:'top 94%',once:true}});
    });
  }
})();
