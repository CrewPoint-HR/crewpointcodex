import * as T from '../vendor/three/three.module.min.js';

// A small patch in the same coordinates as the hull. The distant sea remains
// the page background. No reflection pass or per-frame texture uploads.
export function makeWater() {
  let seed=23;
  const noise=new Uint8Array(128*128);
  for(let i=0;i<noise.length;i++) noise[i]=((seed=seed*16807%2147483647)>>>12)&255;
  const ripples=new T.DataTexture(noise,128,128,T.RedFormat);
  ripples.wrapS=ripples.wrapT=T.RepeatWrapping;
  ripples.magFilter=T.LinearFilter;
  ripples.minFilter=T.LinearMipMapLinearFilter;
  ripples.generateMipmaps=true;
  ripples.needsUpdate=true;
  const uniforms={time:{value:0},night:{value:0},grain:{value:ripples}};
  const geometry=new T.PlaneGeometry(22,14,132,80);
  geometry.rotateX(-Math.PI/2);
  const surface=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float time;
      varying vec2 p,edge;
      varying float swell;
      void main(){
        p=position.xz;
        vec3 crest=sin(vec3(2.4*p.y-.8*p.x, 3.8*p.y+1.5*p.x,6.*p.y-2.7*p.x)
                       +vec3(1.52,-1.26,1.43)*time);
        swell=dot(crest,vec3(.52,.3,.18));
        vec3 v=position;
        v.y=.035+.116*swell;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
        edge=gl_Position.xy/gl_Position.w;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float time,night;
      varying vec2 p,edge;
      varying float swell;
      void main(){
        float x=p.x, z=abs(p.y);
        float envelope=(1.-smoothstep(2.3,6.85,z))*(1.-smoothstep(6.7,10.9,abs(x)));
        float fade=envelope*(1.-smoothstep(.76,.998,max(abs(edge.x),abs(edge.y))));
        if(fade<.003) discard;

        // Two moving ripple scales break up the surface and reflected lights.
        vec2 flow=vec2(x-time*.72,p.y);
        float a=texture2D(grain,flow*vec2(.024,.068)).r;
        float b=texture2D(grain,p*vec2(.065,.18)+vec2(-.031,.02)*time+.012*a).r;
        float crest=.48*a+.34*b+.18*swell;
        float jitter=(a-.5)*.24+(b-.5)*.11+.06*swell;
        float beam=1.56*smoothstep(-6.62,-3.3,x)*(1.-.33*smoothstep(4.65,6.6,x));
        float distanceToHull=z-beam;
        float turbulence=texture2D(grain,flow*vec2(.17,.36)+jitter*.08).r;
        float chop=.36*b+.64*turbulence;
        float bow=exp(-.65*(x+5.68)*(x+5.68));
        float t=max(0.,x+6.32);
        float bowWave=z-min(t*.96,1.44+t*.19)-jitter;
        float wake=1.-smoothstep(.04,.31+.045*t,abs(bowWave));
        wake*=smoothstep(-6.46,-5.7,x)*(1.-smoothstep(-5.,3.8,x));
        float edgeFoam=1.-smoothstep(.04,.42+bow*.49,abs(distanceToHull-jitter));
        edgeFoam*=smoothstep(-6.5,-6.,x);
        float prop=smoothstep(5.5,6.65,x)*(1.-smoothstep(1.,2.15+.12*(x-6.),z+jitter));
        float wash=clamp(.65*wake+edgeFoam*(.68+bow*.52)+prop*(.38+.35*a),0.,1.35);
        float foam=smoothstep(.57,1.32,chop+.57*wash)*min(1.,wash*1.6);
        float shadow=1.-smoothstep(.1,2.1,distanceToHull);
        shadow*=1.-smoothstep(5.9,7.85,abs(x));
        vec3 deep=mix(vec3(.032,.15,.235),vec3(.015,.068,.142),night);
        vec3 sea=mix(deep,vec3(.21,.455,.58),clamp(crest*.88+.12*swell,0.,1.)*(1.-.61*night));
        sea*=1.-.63*shadow;
        sea+=vec3(.025,.16,.17)*wash;
        float glint=smoothstep(.61,.84,crest+.1*turbulence);
        // Long, broken bands under the deckhouse and stern floodlights.
        float sx=x+jitter*1.7+(b-.5)*.42;
        vec3 lamps=vec3(sx+3.1,sx-4.9,sx-2.05);
        float light=dot(exp(-lamps*lamps*vec3(.7,3.8,6.)),vec3(1.,.84,.56));
        float shimmer=light*smoothstep(1.35,1.9,z)*(1.-smoothstep(2.5,5.9,z));
        vec3 glints=mix(vec3(.76,.85,.96),vec3(.36,.58,.84),night);
        sea+=glints*.48*glint;
        sea+=vec3(1.,.61,.22)*shimmer*(.04+glint*.81+smoothstep(.42,.7,crest)*.47)*(.43+1.25*night);
        vec3 white=mix(vec3(.87,.97,1.),vec3(.59,.79,.92),night);
        sea=mix(sea,white,foam);
        float alpha=fade*min(1.,.68+.46*shadow+.48*foam+.4*glint);
        gl_FragColor=vec4(sea,alpha);
      }`
  }));
  surface.renderOrder=-5;
  return surface;
}
