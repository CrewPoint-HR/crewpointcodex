// Uses the same salary, one-off expenses and rounded payback day as the ledger.
window.createEarningsGraph = function(root) {
  'use strict';
  const find = selector=>root.querySelector(selector);
  const slider = find('#balanceMonth');
  const plot = find('.balance-plot');
  const zero = find('.balance-zero');
  const cross = find('.balance-cross');
  const cursor = find('.balance-cursor');
  const ticks = find('.balance-ticks');
  const readout = find('.month-value');
  const below = find('.below-line'), above = find('.above-line');
  const debt = find('.below-fill'), gain = find('.above-fill');
  const narrow = matchMedia('(max-width: 400px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const money = new Intl.NumberFormat('ru-RU',{signDisplay:'exceptZero'});
  const state = {base:0,start:0,end:0,progress:1};
  let values, tween, entered = false, inView = false, selected;
  function setTicks(months) {
    const limit = narrow.matches ? 4 : 6;
    const interval = Math.ceil(months/limit);
    const marks = [0];
    for (let m=interval;m<=months-interval;m+=interval) marks.push(m);
    marks.push(months);
    ticks.replaceChildren();
    for (const month of marks) {
      const label = document.createElement('span');
      label.dataset.month = month;
      label.style.left = (month/months*100)+'%';
      label.textContent = month+(month===months?' мес.':'');
      ticks.append(label);
    }
  }
  function select(month) {
    selected = month;
    const amount = values.salary*month-values.expense;
    const text = (month===0?'Старт':month+' мес.')+' · '+money.format(amount)+' ₽';
    readout.textContent = text;
    readout.classList.toggle('negative',amount<0);
    slider.value = month;
    slider.setAttribute('aria-valuetext',text);
    for (const tick of ticks.children) tick.classList.toggle('selected',Number(tick.dataset.month)===month);
    cursor.style.setProperty('--dot',amount<0?'#ffb49a':'#ffdc94');
    readout.classList.toggle('inspecting',month!==values.months);
    drawCursor();
  }
  function drawCursor() {
    const x = selected/values.months;
    cursor.style.left = x*100+'%';
    cursor.style.setProperty('--point',(state.start+(state.end-state.start)*x)+'%');
    cursor.hidden = x>state.progress;
  }
  function draw() {
    const {start,end,base,progress} = state;
    const x = 100*progress;
    const y = start+(end-start)*progress;
    const crosses = y<=base+1e-7 && end<start;
    const cut = crosses ? 100*(start-base)/(start-end) : x;
    const stop = crosses ? base : y;
    const negative = 'M0 '+start+' L'+cut+' '+stop;
    const positive = 'M'+cut+' '+base+' L'+x+' '+y;
    below.setAttribute('d',negative);
    debt.setAttribute('d',negative+' V'+base+' H0Z');
    above.setAttribute('d',crosses?positive:'');
    gain.setAttribute('d',crosses?positive+' V'+base+'Z':'');
    zero.style.top = base+'%';
    cross.hidden = !crosses || values.days>values.months*30;
    cross.style.left = cut+'%';
    cross.style.top = base+'%';
    cross.classList.toggle('near-start',cut<29);
    cross.classList.toggle('near-end',base<28);
    drawCursor();
  }
  function animate(target,seconds) {
    tween?.kill();
    if (!window.gsap || !inView || reduced.matches || document.hidden) {
      Object.assign(state,target);
      draw();
      return;
    }
    tween = gsap.to(state,{...target,duration:seconds,ease:'power2.out',onUpdate:draw});
  }
  function update(next) {
    const {salary,months,expense,days} = next;
    const changed = !values || months!==values.months;
    const initial = !values;
    values = next;
    if (changed) {
      slider.max = months;
      setTicks(months);
    }
    const gross = salary*months;
    const net = gross-expense;
    // Fit the endpoints AND zero, including voyages ending below zero.
    const peak = Math.max(net,expense);
    const low = expense*.65+peak*.35;
    const high = Math.max(net,0)*.65+peak*.35;
    const scale = 84/(high+low);
    const base = 8+high*scale;
    cross.dataset.caption = days+'-й день';
    select(initial || changed ? months : selected);
    animate({base,start:base+expense*scale,end:base-net*scale,progress:1},.44);
    if (!initial && inView && !reduced.matches) {
      const result = document.querySelector('#calcProfit');
      result.getAnimations().forEach(animation=>animation.cancel());
      result.animate([{opacity:.76,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
    }
  }
  const finish = ()=>tween?.progress(1);
  reduced.addEventListener('change',finish);
  narrow.addEventListener('change',()=>{
    if (values) { setTicks(values.months); select(selected); }
  });
  new IntersectionObserver(([entry])=>{
    inView = entry.isIntersecting;
    if (!inView) { finish(); return; }
    if (entered || !values) return;
    entered = true;
    state.progress = 0;
    animate({progress:1},.95);
  },{threshold:.12}).observe(root);
  slider.addEventListener('blur',()=>{ if (values) select(values.months); });
  slider.addEventListener('input',()=>{ finish(); select(slider.valueAsNumber); });
  slider.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse' || event.buttons) return;
    const {left,width} = plot.getBoundingClientRect();
    const month = Math.round(values.months*Math.max(0,Math.min(1,(event.clientX-left)/width)));
    if (month!==selected) { finish(); select(month); }
  });
  slider.addEventListener('pointerleave',event=>{
    if (event.pointerType==='mouse' && document.activeElement!==slider) select(values.months);
  });
  return {update};
};
