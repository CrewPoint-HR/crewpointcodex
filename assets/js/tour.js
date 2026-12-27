(() => {
  'use strict';
  const tour = document.querySelector('#tour');
  const get = selector => tour.querySelector(selector);
  const all = selector => [...tour.querySelectorAll(selector)];
  const figure = get('.tour-figure');
  const canvas = get('canvas');
  const image = get('.tour-render img');
  const pins = all('.tour-pin');
  const jobs = all('.tour-jobs button');
  const pause = get('.tour-stop');
  const tip = get('.tour-turn');
  const vesselField = document.getElementById('formVessel');
  const role = document.getElementById('formRole');
  const cabin = document.getElementById('cabinDialog');
  const berth = document.getElementById('formCabin');
  const openCabin = get('#openCabin');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lite = navigator.connection?.saveData || navigator.deviceMemory <= 2;
  const ns = 'http://www.w3.org/2000/svg';

  // 3D attachment points and separate, touch-sized positions for the numbered buttons.
  const fishingStations = [
    {key:'deck',    anchor:[3.28,1.51,.7],    pin:[.70,.09]},
    {key:'bridge',  anchor:[-2.53,3.3,1.42],  pin:[.205,.145]},
    {key:'engine',  anchor:[-.04,.57,1.56],   pin:[.49,.973]},
    {key:'factory', anchor:[2.98,.59,1.56],   pin:[.797,.931]},
    {key:'cabins',  anchor:[-2.88,2.11,1.27], pin:[.235,.957]},
    {key:'cadet',   anchor:[-5.65,1.78,.52],  pin:[.073,.448]}
  ];
  // Same anchors, projected into each pre-rendered view for non-WebGL displays.
  const stillPoints = {
    deck:[[0.693,0.575],[0.385,0.472],[0.53,0.771],[0.7,0.721],[0.361,0.618],[0.185,0.678]],
    bridge:[[0.747,0.586],[0.465,0.452],[0.604,0.782],[0.766,0.732],[0.44,0.614],[0.262,0.686]],
    engine:[[0.715,0.619],[0.356,0.405],[0.514,0.754],[0.704,0.747],[0.332,0.557],[0.151,0.595]],
    factory:[[0.692,0.613],[0.34,0.41],[0.497,0.756],[0.685,0.744],[0.316,0.562],[0.134,0.602]],
    cabins:[[0.744,0.616],[0.398,0.432],[0.555,0.777],[0.742,0.755],[0.373,0.587],[0.187,0.633]],
    cadet:[[0.745,0.526],[0.444,0.449],[0.588,0.744],[0.757,0.678],[0.419,0.6],[0.239,0.673]]
  };
  const fishing={stations:fishingStations,points:stillPoints};
  const route=get('.ship-route');
  let stations=fishingStations;
  const lines = stations.map(()=>{
    const group = document.createElementNS(ns,'g');
    const path = document.createElementNS(ns,'path');
    const dot = document.createElementNS(ns,'circle');
    group.append(path,dot);
    get('.tour-lines').append(group);
    return {group,path,dot};
  });

  const hour = new Date().getHours();
  const afterDark = hour < 6 || hour >= 20;
  let chosen = 'deck', fleet = 'fish', paused = false;
  let scene, visible = false, loading = false, failed = false;
  let yaw = 0, pitch = 0, pointer = null, drift = 0;
  let last = 0, raf = 0, samples = 0, duration = 0, powerSave = false;
  const live = () => scene && !failed && !reduced.matches;
  const isNight = () => live() ? scene.darkness >= .5 : afterDark && (failed || lite || reduced.matches);
  const constrained = () => paused || reduced.matches;

  // A tap on the vessel should work just like a numbered callout.
  // Leave the actual points pass-through so dragging across one still rotates the ship.
  let tap;
  figure.addEventListener('pointerdown',event=>{
    if(event.isPrimary && event.button===0 && !event.target.closest('button')) {
      tap={x:event.clientX,y:event.clientY};
    }
  });
  figure.addEventListener('pointercancel',()=>{tap=null;});
  // Wait for the native click before scrolling. On touch screens a scroll on
  // pointerup can otherwise redirect that click to a different role below.
  figure.addEventListener('click',event=>{
    if(!tap) return;
    const distance=Math.hypot(event.clientX-tap.x,event.clientY-tap.y);
    tap=null;
    if(distance>6 || event.target.closest('button')) return;
    let closest=-1, radius=22;
    lines.forEach(({dot},index)=>{
      const rect=dot.getBoundingClientRect();
      const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
      const delta=Math.hypot(x-event.clientX,y-event.clientY);
      if(delta<radius) { closest=index;radius=delta; }
    });
    if(closest!==-1) pins[closest].click();
  });

  // Move the pins to the new layout at the same instant as the hull swap.
  let pinLayout;
  function connect(useModel) {
    const {stations:layout,points}=shipPlayback.layouts[useModel?scene.fleet:fleet] || fishing;
    if(layout!==pinLayout) {
      layout.forEach(({pin},i)=>{
        pins[i].style.left=pin[0]*100+'%';
        pins[i].style.top=pin[1]*100+'%';
      });
      pinLayout=layout;
    }
    for (let i=0;i<layout.length;i++) {
      const {anchor,pin} = layout[i];
      const coords = useModel ? scene.project(anchor) : points[chosen][i];
      const x = Math.round(coords[0]*1000), y = Math.round(coords[1]*500);
      const tx = pin[0]*1000, ty = pin[1]*500;
      const bend = Math.sign(y-ty)*Math.min(Math.abs(y-ty)*.6,Math.abs(x-tx));
      const {path,dot} = lines[i];
      const d = 'M'+tx+' '+ty+' L'+tx+' '+(y-bend)+' L'+x+' '+y;
      if (path.getAttribute('d')===d) continue;
      path.setAttribute('d',d);
      dot.setAttribute('cx',x);
      dot.setAttribute('cy',y);
    }
  }

  function render(dt) {
    if(powerSave && !yaw) return;
    scene.frame(dt,yaw+drift,pitch,!constrained(),powerSave);
    connect(true);
  }
  function frame(now) {
    raf=0;
    if(!live() || !visible || document.hidden || paused || cabin.open) return;
    const period=last ? now-last : 34;
    if(period>=31) {
      // Preserve direct manipulation on slow GPUs, drop background movement.
      if(samples<14) {
        samples++;
        duration+=Math.min(period,300);
        if((samples===6 && duration>1050) || (samples===14 && duration>1540)) {
          samples=14;
          powerSave=true;
          pause.hidden=true;
          scene.size(figure.clientWidth,true);
          present(true);
          return;
        }
      }
      render(Math.min(.45,period/1000));
      last=now;
    }
    if(!powerSave) raf=requestAnimationFrame(frame);
  }
  function play() {
    if (powerSave || !live() || paused || !visible || document.hidden || raf || cabin.open) return;
    last=0;
    raf=requestAnimationFrame(frame);
  }

  function present(instant=false) {
    const ready=!!live();
    tour.classList.toggle('tour-3d',ready);
    pause.hidden=!ready || powerSave;
    tip.hidden=!ready;
    canvas.tabIndex=ready?0:-1;
    const photo=!ready || (powerSave && !yaw);
    tour.classList.toggle('tour-photo',photo);
    if(ready) {
      scene.setFleet(fleet,instant || paused || powerSave);
      scene.pose(chosen,instant || paused || powerSave);
    }
    if(photo) {
      figure.style.removeProperty('opacity');
      tour.style.setProperty('--dusk',isNight()?'1':'0');
      shipPlayback.picture(image,fleet,chosen,isNight(),!instant && !constrained());
      connect(false);
      return;
    }
    render(0);
    play();
  }
  async function load() {
    if(scene || failed || loading || lite || reduced.matches || !visible) return;
    loading=true;
    try {
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
      if(!gl) { failed=true; present(); return; }
      const {makeScene}=await import('./trawler-scene.js?v=bridge2');
      if(!visible || reduced.matches || document.hidden || failed) return;
      powerSave=shipPlayback.software(gl);
      scene=makeScene(canvas,gl,{tour:true,fleet,viewport:figure,background:tour,lowPower:powerSave});
      scene.size(figure.clientWidth,powerSave);
      present(true);
      if(cabin.open) enterRoom();
    } catch {
      failed=true;
      present();
    } finally { loading=false; }
  }

  // Borrow the ship canvas for the visit. There is only one GL context, and
  // the cabin renders only while the camera or berth mechanism is moving.
  const canvasHome=canvas.parentElement;
  let shipLabel=canvas.getAttribute('aria-label');
  const controls=shipLabel.slice(shipLabel.indexOf('.'));
  const stage=cabin.querySelector('.cabin-stage');
  const still=stage.querySelector('img');
  const hint=cabin.querySelector('.cabin-hint');
  const view=cabin.querySelector('#cabinView');
  const layouts=cabin.querySelectorAll('.cabin-tabs button');
  let room,visit,roomRAF=0;
  let inside=false;
  const approachTime=1050;
  const quad=()=>Number(cabin.dataset.beds==='4');
  const smooth=t=>t*t*(3-2*t);
  function roomSize() {
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w || !h) return;
    const ratio=powerSave?Math.min(1,660/w):Math.min(2,Math.max(1.35,devicePixelRatio),1450/w);
    scene.renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
  }
  function drawRoom(now) {
    roomRAF=0;
    if(!visit || !cabin.open || document.hidden) return;
    const v=visit;
    const age=Math.max(0,now-v.start);
    const duration=constrained() || powerSave?0:approachTime;
    if(age<duration) {
      const t=age/duration;
      scene.approach(t);
      canvas.style.opacity=String(Math.min(1,(1-t)*10));
      roomRAF=requestAnimationFrame(drawRoom);
      return;
    }
    const arrival=constrained() || powerSave?1:Math.min(1,(age-duration)/460);
    canvas.style.opacity=String(Math.min(1,arrival*2.7));
    const step=(prop,target,ms)=>{
      const t=constrained() || powerSave?1:Math.min(1,Math.max(0,(now-v[prop+'Time'])/ms));
      v[prop]=v[prop+'From']+(target-v[prop+'From'])*smooth(t);
      return t<1;
    };
    const folding=step('beds',quad(),850);
    const moving=step('eye',Number(inside),660);
    room.draw(v.beds,v.eye,v.turn,isNight(),1-smooth(arrival));
    if(folding || moving || arrival<1) roomRAF=requestAnimationFrame(drawRoom);
  }
  function refreshRoom(prop) {
    if(!visit) {
      if(!cabin.open) return;
      still.src='assets/images/cabin-'+cabin.dataset.beds+(inside?'-inside':'')+(isNight()?'-night':'')+'.webp';
      still.hidden=false;
      return;
    }
    if(prop) {
      visit[prop+'From']=visit[prop];
      // A choice made during the fly-in should still visibly unfold.
      visit[prop+'Time']=Math.max(performance.now(),visit.start+(powerSave?0:approachTime));
    }
    if(!roomRAF) roomRAF=requestAnimationFrame(drawRoom);
  }
  function leaveRoom() {
    cancelAnimationFrame(roomRAF);
    roomRAF=0;
    visit=null;
    hint.hidden=still.hidden=true;
    canvas.style.removeProperty('opacity');
    canvas.setAttribute('aria-label',shipLabel);
    if(canvas.parentElement!==canvasHome) canvasHome.append(canvas);
    if(live()) {
      scene.size(figure.clientWidth,powerSave);
      render(0);
      play();
    }
  }
  async function enterRoom() {
    if(!live()) return refreshRoom();
    try {
      const {makeCabin}=await import('./trawler-cabin.js');
      if(!cabin.open || visit || !live()) return;
      room??=makeCabin(scene.renderer);
      visit={start:performance.now(),beds:quad(),bedsFrom:quad(),bedsTime:-1000,
        eye:Number(inside),eyeFrom:Number(inside),eyeTime:-1000,turn:0};
      const origin=canvas.getBoundingClientRect();
      stage.append(canvas);
      still.hidden=true;
      hint.hidden=false;
      canvas.setAttribute('aria-label','Каюта. Поверните взгляд стрелками влево и вправо. Home возвращает исходный ракурс.');
      roomSize();
      if(!constrained() && cabin.animate) {
        const end=stage.getBoundingClientRect();
        const box=cabin.getBoundingClientRect();
        cabin.style.transformOrigin=(end.x+end.width/2-box.x)+'px '+(end.y+end.height/2-box.y)+'px';
        const x=origin.x+origin.width/2-end.x-end.width/2;
        const y=origin.y+origin.height/2-end.y-end.height/2;
        cabin.animate([{transform:'translate('+x+'px,'+y+'px) scale('+origin.width/end.width+')',opacity:.63},
          {transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.17,.72,.24,1)'});
      }
      drawRoom(performance.now());
    } catch {
      leaveRoom();
      refreshRoom();
    }
  }
  new ResizeObserver(()=>{
    if(visit && cabin.open) {roomSize();refreshRoom();}
  }).observe(stage);
  function look(angle) {
    visit.turn=Math.max(-.62,Math.min(.88,angle));
    refreshRoom();
  }
  stage.addEventListener('pointerdown',e=>{
    if(!visit || !e.isPrimary || e.button!==0) return;
    visit.drag={x:e.clientX,turn:visit.turn};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!visit?.drag || !e.isPrimary) return;
    look(visit.drag.turn-2*(e.clientX-visit.drag.x)/stage.clientWidth);
  });
  stage.addEventListener('lostpointercapture',()=>{if(visit) visit.drag=null;});
  stage.addEventListener('keydown',e=>{
    if(!visit || !['ArrowLeft','ArrowRight','Home'].includes(e.key)) return;
    e.preventDefault();
    look(e.key==='Home'?0:visit.turn+(e.key==='ArrowRight' ? .14 : -.14));
  });
  function changeView(value) {
    inside=value;
    view.querySelector('span').textContent=inside?'Общий вид':'Вид изнутри';
    refreshRoom('eye');
  }
  view.addEventListener('click',()=>changeView(!inside));
  function previewCabin(value) {
    cabin.dataset.beds=value;
    for(const tab of layouts) tab.setAttribute('aria-pressed',String(tab.dataset.beds===value));
    refreshRoom('beds');
  }
  function syncCabin() {
    const saved=berth.value;
    berth.parentElement.hidden=!saved;
    openCabin.classList.toggle('has-choice',!!saved);
    openCabin.querySelector('span').textContent=saved ? saved+' места' : 'Каюты 3D';
    openCabin.setAttribute('aria-label',saved?'Каюта на '+saved+' места':'Каюты 3D');
  }
  function saveCabin(value) {
    berth.value=value;
    berth.dispatchEvent(new Event('change',{bubbles:true}));
    cabin.close();
  }
  for(const tab of layouts) tab.addEventListener('click',()=>previewCabin(tab.dataset.beds));
  openCabin.addEventListener('click',()=>{
    if(visit) leaveRoom();
    if(live() && !powerSave) {
      scene.setFleet(fleet,true);
      render(0);
    }
    changeView(false);
    previewCabin(berth.value || '2');
    cabin.querySelector('#clearCabin').hidden=!berth.value;
    cabin.querySelector('#saveCabin').textContent=berth.value?'Сохранить пожелание':'Добавить пожелание к заявке';
    cabin.showModal();
    cabin.scrollTop=0;
    enterRoom();
  });
  cabin.querySelector('[data-dismiss]').addEventListener('click',()=>cabin.close());
  cabin.querySelector('#saveCabin').addEventListener('click',()=>saveCabin(cabin.dataset.beds));
  cabin.querySelector('#clearCabin').addEventListener('click',()=>saveCabin(''));
  cabin.addEventListener('close',()=>{if(!cabin.open) leaveRoom();});
  berth.addEventListener('change',syncCabin);
  window.addEventListener('pageshow',syncCabin);
  syncCabin();

  function select(key,first=false) {
    chosen=key;
    yaw=drift=pitch=0;
    stations.forEach(({key:name},i)=>{
      const active=name===key;
      pins[i].setAttribute('aria-pressed',String(active));
      jobs[i].setAttribute('aria-pressed',String(active));
      lines[i].group.classList.toggle('chosen',active);
      lines[i].dot.setAttribute('r',active?8:5);
    });
    const panel=get('#job-'+key);
    for(const job of all('.tour-job')) job.hidden=job!==panel;
    if(!first && !constrained() && panel.animate) {
      panel.animate([{opacity:.42,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
        {duration:320,easing:'ease-out'});
    }
    present(first);
  }
  for(const button of all('[data-station]')) {
    button.addEventListener('click',()=>{
      select(button.dataset.station);
      if(innerWidth>920) return;
      const top=figure.getBoundingClientRect().top;
      const info=get('.tour-info').getBoundingClientRect();
      // Leave both the vessel and the role selector in view on a phone.
      if(info.top>innerHeight-190 && top>95) {
        window.scrollBy({top:top-92,behavior:constrained()?'instant':'smooth'});
      }
    });
  }
  // Keep the original text nodes, including the pay note on the bridge.
  const descriptions=all('[data-crab],[data-tanker],[data-world]').map(node=>({node,original:[...node.childNodes]}));
  const vessels=all('[data-vessel]');
  const cabinNames={fish:'на траулере',crab:'на краболове',tanker:'на танкере',world:'на контейнеровозе'};
  function chooseVessel(button,first=false,station=chosen) {
    fleet=button.dataset.vessel;
    for(const other of vessels) other.setAttribute('aria-pressed',String(other===button));
    for(const {node,original} of descriptions) {
      if(node.dataset[fleet]) node.textContent=node.dataset[fleet];
      else node.replaceChildren(...original);
    }
    route.hidden=fleet!=='world';
    tour.classList.toggle('international',!route.hidden);
    stations=(shipPlayback.layouts[fleet] || fishing).stations;
    stations.forEach(({key},i)=>{
      const job=get('#job-'+key);
      const title=job.querySelector('h3').textContent;
      const zone=job.querySelector('.tour-zone').textContent;
      for(const control of [jobs[i],pins[i]]) {
        control.dataset.station=key;
        control.setAttribute('aria-controls',job.id);
      }
      if(jobs[i].lastChild.textContent!==title) jobs[i].lastChild.textContent=title;
      pins[i].title=zone;
      pins[i].setAttribute('aria-label',title+' · '+zone);
    });
    shipLabel=button.textContent+controls;
    canvas.setAttribute('aria-label',shipLabel);
    image.alt=shipPlayback.names[fleet]+', вид сбоку';
    cabin.querySelector('#cabinTitle').textContent='Каюты '+cabinNames[fleet];
    // Keep the same position when available. Never equate fish processing
    // with a pumpman's training or carry the wrong role into an application.
    select(stations.some(s=>s.key===station)?station:'deck',first);
  }
  for(const button of vessels) {
    button.addEventListener('click',()=>{
      if(fleet!==button.dataset.vessel) chooseVessel(button);
    });
  }
  // Keep the draft and cabin choice intact when coming back from the career map.
  // Modified clicks still open the link in a new tab with the same station.
  for(const link of document.querySelectorAll('#career [data-show-ship]')) {
    link.addEventListener('click',event=>{
      if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const button=vessels.find(el=>el.dataset.vessel===link.dataset.showShip);
      if(!button) return;
      event.preventDefault();
      const params=new URL(link.href).searchParams;
      chooseVessel(button,true,params.get('station'));
      if(location.hash==='#tour') tour.scrollIntoView();
      else location.hash='tour';
      // Preserve campaign parameters and the selected role on reload.
      if(location.protocol!=='file:') {
        const url=new URL(location.href);
        for(const [key,value] of params) url.searchParams.set(key,value);
        history.replaceState(history.state,'',url);
      }
    });
  }
  const specialty={pump:'tanker',reefer:'world'};
  function filterRoles() {
    for(const option of role.options) {
      if(option.value==='factory') option.disabled=!!shipPlayback.layouts[vesselField.value];
      const required=specialty[option.value];
      if(required) option.disabled=!!vesselField.value && vesselField.value!==required;
    }
    if(role.selectedOptions[0]?.disabled) {
      role.value='';
      role.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  vesselField.addEventListener('change',filterRoles);
  role.addEventListener('change',()=>{
    if(specialty[role.value] && !vesselField.value) {
      vesselField.parentElement.hidden=false;
      vesselField.value=specialty[role.value];
      vesselField.dispatchEvent(new Event('change',{bubbles:true}));
    }
  });
  filterRoles();
  for(const link of all('[data-apply]')) {
    link.addEventListener('click',()=>{
      vesselField.parentElement.hidden=false;
      vesselField.value=fleet;
      vesselField.dispatchEvent(new Event('change',{bubbles:true}));
      role.value=link.dataset.apply;
      role.dispatchEvent(new Event('change',{bubbles:true}));
    });
  }
  pause.addEventListener('click',()=>{
    paused=!paused;
    route.classList.toggle('running',visible && !paused);
    const title=paused?'Возобновить движение судна':'Остановить движение судна';
    pause.title=title;
    pause.setAttribute('aria-label',title);
    pause.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    present(true);
  });

  function turn(value) {
    yaw=Math.max(-.74,Math.min(.62,value));
    if(powerSave) {
      if(!raf) raf=requestAnimationFrame(()=>{
        raf=0;
        if(!live() || visit) return;
        tour.classList.toggle('tour-photo',!yaw);
        if(yaw) render(0);
        else connect(false);
      });
    } else if(paused) render(0);
    else play();
  }
  canvasHome.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home'].includes(event.key)) return;
    event.preventDefault();
    turn(event.key==='Home'?0:yaw+(event.key==='ArrowRight' ? .12 : -.12));
  });
  canvasHome.addEventListener('pointerdown',event=>{
    if(!live() || !event.isPrimary || event.button!==0) return;
    pointer={x:event.clientX,yaw};
    canvas.setPointerCapture(event.pointerId);
  });
  canvasHome.addEventListener('lostpointercapture',()=>{pointer=null;});
  canvasHome.addEventListener('pointerleave',()=>{drift=pitch=0;});
  canvasHome.addEventListener('pointermove',event=>{
    if(!live() || (!pointer && (event.pointerType!=='mouse' || powerSave || paused))) return;
    const rect=canvas.getBoundingClientRect();
    if(pointer && event.isPrimary) turn(pointer.yaw+2*(event.clientX-pointer.x)/rect.width);
    else {
      drift=.15*((event.clientX-rect.left)/rect.width-.5);
      pitch=.075*(.5-(event.clientY-rect.top)/rect.height);
    }
  });
  function updateRendering() {
    if(visit) leaveRoom();
    present(true);
    if(cabin.open) enterRoom();
    load();
  }
  canvas.addEventListener('webglcontextlost',()=>{failed=true;updateRendering();});
  reduced.addEventListener('change',updateRendering);
  document.addEventListener('visibilitychange',()=>{if(visit) refreshRoom();else play();});
  new ResizeObserver(()=>{
    if(!live() || visit) return;
    scene.size(figure.clientWidth,powerSave);
    render(0);
  }).observe(figure);
  shipPlayback.observe(figure,active=>{
    visible=active;
    route.classList.toggle('running',visible && !paused);
    if(visible) {load();play();}
    else if(!powerSave) {
      cancelAnimationFrame(raf);
      raf=last=0;
    }
  });
  const requestedStation=new URLSearchParams(location.search).get('station');
  chooseVessel(vessels.find(button=>button.dataset.vessel===shipPlayback.requested) || vessels[0],true,requestedStation);
})();
