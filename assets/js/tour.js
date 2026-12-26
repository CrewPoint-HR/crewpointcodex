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
  const role = document.getElementById('formRole');
  const cabin = document.getElementById('cabinDialog');
  const berth = document.getElementById('formCabin');
  const openCabin = get('#openCabin');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lite = navigator.connection?.saveData || navigator.deviceMemory <= 2;
  const ns = 'http://www.w3.org/2000/svg';

  // 3D attachment points and separate, touch-sized positions for the numbered buttons.
  const stations = [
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
  const lines = stations.map(({pin},index)=>{
    const group = document.createElementNS(ns,'g');
    const path = document.createElementNS(ns,'path');
    const dot = document.createElementNS(ns,'circle');
    group.append(path,dot);
    get('.tour-lines').append(group);
    pins[index].style.left = pin[0]*100+'%';
    pins[index].style.top = pin[1]*100+'%';
    return {group,path,dot};
  });

  let chosen = 'deck', night = false, paused = false;
  let scene, visible = false, loading = false, failed = false;
  let yaw = 0, pitch = 0, pointer = null, drift = 0;
  let last = 0, raf = 0, settle = 0, samples = 0, duration = 0, powerSave = false;
  const live = () => scene && !failed && !reduced.matches;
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

  function connect(useModel) {
    for (let i=0;i<stations.length;i++) {
      const {anchor,pin} = stations[i];
      const coords = useModel ? scene.project(anchor) : stillPoints[chosen][i];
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
        }
      }
      render(Math.min(.45,period/1000));
      last=now;
    }
    if(!powerSave || now<settle) raf=requestAnimationFrame(frame);
  }
  function play() {
    settle=performance.now()+1550;
    if (!live() || paused || !visible || document.hidden || raf) return;
    last=0;
    raf=requestAnimationFrame(frame);
  }

  function present(instant=false) {
    const ready=!!live();
    tour.classList.toggle('tour-3d',ready);
    pause.hidden=!ready || powerSave;
    tip.hidden=!ready;
    canvas.tabIndex=ready?0:-1;
    if(!ready) {
      const file='assets/images/trawler-'+chosen+(night?'-night':'')+'.webp';
      if(image.getAttribute('src')!==file) image.src=file;
      connect(false);
      return;
    }
    scene.pose(chosen,instant || paused);
    scene.night(night,instant || paused);
    render(0);
    play();
  }
  async function load() {
    if(scene || failed || loading || lite || reduced.matches || !visible) return;
    loading=true;
    try {
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
      if(!gl) { failed=true; return; }
      const {makeScene}=await import('./trawler-scene.js');
      scene=makeScene(canvas,gl,{tour:true});
      scene.size(figure.clientWidth);
      present(true);
    } catch {
      failed=true;
      present();
    } finally { loading=false; }
  }

  // Previewing a layout never changes the application until it is saved.
  const layouts = cabin.querySelectorAll('.cabin-tabs button');
  function previewCabin(value) {
    cabin.dataset.beds=value;
    for(const tab of layouts) tab.setAttribute('aria-pressed',String(tab.dataset.beds===value));
  }
  function syncCabin() {
    const saved=berth.value;
    berth.parentElement.hidden=!saved;
    openCabin.classList.toggle('has-choice',!!saved);
    openCabin.querySelector('span').textContent=saved ? 'Каюта · '+saved+' места' : 'Каюты';
  }
  function saveCabin(value) {
    berth.value=value;
    berth.dispatchEvent(new Event('change',{bubbles:true}));
    cabin.close();
  }
  for(const tab of layouts) tab.addEventListener('click',()=>previewCabin(tab.dataset.beds));
  openCabin.addEventListener('click',()=>{
    previewCabin(berth.value || '2');
    cabin.querySelector('#clearCabin').hidden=!berth.value;
    cabin.querySelector('#saveCabin').textContent=berth.value?'Сохранить пожелание':'Добавить пожелание к заявке';
    cabin.showModal();
    if(!constrained() && cabin.animate) {
      const area=lines[4].dot.getBoundingClientRect();
      const rect=cabin.getBoundingClientRect();
      cabin.style.transformOrigin=(area.left-rect.left)+'px '+(area.top-rect.top)+'px';
      cabin.animate([{opacity:0,transform:'scale(.64)'},{opacity:1,transform:'scale(1)'}],
        {duration:330,easing:'cubic-bezier(.18,.79,.25,1)'});
    }
  });
  cabin.querySelector('[data-dismiss]').addEventListener('click',()=>cabin.close());
  cabin.querySelector('#saveCabin').addEventListener('click',()=>saveCabin(cabin.dataset.beds));
  cabin.querySelector('#clearCabin').addEventListener('click',()=>saveCabin(''));
  cabin.addEventListener('close',play);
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
      get('#job-'+name).hidden=!active;
      lines[i].group.classList.toggle('chosen',active);
      lines[i].dot.setAttribute('r',active?8:5);
    });
    const panel=get('#job-'+key);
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
  for(const button of all('[data-night]')) {
    button.addEventListener('click',()=>{
      night=button.dataset.night==='true';
      for(const other of all('[data-night]')) other.setAttribute('aria-pressed',String(other===button));
      tour.classList.toggle('night',night);
      if(!live()) return present();
      scene.night(night,paused);
      if(paused) render(0);
      else play();
    });
  }
  for(const link of all('[data-apply]')) {
    link.addEventListener('click',()=>{
      role.value=link.dataset.apply;
      role.dispatchEvent(new Event('change',{bubbles:true}));
    });
  }
  pause.addEventListener('click',()=>{
    paused=!paused;
    const title=paused?'Возобновить движение судна':'Остановить движение судна';
    pause.title=title;
    pause.setAttribute('aria-label',title);
    pause.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    present(true);
  });

  function turn(value) {
    yaw=Math.max(-.74,Math.min(.62,value));
    if(paused) render(0);
    else play();
  }
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home'].includes(event.key)) return;
    event.preventDefault();
    turn(event.key==='Home'?0:yaw+(event.key==='ArrowRight' ? .12 : -.12));
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return;
    pointer={x:event.clientX,yaw};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('lostpointercapture',()=>{pointer=null;});
  canvas.addEventListener('pointerleave',()=>{drift=pitch=0;});
  canvas.addEventListener('pointermove',event=>{
    const rect=canvas.getBoundingClientRect();
    if(pointer && event.isPrimary) turn(pointer.yaw+2*(event.clientX-pointer.x)/rect.width);
    else if(event.pointerType==='mouse' && !powerSave && !paused) {
      drift=.15*((event.clientX-rect.left)/rect.width-.5);
      pitch=.075*(.5-(event.clientY-rect.top)/rect.height);
    }
  });
  canvas.addEventListener('webglcontextlost',()=>{failed=true;present();});
  reduced.addEventListener('change',()=>{present(true);load();});
  document.addEventListener('visibilitychange',play);
  new ResizeObserver(()=>{
    if(!live()) return;
    scene.size(figure.clientWidth,powerSave);
    render(0);
  }).observe(figure);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) {load();play();}
  }).observe(figure);
  select('deck',true);
})();
