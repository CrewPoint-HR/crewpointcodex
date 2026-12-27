// Keep the original cards as the source of plan names, prices and form choices.
(() => {
  'use strict';
  const section = document.querySelector('#pricing');
  const find = selector => section.querySelector(selector);
  const tabs = [...section.querySelectorAll('.pricing-tab')];
  const goal = find('#goal');
  const compare = find('.compare-plans');
  const panel = find('#planTable');
  const table = find('table');
  const filter = find('#differences');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 920px)');
  const pause = document.querySelector('.soundless');
  const motion = () => window.gsap && !reduced.matches && pause?.getAttribute('aria-pressed') !== 'true';
  const groups = {
    newbie: {
      cards:find('#panelNewbie'),
      goals:['Получить документы','Уйти в первый рейс','Стать вахтенным матросом'],
      services:[
        ['Запись на обучение и экзамены','docs','start','pro'],
        ['Оформление УЛМ и мореходной книжки','docs','start','pro'],
        ['Личный карьерный план','start','pro'],
        ['Морское резюме и подготовка к интервью','start','pro'],
        ['Рекомендация работодателям','start','pro'],
        ['Повышение до вахтенного матроса после набора стажа','pro']
      ]
    },
    experienced: {
      cards:find('#panelExperienced'),
      goals:['Продлить документы','Найти новый контракт','Продлить и найти контракт'],
      services:[
        ['Аудит действующих документов','renew','full'],
        ['Продление морских документов','renew','full'],
        ['Личный карьерный план','contract','full'],
        ['Обновление резюме и подготовка к интервью','contract','full'],
        ['Рекомендация работодателям','contract','full'],
        ['Персональный менеджер','contract','full']
      ]
    }
  };
  let active, plans, transition;
  const prices = () => [...(panel.hidden ? active.cards : table).querySelectorAll('.p-amount, .plan-price')];
  const finish = () => transition?.progress(1);
  function changeView(previous) {
    if (!motion()) return;
    const amounts = prices();
    const rects = amounts.map(el=>el.getBoundingClientRect());
    transition = gsap.timeline({defaults:{duration:.48,ease:'power3.out',clearProps:'transform,opacity'}});
    // On a narrow screen the cards are stacked. Don't fly prices across several viewports.
    if (previous && !phone.matches) {
      transition.from(amounts,{
        x:i=>previous[i].left-rects[i].left,y:i=>previous[i].top-rects[i].top,
        scale:i=>previous[i].height/rects[i].height,opacity:.65,stagger:.045
      },0);
    } else {
      transition.from(amounts,{y:12,opacity:.2,stagger:.045},.06);
    }
    if (panel.hidden) {
      transition.from(active.cards.querySelectorAll('h3, .p-desc, .p-features, .p-note'),
        {opacity:0,y:12,stagger:.015},0);
    } else {
      transition.from(table.querySelectorAll('thead th, tbody tr:not([hidden]), tfoot tr'),
        {y:9,opacity:0,stagger:.028},0);
    }
  }
  function showDifferences(animate) {
    const rows = [...table.tBodies[0].rows];
    const keep = rows.filter(row=>!row.classList.contains('common'));
    const before = keep[0].getBoundingClientRect().top;
    for (const row of rows) row.hidden = filter.checked && row.classList.contains('common');
    if (!animate || !motion()) return;
    const delta = before - keep[0].getBoundingClientRect().top;
    transition = gsap.timeline({defaults:{duration:.38,ease:'power3.out',clearProps:'transform,opacity'}})
      .from([...keep,table.tFoot.rows[0]],{y:delta,stagger:.018},0);
    if (!filter.checked) transition.from(table.querySelectorAll('.common'),{opacity:0},.13);
  }
  function buildTable() {
    table.tHead.replaceChildren();
    table.tFoot.replaceChildren();
    table.tBodies[0].replaceChildren();
    const head = table.tHead.insertRow();
    const foot = table.tFoot.insertRow();
    function label(row,name,scope) {
      const cell = document.createElement('th');
      cell.scope = scope;
      cell.textContent = name;
      row.append(cell);
      return cell;
    }
    label(head,'Услуги','col');
    label(foot,'Выбор пакета','row');
    for (const plan of plans) {
      const header = label(head,plan.title,'col');
      const amount = document.createElement('strong');
      amount.className = 'plan-price';
      amount.textContent = plan.price;
      header.append(amount);
      const link = document.createElement('a');
      link.href = '#form';
      link.dataset.choice = plan.id;
      link.textContent = 'Выбрать';
      link.setAttribute('aria-label','Выбрать пакет «'+plan.title+'»');
      foot.insertCell().append(link);
    }
    let shared = false;
    for (const [name,...included] of active.services) {
      const row = table.tBodies[0].insertRow();
      if (included.length === plans.length) {
        shared = true;
        row.classList.add('common');
      }
      label(row,name,'row');
      for (const plan of plans) {
        const yes = included.includes(plan.id);
        const icon = document.createElement('span');
        icon.className = yes ? 'included' : 'excluded';
        icon.setAttribute('aria-hidden','true');
        const cell = row.insertCell();
        cell.setAttribute('aria-label',yes ? 'Входит' : 'Не входит');
        cell.append(icon);
      }
    }
    filter.parentElement.hidden = !shared;
    showDifferences(false);
  }
  function recommend() {
    const choice = plans.find(plan=>plan.id===goal.value);
    plans.forEach(plan=>plan.card.classList.toggle('recommended',plan===choice));
    for (const row of table.rows) {
      [...row.cells].forEach((cell,i)=>cell.classList.toggle('chosen',!!choice && plans[i-1]===choice));
    }
    find('.advice').textContent = choice ? 'Вам подойдёт «'+choice.title+'»' : '';
    if (!choice) return;
    if (phone.matches && panel.hidden) choice.card.scrollIntoView({block:'start'});
    if (motion()) {
      finish();
      const targets = panel.hidden ? choice.card.querySelectorAll('h3, .p-amount, .p-features .ck') :
        table.querySelectorAll('.chosen .plan-price, .chosen .included');
      transition = gsap.timeline().from(targets,{opacity:.55,y:7,scale:.96,stagger:.035,
        duration:.38,ease:'power2.out',clearProps:'opacity,transform'});
    }
  }
  function selectGroup(tab) {
    const next = groups[tab.dataset.tab];
    if (next===active) return;
    finish();
    const initial = !active;
    active = next;
    tabs.forEach(item=>{
      item.classList.toggle('active',item===tab);
      item.setAttribute('aria-pressed',String(item===tab));
      const cards = groups[item.dataset.tab].cards;
      cards.classList.toggle('active',item===tab);
      cards.hidden = item!==tab || !panel.hidden;
    });
    plans = [...active.cards.querySelectorAll('.p-card')].map(card=>({
      card,id:card.querySelector('[data-choice]').dataset.choice,
      title:card.querySelector('h3').textContent,price:card.querySelector('.p-amount').textContent
    }));
    goal.replaceChildren(new Option('Все пакеты',''));
    plans.forEach((plan,i)=>goal.add(new Option(active.goals[i],plan.id)));
    filter.checked = false;
    buildTable();
    recommend();
    if (!initial) {
      active.cards.classList.add('visible');
      changeView();
    }
  }
  compare.addEventListener('click',()=>{
    finish();
    const before = prices().map(el=>el.getBoundingClientRect());
    panel.hidden = !panel.hidden;
    active.cards.hidden = !panel.hidden;
    active.cards.classList.add('visible');
    compare.setAttribute('aria-pressed',String(!panel.hidden));
    compare.querySelector('span').textContent = panel.hidden ? 'Сравнить пакеты' : 'К карточкам';
    changeView(before);
    if (phone.matches && !panel.hidden && compare.getBoundingClientRect().top>125) {
      compare.scrollIntoView({block:'start',behavior:motion()?'smooth':'instant'});
    }
  });
  filter.addEventListener('change',()=>{ finish(); showDifferences(true); });
  tabs.forEach(tab=>tab.addEventListener('click',()=>selectGroup(tab)));
  goal.addEventListener('change',recommend);
  reduced.addEventListener('change',finish);
  pause?.addEventListener('click',finish);
  selectGroup(find('.pricing-tab.active'));
  compare.hidden = false;
})();
