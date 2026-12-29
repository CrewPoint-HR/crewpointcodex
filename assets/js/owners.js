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
  const surcharge = Number(urgent.dataset.surcharge);
  const fleet = byId('costFleet');
  const urgencyNotes = all('[data-urgent-note]');
  const daily = byId('dailyCost');
  const ownDays = byId('ownDays');
  const agencyDays = byId('agencyDays');
  const rate = byId('rate');
  const money = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const rub = amount => money.format(amount) + '\u00a0₽';
  const plural = new Intl.PluralRules('ru');
  const days = value => {
    const form = plural.select(value);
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
    const price = Number(data.fee) * count.valueAsNumber * (urgent.checked ? 100 + surcharge : 100) / 100;
    return {usd, price, formatted:money.format(price) + (usd ? ' $' : ' ₽')};
  }
  function explainCost(dayGap, fee, diff) {
    const time = days(Math.abs(dayGap)).replace(' ', '\u00a0');
    const loss = rub(Math.abs(dayGap) * daily.valueAsNumber);
    if (!daily.valueAsNumber) return 'При нулевых потерях остаётся только плата за подбор — ' + fee + '.';
    if (!dayGap) return 'Сроки одинаковые. Разница в расходах — плата за подбор ' + fee + '.';
    if (dayGap < 0) {
      return 'С CrewPoint судно простаивает на ' + time + ' дольше. Это ещё ' + loss + ' плюс ' + fee + ' за подбор.';
    }
    const shorter = 'С CrewPoint простой на ' + time + ' короче. ';
    if (!diff) return shorter + 'Экономия на простое точно покрывает подбор за ' + fee + '.';
    return shorter + (diff > 0
      ? 'Из ' + loss + ' экономии вычли ' + fee + ' за подбор.'
      : 'Экономия на простое — ' + loss + ', а подбор стоит ' + fee + '.');
  }
  function compare() {
    const {usd, price, formatted} = quote();
    byId('exchange').hidden = !usd;
    set('ownTerm', days(ownDays.value));
    set('agencyTerm', days(agencyDays.value));
    ownDays.setAttribute('aria-valuetext', days(ownDays.value));
    agencyDays.setAttribute('aria-valuetext', days(agencyDays.value));
    set('countLabel', count.validity.valid ? count.valueAsNumber + ' чел. · ' + (urgent.checked ? 'срочно, +' + surcharge + '%' : 'стандарт') : 'Уточните количество');
    const invalid = !count.validity.valid || !daily.validity.valid;
    const needsRate = usd && (!rate.value || !rate.validity.valid);
    const own = ownDays.valueAsNumber;
    const agency = agencyDays.valueAsNumber;
    const independent = daily.valueAsNumber * own;
    const downtime = daily.valueAsNumber * agency;
    // Round the converted fee once, so both totals and the difference agree to the kopeck.
    const rateUnits = Math.round(rate.valueAsNumber * 10000);
    const fee = usd ? Math.round(price * rateUnits / 100) / 100 : price;
    const total = downtime + fee;
    const valid = !invalid && !needsRate;
    const diff = valid ? Math.round((independent - total) * 100) / 100 : 0;
    byId('costComparison').hidden = invalid;
    set('ownDuration', days(own));
    set('agencyDuration', days(agency));
    set('ownTotal', invalid ? '—' : rub(independent));
    set('agencyTotal', invalid ? '—' : needsRate ? rub(downtime) + ' + ' + formatted : rub(total));
    byId('ownOption').classList.toggle('cheaper', diff < 0);
    byId('agencyOption').classList.toggle('cheaper', diff > 0);
    const scale = Math.max(total, independent, 1);
    byId('ownBar').style.transform = 'scaleX(' + (valid ? independent / scale : 0) + ')';
    byId('agencyBar').style.transform = 'scaleX(' + (valid ? total / scale : 0) + ')';
    byId('costComparison').classList.toggle('unpriced', !valid);
    byId('balance').classList.toggle('hint', !valid);
    byId('balance').classList.toggle('long-amount', valid && (diff === 0 ? total : Math.abs(diff)) >= 100000000);
    if (!valid) {
      set('balanceLabel', 'Для сравнения затрат');
      set('balance', !count.validity.valid ? 'Укажите от 1 до 999 человек в заявке' :
        invalid ? 'Укажите потери от 0 до 1 млрд ₽ в сутки' : 'Введите курс доллара в рублях');
      set('costDetails', invalid ? '' : 'Подбор стоит от ' + formatted + '. Пересчитаем эту сумму в рубли по вашему курсу.');
      return;
    }
    set('balanceLabel', diff > 0 ? 'С CrewPoint дешевле на' :
      diff < 0 ? 'Самостоятельно дешевле на' : 'Расходы одинаковые');
    set('balance', diff === 0 ? 'по ' + rub(total) : rub(Math.abs(diff)));
    const feeText = rub(fee) + (usd ? ' (' + formatted + ')' : '');
    set('costDetails', explainCost(own - agency, feeText, diff));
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
    for (const note of urgencyNotes) note.hidden = !urgent.checked;
    agencyDays.min = urgent.checked ? 1 : 10;
    agencyDays.max = urgent.checked ? 7 : 14;
    agencyDays.value = urgent.checked ? 7 : 12;
    set('agencyMin', days(agencyDays.min));
    set('agencyMax', days(agencyDays.max));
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

  // Only the optional port notes survive reloads in this tab. The draft itself stays in memory.
  const requirements = byId('requirements');
  const notesKey = 'crewpoint:owner-notes:' + location.pathname;
  function storageUnavailable() {
    set('requirementsInfo','Необязательно. Текст сохранится до перезагрузки страницы.');
  }
  try {
    requirements.value = sessionStorage.getItem(notesKey) || '';
    if (requirements.value) requirements.closest('details').open = true;
  } catch { storageUnavailable(); }
  requirements.addEventListener('input', () => {
    try {
      if (requirements.value.trim()) sessionStorage.setItem(notesKey,requirements.value);
      else sessionStorage.removeItem(notesKey);
    } catch { storageUnavailable(); }
  });

  // Refresh only generated lines that changed. Keep additions and edits made in the preview.
  const draft = byId('draft');
  const dialog = byId('draftDialog');
  const copy = byId('copyBrief');
  let previous;
  function updateDraft(fields) {
    if (!previous || !draft.value.trim()) {
      draft.value = ['Здравствуйте! Нужен подбор экипажа.', ...fields,
        'Подтвердите, пожалуйста, сроки и стоимость.'].filter(Boolean).join('\n');
    } else {
      let text = draft.value;
      const added = [];
      fields.forEach((value,i) => {
        const old = previous[i];
        if (value === old) return;
        if (old && text.includes(old)) {
          text = text.replace(old, () => value);
        } else if (value) {
          // A new requirement or a line the visitor rewrote by hand.
          added.push(value);
        }
      });
      if (added.length) text += '\n' + added.join('\n');
      draft.value = text;
    }
    previous = fields;
  }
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
    const note = requirements.value.trim();
    updateDraft([
      'Флот — ' + active().text,
      'Должность — ' + (rating.value==='Другая должность' ? 'уточню в чате' : rating.value),
      'Количество — ' + count.valueAsNumber + ' чел.',
      'Дата посадки — ' + (date.value ? byId('dateText').textContent : 'по согласованию'),
      'Срок подбора — ' + (urgent.checked ? 'до 7 дней (+' + surcharge + '%)' : '10–14 дней'),
      'Стоимость подбора без скидки — от ' + quote().formatted + '.',
      note && 'Порт и особые требования — ' + note
    ]);
    refreshLinks();
    dialog.showModal();
    dialog.scrollTop = 0;
    draft.scrollTop = 0;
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
