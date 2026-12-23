// העולם שמאחורי המשקפיים: שמיים, שמש, רכסים, כביש ואופנוע מנקודת מבט הרוכב.
import * as THREE from 'three';

const common = `
uniform vec3 uSun,uSky,uHaze,uTint,uSunDir; uniform float uWear,uDim,uSunR;
float hash(float n){return fract(sin(n)*43758.5453);}
float noise(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(i),hash(i+1.),f);}
vec3 grade(vec3 c){float l=dot(c,vec3(.3,.6,.1));vec3 g=mix(c,(c*.55+l*.6)*uTint*1.7,uWear*.85);return g*(1.-uDim);}
`;
const vert = `varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export function createUniforms() {
  const c = () => ({ value: new THREE.Color() });
  return {
    uSun: c(), uSky: c(), uHaze: c(), uTint: c(), uSunDir: { value: new THREE.Vector3(0, .2, -1) },
    uWear: { value: 0 }, uDim: { value: 0 }, uSunR: { value: .24 }, uDist: { value: 0 }, uCurve: { value: 0 }, uShift: { value: 0 },
  };
}

export function skyMesh(u) {
  return new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, vertexShader: vert,
    fragmentShader: `varying vec3 vP; uniform float uShift; ${common}
    float ridge(float a,float s,float o){return noise(a*s+o)*.6+noise(a*s*2.7+o)*.28+noise(a*s*7.+o)*.1;}
    void main(){
      vec3 d=normalize(vP); float ang=acos(clamp(dot(d,normalize(uSunDir)),-1.,1.));
      vec3 c=mix(uHaze,uSky,smoothstep(-.02,.42,d.y));
      c+=uSun*.55*exp(-max(ang-uSunR,0.)*4.5);
      float e=fwidth(ang)*1.2;
      vec3 disc=uSun*mix(.62,1.25,smoothstep(-uSunR,uSunR,d.y-normalize(uSunDir).y));
      c=mix(c,disc,1.-smoothstep(uSunR-e,uSunR+e,ang));
      float a=atan(d.x,-d.z)+uShift;
      float h1=.015+.085*ridge(a,3.,4.), h2=.004+.05*ridge(a*1.2+uShift*.6,5.,19.), w=fwidth(d.y);
      c=mix(c,mix(uHaze,uSky,.35)+uSun*.05,1.-smoothstep(h1-w,h1+w,d.y));
      c=mix(c,uSky*.55+uHaze*.08,1.-smoothstep(h2-w,h2+w,d.y));
      gl_FragColor=vec4(grade(c),1.);
      #include <colorspace_fragment>
    }` }));
}

function roadMesh(u) {
  const g = new THREE.PlaneGeometry(160, 260, 60, 130); g.rotateX(-Math.PI / 2); g.translate(0, 0, -128);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vP; uniform float uCurve; void main(){vP=position; vec3 p=position; p.x+=uCurve*p.z*p.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 vP; uniform float uDist; ${common}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      float a=hash(dot(i,vec2(1.,57.))),b=hash(dot(i+vec2(1,0),vec2(1.,57.))),c=hash(dot(i+vec2(0,1),vec2(1.,57.))),d=hash(dot(i+vec2(1,1),vec2(1.,57.)));
      return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
    float line(float x,float c,float w){float a=fwidth(x);return 1.-smoothstep(w-a,w+a,abs(x-c));}
    void main(){
      float z=mod(vP.z-uDist,720.), x=vP.x, far=clamp(-vP.z/190.,0.,1.);
      float road=1.-smoothstep(4.3,4.7,abs(x));
      vec3 sand=(uSky*.7+uHaze*.12)*(.55+.7*n2(vec2(x*.5,z*.25))*mix(1.,.5,far));
      vec3 tar=uSky*.35+vec3(.012)+.022*n2(vec2(x*9.,z*4.))*(1.-far);
      vec3 c=mix(sand,tar,road);
      float glow=exp(-pow((x-uSunDir.x*-vP.z)/(1.4-vP.z*.12),2.));
      c+=uSun*glow*(road*.42+.12)*(.35+.65*n2(vec2(x*2.5,z*.35)))*smoothstep(0.,.35,far+.12);
      float dash=step(fract(z/9.),.42);
      float m=(line(x,0.,.075)*dash+line(abs(x),3.9,.06))*(1.-far*.7);
      c=mix(c,uSun*.35+vec3(.62),m*.8);
      c=mix(c,uHaze*.8+uSun*.1,smoothstep(.35,1.,far));
      gl_FragColor=vec4(grade(c),1.);
      #include <colorspace_fragment>
    }` }));
}

function bike() {
  const g = new THREE.Group();
  const black = new THREE.MeshPhysicalMaterial({ color: '#0d0d10', roughness: .38, clearcoat: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#cfd2d8', metalness: 1, roughness: .16 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#101012', roughness: .8 });
  const paint = new THREE.MeshPhysicalMaterial({ metalness: .5, roughness: .25, clearcoat: 1 });
  const add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); g.add(m); return m;
  };
  const rod = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 14), mat);
  rod([[-.62, .0, .16], [-.36, .05, .03], [-.14, .0, 0], [.14, .0, 0], [.36, .05, .03], [.62, .0, .16]], .015, chrome);
  add(new THREE.SphereGeometry(.25, 48, 32), paint, [0, -.24, .27], [.1, 0, 0], [.85, .75, 1.3]);
  add(new THREE.CylinderGeometry(.045, .05, .018, 32), chrome, [0, -.045, .2], [.25, 0, 0]);
  for (const s of [-1, 1]) {
    const grip = add(new THREE.CylinderGeometry(.024, .024, .17, 24), rubber, [s * .55, .012, .122], [0, 0, Math.PI / 2]);
    grip.rotation.set(0, -s * .46, Math.PI / 2);
    rod([[s * .4, .04, .03], [s * .52, .0, .02], [s * .62, -.02, .1]], .006, chrome);
    add(new THREE.BoxGeometry(.05, .035, .04), black, [s * .41, .042, .05], [0, -s * .3, 0]);
    rod([[s * .4, .05, .04], [s * .44, .15, .0], [s * .5, .21, -.02]], .006, black);
    add(new THREE.SphereGeometry(.08, 32, 24), black, [s * .52, .235, -.03], [0, -s * .22, 0], [1.05, .68, .28]);
    add(new THREE.CircleGeometry(.074, 40), chrome, [s * .515, .235, -.004], [-.1, -s * .22, 0], [1.03, .66, 1]);
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.CylinderGeometry(.092, .08, .06, 48), black, [0, .075, -.03], [1.15, 0, 0]);
  add(new THREE.TorusGeometry(.09, .006, 12, 60), chrome, [0, .088, -.002], [-.42, 0, 0]);
  add(new THREE.CircleGeometry(.086, 48), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [0, .088, -.001], [-.42, 0, 0]);
  let last = '';
  g.userData.dial = (kmh, color) => {
    const k = Math.round(kmh); if (last === k + color) return; last = k + color;
    const c = cv.getContext('2d'), a0 = Math.PI * .75, sp = Math.PI * 1.5;
    c.fillStyle = '#08080a'; c.fillRect(0, 0, 256, 256); c.lineWidth = 12; c.lineCap = 'round';
    c.strokeStyle = '#2b2b31'; c.beginPath(); c.arc(128, 128, 102, a0, a0 + sp); c.stroke();
    c.strokeStyle = color; c.beginPath(); c.arc(128, 128, 102, a0, a0 + sp * Math.min(1, k / 220) + .01); c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '600 82px Heebo, sans-serif'; c.fillText(k, 128, 150);
    c.fillStyle = '#a5a5ad'; c.font = '400 27px Heebo, sans-serif'; c.fillText('km/h', 128, 194);
    tex.needsUpdate = true;
  };
  g.userData.paint = paint;
  return g;
}

export function createWorld(u) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .05, 600);
  camera.position.set(0, 1.35, 0); scene.add(camera);
  const sky = skyMesh(u); sky.position.y = 1.35; sky.renderOrder = -1;
  scene.add(sky, roadMesh(u));
  const N = 44, gap = 9;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .85, .06), new THREE.MeshBasicMaterial({ color: '#0a0a0c' }), N);
  const eyes = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .13, .07), new THREE.MeshBasicMaterial(), N);
  posts.frustumCulled = eyes.frustumCulled = false; scene.add(posts, eyes);
  const moto = bike(); camera.add(moto);
  const m = new THREE.Matrix4();
  return {
    scene, camera, moto, eyes,
    update() {
      const d = u.uDist.value, k = u.uCurve.value;
      for (let i = 0; i < N; i++) {
        const z = -(((i >> 1) * gap - d % gap) ), x = (i % 2 ? 1 : -1) * 5.1 + k * z * z;
        posts.setMatrixAt(i, m.makeTranslation(x, .42, z)); eyes.setMatrixAt(i, m.makeTranslation(x, .72, z));
      }
      posts.instanceMatrix.needsUpdate = eyes.instanceMatrix.needsUpdate = true;
    },
  };
}
