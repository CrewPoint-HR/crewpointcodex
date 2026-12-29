import { buildModel } from './ship-fleet.js?v=gear1';

self.onmessage=({data:{kind,tour}})=>{
  const model=buildModel(kind,tour);
  const buffers=model.parts.flatMap(({p,n,c,i})=>[p.buffer,n.buffer,c.buffer,i.buffer]);
  if(model.atlas) buffers.push(model.atlas.buffer);
  self.postMessage({kind,model},buffers);
};
