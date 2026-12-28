// Only non-personal selection codes cross pages. Free text stays in the form.
window.crewTrip = (() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const fields = {
    vessel:byId('formVessel'), station:byId('formRole'),
    cabin:byId('formCabin'), plan:byId('formPackage')
  };
  const key = 'crewpoint:trip:' + new URL('.',location.href).pathname;
  const query = new URLSearchParams(location.search);
  const ships = {fish:'Траулер',transport:'Перегрузчик',crab:'Краболов',tanker:'Танкер',world:'Контейнеровоз'};
  const specialist = {cold:'transport',pump:'tanker',reefer:'world'};
  const plans = ['docs','start','pro','upgrade','crab','start-crab','global'];
  const routes = {start:'start',comfort:'upgrade',capital:'crab',global:'global'};
  const shared = plans.includes(query.get('plan')) && query.has('salary');
  let manual = new Set(), invited = false, writing = false;
  function valid(name, value) {
    return [...fields[name].options].some(o=>o.value===value) ? value : '';
  }
  function codes() {
    return Object.fromEntries(Object.entries(fields).map(([name,field])=>[name,field.value]));
  }
  function render() {
    const {vessel,station,cabin,plan} = codes();
    const parts = [ships[vessel], station && fields.station.selectedOptions[0].textContent,
      cabin && 'Пожелание — каюта на '+cabin+' места',
      plan && fields.plan.selectedOptions[0].textContent.split(' — ')[0]];
    const context=byId('calcTrip');
    if(context) {
      const job=parts.slice(0,3).filter(Boolean).join(' · ');
      context.hidden=!job;
      context.textContent=job+' · Изменить в заявке';
    }
    const summary = parts.filter(Boolean).join(' · ');
    byId('tripSummary').textContent = summary || 'Уточнить пожелания';
    byId('tripEdit').hidden = !summary;
    document.querySelector('.trip-ref').hidden = !invited;
    try {
      sessionStorage.setItem(key,JSON.stringify({choices:codes(),manual:[...manual],invited}));
    } catch { /* The form also works without storage. */ }
  }
  function update(changes) {
    const next = {...codes(),...changes};
    // A watchkeeping recommendation should not follow a move off the bridge.
    if (changes.station && changes.station!=='bridge' && ['transport','tanker'].includes(next.vessel) &&
        ['upgrade','pro'].includes(next.plan) && !manual.has('plan') && !Object.hasOwn(changes,'plan')) {
      next.plan='';
    }
    const required = specialist[next.station];
    if (!next.vessel && required && !Object.hasOwn(changes,'vessel')) next.vessel=required;
    writing=true;
    for (const [name,field] of Object.entries(fields)) {
      if (name==='station') {
        const vessel=fields.vessel.value;
        for (const option of field.options) {
          const only = specialist[option.value];
          option.disabled = option.value==='factory' ? ['tanker','world','transport'].includes(vessel) :
            !!(only && vessel && vessel!==only);
        }
      }
      const option=[...field.options].find(o=>o.value===next[name] && !o.disabled);
      const value=option?.value || '';
      if (field.value!==value) {
        field.value=value;
        field.dispatchEvent(new Event('change',{bubbles:true}));
      }
    }
    writing=false;
    render();
  }
  for(const [name,field] of Object.entries(fields)) {
    field.addEventListener('change',()=>{
      if(writing) return;
      manual.add(name);
      const changes={[name]:field.value};
      if(name==='vessel' && !manual.has('plan')) changes.plan='';
      update(changes);
    });
  }
  function restore(fromLink) {
    let saved;
    try { saved=JSON.parse(sessionStorage.getItem(key)); } catch {}
    invited = query.get('invite')==='1' || !!saved?.invited;
    const choices = {};
    for(const name of Object.keys(fields)) {
      choices[name]=valid(name,fromLink ? query.get(name) : saved?.choices?.[name]);
    }
    manual = new Set(!fromLink && Array.isArray(saved?.manual) ? saved.manual : []);
    update(choices);
  }
  restore(shared);
  window.addEventListener('pageshow',event=>{ if(event.persisted) restore(false); });

  function selectShip(vessel,station) {
    const current=codes();
    const changes={};
    if(!manual.has('vessel')) changes.vessel=vessel;
    if(!manual.has('station') && (!manual.has('vessel') || current.vessel===vessel)) {
      if(station || current.vessel!==vessel) changes.station=station || '';
    }
    if(!manual.has('plan') && (current.vessel!==vessel || station==='cadet')) changes.plan='';
    update(changes);
  }
  if (byId('calc') && !shared && valid('vessel',query.get('vessel'))) {
    selectShip(query.get('vessel'),valid('station',query.get('station')));
  }
  function selectPlan(plan,route=false) {
    const {vessel,station}=codes();
    const watchShip = vessel==='transport' ? 'transport' : 'tanker';
    const ship = plan==='global' ? 'world' : ['crab','start-crab'].includes(plan) ? 'crab' :
      ['upgrade','pro'].includes(plan) ? watchShip : plan==='start' ? 'fish' : '';
    if (ship && (route || ['crab','start-crab','global'].includes(plan))) {
      const role = ship===watchShip ? 'bridge' : ship===vessel ? station : '';
      selectShip(ship,role);
    }
    if (!manual.has('plan')) update({plan});
  }
  function selectRoute(route) {
    if (Object.hasOwn(routes,route)) selectPlan(routes[route],true);
  }
  function initialPlan() {
    const {plan,vessel,station} = codes();
    const route = query.get('route');
    if (!shared && Object.hasOwn(routes,route)) return routes[route];
    if (plans.includes(plan)) return plan;
    return vessel==='world'?'global':vessel==='crab'?'crab':
      ['tanker','transport'].includes(vessel)||station==='bridge'?'upgrade':'start';
  }
  document.addEventListener('click', event=>{
    const link=event.target.closest('a');
    if(!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if(link.hasAttribute('data-ask')) byId('questionBox').hidden=false;
    if (link.dataset.choice) {
      // An explicit choice takes precedence over an earlier edit in the form.
      manual.delete('plan');
      selectPlan(link.dataset.choice);
    }
  });
  return {codes,selectShip,selectPlan,selectRoute,initialPlan,shared,get invited(){return invited;}};
})();
