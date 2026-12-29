(() => {
  'use strict';
  const root=document.querySelector('.trawl');
  const hero=root.closest('.bridge');
  const view=root.querySelector('.trawl-view');
  const canvas=view.querySelector('canvas');
  const still=view.querySelector('img');
  const tag=view.querySelector('.trawl-tag');
  const pin=view.querySelector('.trawl-pin');
  const dots=[...pin.querySelectorAll('i')];
  const status=root.querySelector('.trawl-status');
  const pause=root.querySelector('.trawl-pause');
  const drag=root.querySelector('.trawl-drag');
  const fleet=document.getElementById('vesselType');
  const vesselName=root.querySelector('.trawl-controls strong');
  const instructions=view.getAttribute('aria-label').slice(vesselName.textContent.length);
  const hour=new Date().getHours();
  const afterDark=hour<6 || hour>=20;
  const role=document.getElementById('rating');
  const count=document.getElementById('berths');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const lite=navigator.connection?.saveData || navigator.deviceMemory<=2;
  const profiles={
    'Матрос': {name:'deck',label:'Рабочая палуба',anchor:[3.28,1.51,.7],photo:[.6934,.5754],tag:[.68,.083]},
    'Вахтенный матрос': {name:'bridge',label:'Ходовой мостик',anchor:[-2.53,3.3,1.42],photo:[.4652,.4515],tag:[.21,.17]},
    'Моторист': {name:'engine',label:'Машинное отделение',anchor:[-.04,.57,1.56],photo:[.5138,.7542],tag:[.5,.963]},
    'Матрос-обработчик': {name:'factory',label:'Цех обработки',anchor:[2.98,.59,1.56],photo:[.6845,.7443],tag:[.68,.952]}
  };
  const general={name:'general',label:'Общий вид'};
  const route=root.querySelector('.ship-route');
  const profilesByFleet={fish:profiles,crab:profiles};
  for(const [type,layout] of Object.entries(shipPlayback.layouts)) {
    const world=type==='world';
    const positions=[
      ['Матрос',world?'Крепление контейнеров':'Грузовая палуба',[.31,.12]],
      ['Вахтенный матрос','Ходовой мостик',[.56,.12]],
      ['Моторист','Машинное отделение',[.74,.96]],
      type==='transport'?['Рефмеханик','Холодильная установка',[.485,.96]]:
      world?['Судовой электрик','Рефконтейнеры',[.416,.13]]:['Донкерман','Грузовой манифольд',[.43,.13]]
    ];
    profilesByFleet[type]=Object.fromEntries(positions.map(([position,label,tag],index)=>{
      const {key,anchor}=layout.stations[index];
      return [position,{name:key,anchor,label,tag,photo:layout.points[key][index]}];
    }));
  }
  const selectedProfile=()=>profilesByFleet[fleet.value]?.[role.value] || general;
  const ns='http://www.w3.org/2000/svg';
  const line=document.createElementNS(ns,'svg');
  const path=document.createElementNS(ns,'path');
  line.classList.add('trawl-line');
  line.append(path);
  pin.before(line);

  let profile,active=false,visible=false,loading=false,failed=false,paused=false;
  let scene,frameId=0,last=0,dx=0,dy=0,dragX=0,start=null;
  let width=0,height=0,tagX=0,tagY=0;
  let budgetSamples=0,slowTime=0,lowPower=false;
  function placeTag() {
    if(!profile?.tag) return;
    const inset=tag.offsetWidth/2+6;
    tagX=Math.min(width-inset,Math.max(inset,width*profile.tag[0]));
    tagY=height*profile.tag[1];
    tag.style.left=tagX+'px';
    tag.style.top=tagY+'px';
  }
  function mark(pos) {
    if(!pos) return;
    const x=pos[0]*width,y=pos[1]*height;
    pin.style.transform='translate('+x+'px,'+y+'px)';
    const sign=tagY>y ? 1 : -1;
    const bend=Math.min(Math.abs(tagY-y)*.5,Math.abs(tagX-x));
    path.setAttribute('d','M'+x+' '+y+' L'+tagX+' '+(y+sign*bend)+' V'+tagY);
  }
  function render(dt) {
    if(lowPower && !dragX) return;
    scene.frame(dt,dx+dragX,dy,!paused && !reduced.matches,lowPower);
    if(profile.anchor && scene.fleet===fleet.value) mark(scene.project(profile.anchor));
  }
  function tick(now) {
    frameId=0;
    if(!visible || !active || document.hidden || !scene || failed || reduced.matches || paused) return;
    if(!last) last=now-34;
    const interval=now-last;
    if(scene.switching || interval>=31) {
      // On slow renderers keep 3D interaction but drop continuous bobbing.
      if (budgetSamples<14) {
        budgetSamples++;
        slowTime+=Math.min(300,interval);
        if((budgetSamples===6 && slowTime>1050) || (budgetSamples===14 && slowTime>1540)) {
          budgetSamples=14;
          lowPower=true;
          pause.hidden=true;
          scene.size(width,true);
          showPose(true);
          return;
        }
      }
      render(Math.min(.45,interval/1000));
      last=now;
    }
    frameId=requestAnimationFrame(tick);
  }
  function schedule() {
    if(frameId) cancelAnimationFrame(frameId);
    frameId=0;
    last=0;
    if(!lowPower && scene && visible && active && !failed && !document.hidden && !paused && !reduced.matches) {
      frameId=requestAnimationFrame(tick);
    }
  }
  function fallback() {
    failed=true;
    schedule();
    if(active) showPose(true);
  }
  function showPose(instant=false) {
    const ready=!!scene && !failed && !reduced.matches;
    const photo=!ready || (lowPower && !dragX);
    root.classList.toggle('trawl-live',ready);
    root.classList.toggle('trawl-photo',photo);
    if(ready) {
      scene.setFleet(fleet.value,instant || paused || lowPower);
      scene.pose(profile.name,instant || paused || lowPower);
      view.removeAttribute('aria-hidden');
      view.tabIndex=0;
    } else {
      view.removeAttribute('tabindex');
      view.setAttribute('aria-hidden','true');
    }
    drag.hidden=!ready;
    pause.hidden=!ready || lowPower;
    if(photo) {
      const night=ready?scene.darkness>=.5:afterDark && (failed || lite || reduced.matches);
      view.style.removeProperty('opacity');
      hero.style.setProperty('--dusk',night?'1':'0');
      shipPlayback.picture(still,fleet.value,profile.name,night,!instant && !paused && !reduced.matches);
      mark(profile.photo);
    } else if(instant || paused || lowPower) render(0);
    schedule();
  }
  function resize() {
    if(!active) return;
    width=view.clientWidth;
    height=view.clientHeight;
    placeTag();
    if(scene && !failed && !reduced.matches) {
      scene.size(width,lowPower);
      if(lowPower && !dragX) mark(profile.photo);
      else render(0);
    } else mark(profile.photo);
  }
  async function load() {
    if(!active || loading || failed || scene || !visible || reduced.matches || lite) return;
    loading=true;
    try {
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
      if(!gl) return fallback();
      const {makeScene}=await import('./trawler-scene.js?v=gear1');
      if(!active || !visible || document.hidden || reduced.matches || failed) return;
      lowPower=shipPlayback.software(gl);
      const next=makeScene(canvas,gl,{fleet:fleet.value,viewport:view,background:hero,lowPower});
      while(active && !lowPower && !next.ready(fleet.value)) await next.prepare(fleet.value);
      if(failed) return;
      scene=next;
      if(!active) return;
      scene.size(width,lowPower);
      showPose(true);
    } catch {
      fallback();
    } finally { loading=false; }
  }
  function quantity() {
    if(!active) return;
    const amount=count.validity.valid?count.valueAsNumber:0;
    const text=amount ? amount+' чел.' : '';
    tag.querySelector('b').textContent=text;
    dots.forEach((dot,i)=>{ dot.hidden=i>=Math.min(amount,5); });
    status.textContent=[vesselName.textContent,tag.querySelector('span').textContent,text].filter(Boolean).join(', ');
    placeTag();
    if(!scene || failed || reduced.matches || (lowPower && !dragX)) mark(profile.photo);
    else if(profile.anchor && (paused || lowPower)) mark(scene.project(profile.anchor));
  }
  function changePose(instant=false) {
    if(!active) return;
    profile=selectedProfile();
    tag.hidden=pin.hidden=profile===general;
    line.style.display=profile===general?'none':'';
    const gear=fleet.value==='crab' && profile.name==='deck';
    tag.querySelector('span').textContent=gear?'Палуба с ловушками':profile.label;
    dx=dy=dragX=0;
    quantity();
    showPose(instant);
  }
  function changeFleet() {
    const wasActive=active;
    route.hidden=fleet.value!=='world';
    let resetRole=false;
    for(const option of role.options) {
      if(option.value!=='Другая должность') {
        option.disabled=!Object.hasOwn(profilesByFleet[fleet.value],option.value);
      }
      if(option.disabled && option.selected) resetRole=true;
    }
    if(resetRole) role.value='Матрос';
    active=Object.hasOwn(shipPlayback.names,fleet.value);
    if(resetRole) role.dispatchEvent(new Event('change',{bubbles:true}));
    hero.classList.toggle('with-trawler',active);
    root.hidden=!active;
    if(!active) {
      hero.style.removeProperty('--dusk');
      schedule();
      return;
    }
    vesselName.textContent=shipPlayback.names[fleet.value];
    view.setAttribute('aria-label',vesselName.textContent+instructions);
    if(!wasActive) {
      profile=selectedProfile();
      resize();
    }
    changePose(!wasActive);
    load();
  }
  function nudge() {
    if(paused) render(0);
    else if(lowPower && !frameId) {
      frameId=requestAnimationFrame(()=>{
        frameId=0;
        if(!active || failed || reduced.matches) return;
        root.classList.toggle('trawl-photo',!dragX);
        if(dragX) render(0);
        else mark(profile.photo);
      });
    }
  }
  view.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home'].includes(event.key)) return;
    event.preventDefault();
    const next=dragX+(event.key==='ArrowLeft'?-.13:.13);
    dragX=event.key==='Home'?0:Math.max(-.71,Math.min(.62,next));
    nudge();
  });
  function rotate(event) {
    if(!scene || failed || reduced.matches) return;
    if(start) {
      dragX=Math.max(-.71,Math.min(.62,start.offset+2*(event.clientX-start.x)/width));
    } else if(event.pointerType==='mouse' && !paused && !lowPower) {
      const rect=view.getBoundingClientRect();
      dx=.15*((event.clientX-rect.left)/width-.5);
      dy=.075*(.5-(event.clientY-rect.top)/height);
    }
    if(start) nudge();
  }
  view.addEventListener('pointerdown',event=>{
    if(!scene || failed || reduced.matches || !event.isPrimary || event.button!==0) return;
    start={x:event.clientX,offset:dragX};
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove',rotate);
  view.addEventListener('lostpointercapture',()=>{start=null;});
  view.addEventListener('pointerleave',()=>{dx=dy=0;});
  pause.addEventListener('click',()=>{
    paused=!paused;
    route.classList.toggle('running',visible && !paused);
    pause.title=paused?'Возобновить движение судна':'Остановить движение судна';
    pause.setAttribute('aria-label',pause.title);
    pause.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    if(paused) showPose(true);
    schedule();
  });
  new ResizeObserver(resize).observe(view);
  shipPlayback.observe(view,show=>{
    visible=show;
    route.classList.toggle('running',visible && !paused);
    if(visible) load();
    schedule();
  });
  canvas.addEventListener('webglcontextlost',fallback);
  reduced.addEventListener('change',()=>{
    if(!active) return;
    resize();
    showPose(true);
    schedule();
    load();
  });
  role.addEventListener('change',()=>{
    changePose();
    if(!active || profile===general) return;
    if(!reduced.matches && tag.animate) {
      tag.animate([{opacity:.15,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:420,easing:'ease-out'});
      pin.querySelector('.trawl-crew').animate([{scale:'1.55',opacity:0},{scale:'1',opacity:1}],{duration:560,easing:'ease-out'});
    }
    // A user returning via #request on a phone may have the vessel just
    // above the viewport. Keep it together with the two selectors if possible.
    if(document.activeElement.id==='rating-trigger' && innerWidth<=768) {
      const top=view.getBoundingClientRect().top;
      const bottom=document.activeElement.getBoundingClientRect().bottom;
      if(top<66 && bottom-top<innerHeight-90) {
        window.scrollBy({top:top-78,behavior:reduced.matches?'instant':'smooth'});
      }
    }
  });
  fleet.addEventListener('change',changeFleet);
  count.addEventListener('input',quantity);
  document.getElementById('request').addEventListener('click',event=>{
    if(event.target.closest('[data-step]')) quantity();
  });
  window.addEventListener('pageshow',changeFleet);
  if(Object.hasOwn(shipPlayback.names,shipPlayback.requested)) {
    fleet.value=shipPlayback.requested;
    fleet.dispatchEvent(new Event('change',{bubbles:true}));
  } else changeFleet();
})();
