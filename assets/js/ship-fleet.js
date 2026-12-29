import { assemble } from './ship-builder.js?v=gear1';
import { buildTrawler } from './trawler-model.js?v=gear1';
import { buildTransport, buildTanker } from './tanker-model.js?v=gear1';
import { buildContainer, containers } from './container-model.js?v=gear1';

const builders={fish:buildTrawler,transport:buildTransport,crab:buildTrawler,tanker:buildTanker,world:buildContainer};
export const order=Object.keys(builders);

export function buildModel(kind,tour) {
  return builders[kind](tour,kind==='crab');
}

// One short-lived worker per viewer. Only one job in flight, so the latest
// selection can go ahead of the other speculative builds. No second GL context.
export function fleetCache(tour,warmCargo) {
  const models=new Map();
  let worker,priority,timer,disabled=false;
  function store(kind,data) {
    if(models.has(kind)) return;
    const model=assemble(data);
    if(kind==='world') {
      const cargo=containers(data.atlas);
      model.vessel.add(cargo);
      if(worker) warmCargo?.(cargo);
    }
    model.work=rigDeck(kind,model.elements);
    models.set(kind,model);
  }
  function stop() {
    clearTimeout(timer);
    worker?.terminate();
    worker=null;
  }
  function fallback() {
    stop();
    disabled=true;
    priority?.resolve();
    priority=null;
  }
  function next() {
    const kind=priority?.kind || order.find(key=>!models.has(key));
    if(!kind) return stop();
    worker.postMessage({kind,tour});
    timer=setTimeout(fallback,5000);
  }
  function prepare(kind) {
    if(disabled || models.has(kind)) return;
    if(priority?.kind===kind) return priority.promise;
    priority?.resolve();
    let resolve;
    const promise=new Promise(done=>{resolve=done;});
    priority={kind,promise,resolve};
    if(!worker) {
      try {
        worker=new Worker(new URL('./ship-worker.js?v=gear1',import.meta.url),{type:'module'});
        worker.onerror=worker.onmessageerror=fallback;
        worker.onmessage=({data})=>{
          clearTimeout(timer);
          try { store(data.kind,data.model); }
          catch { return fallback(); }
          if(priority?.kind===data.kind) {
            priority.resolve();
            priority=null;
          }
          next();
        };
        next();
      } catch { fallback(); }
    }
    return promise;
  }
  return {
    prepare,
    ready:kind=>disabled || models.has(kind),
    get(kind) {
      // Also supports WebGL in software mode, which builds only on drag.
      if(!models.has(kind)) store(kind,buildModel(kind,tour));
      return models.get(kind);
    }
  };
}

// The same clock as the waves. No extra animation loops or dynamic shadows.
// Move the load only after the crane has cleared the rail.
function rigDeck(kind,{crane,falls,load,drum,net,floats,footrope,radar,radarAft}) {
  if(radar) return t=>{
    radar.rotation.y=.43+2.18*t;
    radarAft.rotation.y=1.1+1.86*t;
  };
  if(drum) return t=>{
    const payout=stroke(t,.18,3.45);
    const length=.44+.56*payout;
    drum.rotation.z=-4.95*payout;
    floats.position.set(4.62+1.78*payout,1.98-.359*payout,0);
    net.scale.x=net.scale.y=length;
    footrope.position.set(6.84+.54*length,1.46-1.27*length,0);
  };
  // Give the cable and its rigid load a common rotating parent. Only the
  // cable stretches, so the hook, slings and cargo stay connected.
  crane.attach(falls);
  crane.attach(load);
  const height=load.position.y;
  const line=falls.position.y-height;
  function hoist(angle,dy) {
    crane.rotation.y=angle;
    falls.scale.y=1-dy/line;
    load.position.y=height+dy;
  }
  if(kind==='transport') {
    // Lift the pallet from alongside, clear the coaming, land on the hatch.
    return t=>hoist(-1.08*(1-stroke(t,1.72,3.54)),
      -.84+1.13*stroke(t,0,1.64)-.47*stroke(t,3.58,4.34));
  }
  const [angle,lift,drop]=kind==='crab'?[.98,.32,1.79]:[.87,.05,1.16];
  return t=>hoist(angle*stroke(t,.73,2.52),
    lift*stroke(t,0,.76)-(lift+drop)*stroke(t,2.56,4.24));
}

// A single smooth pass out and back, followed by a quiet interval.
function stroke(seconds,start,end) {
  const phase=seconds%16;
  const time=Math.min(phase,9.3-phase);
  const x=Math.min(1,Math.max(0,(time-start)/(end-start)));
  return x*x*(3-2*x);
}
