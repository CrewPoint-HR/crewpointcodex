// The native select remains the data source for forms and calculators.
(() => {
  'use strict';
  function enhance(select) {
    const id = select.id;
    const label = select.getAttribute('aria-label');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'select-trigger';
    trigger.id = id + '-trigger';
    trigger.setAttribute('role','combobox');
    trigger.setAttribute('aria-label',label);
    trigger.setAttribute('aria-expanded','false');
    trigger.setAttribute('aria-haspopup','listbox');
    const value = document.createElement('span');
    trigger.append(value);
    const menu = document.createElement('div');
    menu.id = id + '-list';
    menu.className = 'select-options';
    menu.hidden = true;
    menu.setAttribute('role','listbox');
    menu.setAttribute('aria-label',label);
    trigger.setAttribute('aria-controls',menu.id);
    let highlighted = 0;
    let prefix = '';
    let typing;
    const labels = select.labels;
    const items = () => [...select.options].filter(option => !option.disabled);

    function describe(option) {
      let title = option.text;
      let extra = '';
      if (id === 'goal' && option.value) {
        const card = document.querySelector('[data-choice="'+option.value+'"]')?.closest('.p-card');
        if (card) extra = card.querySelector('h3').textContent + ' · ' + card.querySelector('.p-amount').textContent;
      }
      if (id === 'formPackage') {
        const price = title.match(/ — ((?:от )?[\d\s]+₽)$/);
        if (price) {
          title = title.slice(0, -price[0].length);
          extra = price[1];
        }
      }
      if (id === 'calcFleet') {
        title = title.split(' (')[0];
        extra = '≈ ' + Number(option.value).toLocaleString('ru-RU') + ' ₽ в день';
      }
      return {title, extra};
    }
    function sync() {
      const current = select.selectedOptions[0];
      if (!current) return;
      const {title,extra} = describe(current);
      value.textContent = extra && id!=='goal' ? title+' · '+extra : title;
      trigger.classList.toggle('is-placeholder',current.disabled);
      trigger.disabled = select.disabled;
      trigger.title = current.text;
      if (!menu.hidden) close();
    }
    function place() {
      const rect = trigger.getBoundingClientRect();
      const bottomBar = document.querySelector('.sticky-bar.visible');
      const lower = window.innerHeight - (bottomBar?.offsetHeight || 0) - 14;
      const upper = (document.querySelector('.header')?.getBoundingClientRect().bottom || 0) + 10;
      if (rect.bottom < upper || rect.top > lower) return close();
      const width = Math.min(Math.max(rect.width, id==='goal'?334:356), window.innerWidth-24);
      menu.style.width = width+'px';
      menu.style.left = Math.max(12, Math.min(rect.right-width, window.innerWidth-width-12))+'px';
      const below = lower - rect.bottom - 8;
      const above = rect.top - upper - 8;
      const up = below < Math.min(menu.scrollHeight+2, 360) && above > below;
      menu.classList.toggle('opens-up',up);
      const available = Math.max(80, Math.min(360, up?above:below));
      // Leave space for the inset border and stop before a partially visible row.
      const fit = [...menu.children].filter(row=>row.offsetTop+row.offsetHeight+8<=available);
      const last = fit[fit.length-1];
      menu.style.maxHeight = (last ? last.offsetTop+last.offsetHeight+8 : available)+'px';
      menu.style.top = (up ? rect.top-menu.offsetHeight-8 : rect.bottom+8)+'px';
    }
    function mark(index) {
      const rows = [...menu.children];
      highlighted = (index+rows.length)%rows.length;
      rows.forEach((row,i)=>row.classList.toggle('highlighted',i===highlighted));
      const row = rows[highlighted];
      trigger.setAttribute('aria-activedescendant',row.id);
      if (row.offsetTop < menu.scrollTop) menu.scrollTop = row.offsetTop-5;
      if (row.offsetTop+row.offsetHeight > menu.scrollTop+menu.clientHeight)
        menu.scrollTop = row.offsetTop + row.offsetHeight - menu.clientHeight+5;
    }
    function open() {
      const options = items();
      if (!options.length) return;
      menu.replaceChildren(...options.map((option,i)=>{
        const {title,extra} = describe(option);
        const row = document.createElement('div');
        row.id = menu.id+'-'+i;
        row.setAttribute('role','option');
        row.setAttribute('aria-selected', String(option.selected));
        const text = document.createElement('span');
        text.textContent = title;
        row.append(text);
        if (extra) {
          const caption = document.createElement('small');
          caption.textContent = extra;
          row.append(caption);
        }
        row.addEventListener('click',()=>commit(i));
        row.addEventListener('pointermove',event=>{
          if (event.pointerType==='mouse' && highlighted!==i) mark(i);
        });
        return row;
      }));
      menu.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      place();
      if (menu.hidden) return;
      mark(Math.max(0,options.findIndex(option=>option.selected)));
      window.addEventListener('resize',place);
      window.addEventListener('scroll',place,{passive:true});
    }
    function close(){
      menu.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      trigger.removeAttribute('aria-activedescendant');
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place);
      prefix='';
    }
    function commit(index) {
      const option = items()[index];
      close();
      trigger.focus({preventScroll:true});
      select.value=option.value;
      select.dispatchEvent(new Event('input',{bubbles:true}));
      select.dispatchEvent(new Event('change',{bubbles:true}));
    }
    trigger.addEventListener('click',()=>menu.hidden ? open() : close());
    trigger.addEventListener('keydown',event=>{
      const key = event.key;
      if (key==='Tab' || key==='Escape') {
        if (!menu.hidden) close();
        return;
      }
      if (key==='Enter' || key===' ') {
        event.preventDefault();
        return menu.hidden ? open() : commit(highlighted);
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (['ArrowDown','ArrowUp','Home','End'].includes(key)) {
        event.preventDefault();
        const wasClosed = menu.hidden;
        if (wasClosed) open();
        if (key==='Home') mark(0);
        else if (key==='End') mark(items().length-1);
        else if (!wasClosed) mark(highlighted + (key==='ArrowDown'?1:-1));
      } else if (key.length===1) {
        event.preventDefault();
        if (menu.hidden) open();
        clearTimeout(typing);
        prefix+=key.toLocaleLowerCase('ru');
        typing=setTimeout(()=>{prefix='';},700);
        const i=items().findIndex(opt=>opt.text.toLocaleLowerCase('ru').startsWith(prefix));
        if (i>=0) mark(i);
      }
    });
    function outside(event){
      if (!menu.hidden && !trigger.contains(event.target) && !menu.contains(event.target)) close();
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    menu.addEventListener('mousedown',e=>e.preventDefault());
    select.after(trigger);
    document.body.append(menu);
    [...labels].forEach(el => {el.htmlFor=trigger.id;});
    select.hidden=true;
    select.addEventListener('change',sync);
    new MutationObserver(sync).observe(select,{childList:true});
    window.addEventListener('pageshow',sync);
    sync();
  }
  document.querySelectorAll('select').forEach(enhance);
})();
