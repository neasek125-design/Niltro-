import * as THREE from 'three';
import { valueNoise } from './geo.js';

export const MOODS = {
  day: { sun: [-.62, .5, -.35], sunI: 4.4, sunC: '#fff1dd', zen: '#1d4f94', hor: '#b9d6ea', glow: '#ffffff', lit: '#ffffff', shade: '#8fa9c6', deep: '#3c6f9c', hemi: 1.2, sky: '#f5f1ea', gnd: '#6f655b', led: '#fff6e8', ledI: 1.5, exp: .86, stars: 0, env: .6, hull: 1 },
  sunset: { sun: [-.9, .2, -.42], sunI: 5.4, sunC: '#ff9d57', zen: '#1f3f7d', hor: '#f0946a', glow: '#ff6a2c', lit: '#ffb58c', shade: '#54507f', deep: '#2e2f58', hemi: 1.15, sky: '#e9e7ea', gnd: '#7f746d', led: '#ffdfc2', ledI: 1.5, exp: 1, stars: .1, env: .45, hull: .7 },
  night: { sun: [-.55, .55, -.5], sunI: .75, sunC: '#a9c4ff', zen: '#03060f', hor: '#16233f', glow: '#7f9cd8', lit: '#5b6f98', shade: '#0d1526', deep: '#04070f', hemi: .5, sky: '#7d95d6', gnd: '#2a2632', led: '#4f74e8', ledI: 1.35, exp: 1.12, stars: 1, env: .22, hull: .5 },
};

export function buildSky(steps) {
  const n = 256, tex = new Uint8Array(n * n * 4), oct = c => { const l = [valueNoise(n, c), valueNoise(n, c * 2), valueNoise(n, c * 4), valueNoise(n, c * 8)]; return (x, y) => (l[0](x, y) * .5 + l[1](x, y) * .26 + l[2](x, y) * .15 + l[3](x, y) * .09); };
  const a = oct(5), b = oct(11), c = oct(4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; tex[i] = a(x, y) * 255; tex[i + 1] = b(x, y) * 255; tex[i + 2] = c(x, y) * 255; tex[i + 3] = 255; }
  const t = new THREE.DataTexture(tex, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const C = () => ({ value: new THREE.Color() });
  const u = { tN: { value: t }, uT: { value: 0 }, uSun: { value: new THREE.Vector3() }, zen: C(), hor: C(), glow: C(), lit: C(), shade: C(), deep: C(), stars: { value: 0 }, uSteps: { value: steps } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `
varying vec3 d;uniform sampler2D tN;uniform float uT,stars,uSteps;uniform vec3 uSun,zen,hor,glow,lit,shade,deep;
float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
// Cloud deck between y=-1 and y=0 below the aircraft, in deck units.
float dens(vec3 p,bool fine){
  vec2 q=p.xz*.055+vec2(0.,-uT*.0032);
  float big=texture2D(tN,q*.37).b;
  float m=texture2D(tN,q).r;
  float top=smoothstep(.34,.72,m*.62+big*.42);
  float h=p.y+1.;
  float e=fine?texture2D(tN,q*3.1+p.y*.17).g*.55+texture2D(tN,q*8.3-p.y*.31).r*.28:.4;
  return clamp((top*1.25-h-(e-.38)*.75)*2.6,0.,1.);
}
void main(){
  vec3 r=normalize(d);float up=max(r.y,0.);
  float s=max(dot(r,uSun),0.);
  vec3 sky=mix(hor,zen,pow(smoothstep(-.02,.75,up),.55));
  sky+=glow*(pow(s,8.)*.28+pow(s,90.)*.5)+glow*smoothstep(.99955,.9998,s)*18.;
  float haze=exp(-abs(r.y)*9.);sky=mix(sky,hor+glow*pow(s,5.)*.35,haze*.55);
  // thin cirrus
  if(r.y>.03){vec2 c=r.xz/r.y;float k=texture2D(tN,c*vec2(.05,.013)+vec2(0.,-uT*.0002)).r*texture2D(tN,c*vec2(.16,.03)).g;sky=mix(sky,lit,smoothstep(.27,.5,k)*.32*smoothstep(.03,.3,r.y)*(1.-stars*.7));}
  if(stars>.01&&r.y>0.){vec3 g=r*170.,id=floor(g);float h=hash(id);vec3 f=fract(g)-.5;sky+=stars*smoothstep(.994,1.,h)*smoothstep(.32,0.,length(f))*vec3(.9,.95,1.15)*1.6*smoothstep(0.,.25,r.y);}
  vec3 col=sky;
  if(r.y<-.004){
    float t0=2.6/-r.y,t1=3.6/-r.y;t1=min(t1,t0+14.);
    float dt=(t1-t0)/uSteps,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
    vec3 sum=vec3(0.);float tr=1.;
    float far=1.-exp(-t0*.021);
    for(float i=0.;i<40.;i++){if(i>=uSteps||tr<.03)break;
      vec3 p=r*(t0+dt*(i+j));p.y+=2.6;
      float a=dens(p,true);if(a>.01){
        float sh=dens(p+uSun*.32,false);
        float l=clamp(1.-sh*.85+.15*(p.y+1.),0.,1.);l*=.55+.45*smoothstep(-1.,-.1,p.y);
        vec3 c=mix(shade,lit,l)+glow*pow(s,6.)*(1.-a)*.5;
        float al=1.-exp(-a*dt*7.);sum+=tr*al*c;tr*=1.-al;}
    }
    vec2 g=(r*(5.2/-r.y)).xz;vec3 low=deep*(.8+.4*texture2D(tN,g*.02+vec2(0.,-uT*.001)).b);
    if(stars>.5){float c=texture2D(tN,g*.6+vec2(0.,-uT*.035)).g*texture2D(tN,g*.035+vec2(0.,-uT*.002)).r;low+=vec3(1.,.62,.25)*smoothstep(.33,.5,c)*1.3;}
    col=sum+tr*low;
    vec3 hz=hor+glow*pow(s,5.)*.35;col=mix(col,hz,smoothstep(.0,1.,far));
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u };
}
