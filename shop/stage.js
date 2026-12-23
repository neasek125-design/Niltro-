// הבמה המצולמת: פנורמת 360° אמיתית מ-Lago d'Isola בשווייץ, תאורה שנמדדה ממנה, וסלע סרוק.
// המצלמה תמיד מביטה ל-z-. כשמסובבים את המבט, העולם (רקע, תאורה והשתקפויות) מסתובב סביבה.
import * as THREE from 'three';

const PANO = `
uniform sampler2D uPano; uniform mat3 uTurn; uniform float uTexW;
vec3 pano(vec3 d,float lod){ d=normalize(uTurn*d);
  return textureLod(uPano,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),lod).rgb; }`;

// משותף לרקע ולעדשות
export const shared = { uPano: { value: null }, uTurn: { value: new THREE.Matrix3() }, uTexW: { value: 2048 }, uSunDir: { value: new THREE.Vector3() }, uAdapt: { value: 0 } };

const SUN_U = .59973, SUN_V = .22241; // מקום השמש בצילום
const az = (SUN_U - .5) * Math.PI * 2, elev = (.5 - SUN_V) * Math.PI;
const sunPano = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const json = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.json(); };

export function createBackdrop() {
  const u = { ...shared, uTan: { value: new THREE.Vector2() }, uPitch: { value: 0 }, uBlur: { value: 0 }, uGlare: { value: 0 }, uTop: { value: .4 }, uShade: { value: 0 }, uFoot: { value: 0 }, uPix: { value: .001 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){vP=position.xy; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vP; ${PANO}
    uniform vec2 uTan; uniform float uPitch,uBlur,uGlare,uTop,uShade,uFoot,uPix;
    void main(){
      float s=sin(uPitch),c=cos(uPitch), k=uTexW*.15915494;
      vec3 col=vec3(0.);
      if(uBlur<.0004){ vec3 d=vec3(vP*uTan,-1.); d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z); col=pano(d,max(0.,log2(k*uPix)-.4)); }
      else { float w=0.;                       // בוקה: דיסק דגימות, אור חזק מקבל משקל גדול יותר
        for(int i=0;i<40;i++){ float f=float(i)+.5,r=sqrt(f/40.)*uBlur,a=f*2.39996;
          vec3 d=vec3(vP*uTan+r*vec2(cos(a),sin(a)),-1.); d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z);
          vec3 q=pano(d,max(0.,log2(k*uBlur*.3))); float m=1.+3.*pow(max(q.r,max(q.g,q.b)),4.); col+=q*m; w+=m; }
        col/=w; }
      col=mix(col,col*1.55+.06,uGlare);
      col*=1.-uTop*smoothstep(-.1,1.,vP.y);
      col*=(1.-uShade)*(1.-uFoot*smoothstep(-.45,-1.,vP.y));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }` }));
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  return { scene, camera: new THREE.Camera(), u };
}

// yaw במעלות, כמו בצילום: 0 הוא מרכז התמונה
export function turnWorld(yaw, scene, lights) {
  const t = yaw * Math.PI / 180, a = Math.atan2(-Math.cos(t), -Math.sin(t));
  shared.uTurn.value.setFromMatrix4(new THREE.Matrix4().makeRotationY(a));
  scene.environmentRotation.y = -a;
  shared.uSunDir.value.copy(sunPano).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -a);
  lights.sun.position.copy(lights.sun.target.position).addScaledVector(shared.uSunDir.value, 14);
}

export function createLights(scene) {
  // העוצמה והגוון נמדדו מקובץ ה-HDR של אותו צילום
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .82, .68), 6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 30 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 1.6;
  // אור השמיים מלמעלה: נותן צל מגע רך מתחת למשקפיים
  const sky = new THREE.DirectionalLight('#b9cfe8', 1.5);
  sky.castShadow = true; sky.shadow.mapSize.set(256, 256); sky.shadow.radius = 3;
  Object.assign(sky.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
  sky.shadow.bias = -.003; sky.shadow.normalBias = .03;
  sky.position.set(0, 14, 1);
  scene.add(sun, sun.target, sky, sky.target);
  return { sun, sky };
}

export async function loadPanorama(file, renderer) {
  const t = await new THREE.TextureLoader().loadAsync(file);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  renderer.initTexture(t);
  const old = shared.uPano.value; shared.uPano.value = t; shared.uTexW.value = t.image.width; old?.dispose();
}

export async function loadLight(renderer) {
  const { w, h, rgbe } = await json('assets/lago-light.json'), b = bytes(rgbe), px = new Uint16Array(w * h * 4), one = THREE.DataUtils.toHalfFloat(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, s = 2 ** (b[i + 3] - 128) / 255;
    for (let c = 0; c < 3; c++) px[o + c] = THREE.DataUtils.toHalfFloat(b[i + c] * s);
    px[o + 3] = one;
  }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(t).texture;
  t.dispose(); return env;
}

export async function loadRock(renderer) {
  const L = new THREE.TextureLoader();
  const [d, diff, nor, arm] = await Promise.all([json('assets/rock.json'), ...['diff', 'nor', 'arm'].map(k => L.loadAsync(`assets/rock-${k}.jpg`))]);
  for (const t of [diff, nor, arm]) { t.flipY = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
  diff.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.BufferGeometry(), i16 = s => new Int16Array(bytes(s).buffer), u16 = s => new Uint16Array(bytes(s).buffer);
  g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(i16(d.position), v => v / 32767), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(i16(d.normal), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(u16(d.uv), 2, true));
  g.setIndex(new THREE.BufferAttribute(u16(d.index), 1));
  g.rotateY(Math.PI / 2); g.scale(4.6, 4.6, 4.6);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: diff, normalMap: nor, roughnessMap: arm, aoMap: arm, metalness: 0, aoMapIntensity: .45, normalScale: new THREE.Vector2(1.2, 1.2) }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------- הנחת המשקפיים על הסלע ----------
const X0 = -4.6, Z0 = -2.6, STEP = .05, NX = 185, NZ = 105;
export function heightField(rock) {
  const f = new Float32Array(NX * NZ).fill(-9), p = rock.geometry.attributes.position, ix = rock.geometry.index;
  for (let t = 0; t < ix.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => ix.getX(t + k)), ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c);
    const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-9) continue;
    for (let i = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - X0) / STEP)); i <= Math.min(NX - 1, (Math.max(ax, bx, cx) - X0) / STEP); i++)
      for (let j = Math.max(0, Math.ceil((Math.min(az, bz, cz) - Z0) / STEP)); j <= Math.min(NZ - 1, (Math.max(az, bz, cz) - Z0) / STEP); j++) {
        const x = X0 + i * STEP, z = Z0 + j * STEP;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D, w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const y = u * p.getY(a) + v * p.getY(b) + w * p.getY(c); if (y > f[j * NX + i]) f[j * NX + i] = y;
      }
  }
  return (x, z) => { const i = Math.round((x - X0) / STEP), j = Math.round((z - Z0) / STEP); return i < 0 || j < 0 || i >= NX || j >= NZ ? -9 : f[j * NX + i]; };
}

// מוצא זווית וגובה שבהם שתי העדשות וקצות הזרועות נוגעים באבן
export function restPose(glasses, height, x, z, yaw) {
  glasses.position.set(0, 0, 0); glasses.rotation.set(0, 0, 0); glasses.scale.setScalar(1); glasses.userData.explode(0);
  const parent = glasses.parent; parent?.remove(glasses); glasses.updateMatrixWorld(true);
  const pts = [], v = new THREE.Vector3();
  glasses.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 23) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).clone()); });
  parent?.add(glasses);
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  const settle = (x, z) => { let pitch = 0, roll = 0, low = 0;
  for (let n = 0; n < 16; n++) {
    q.setFromEuler(e.set(pitch, yaw, roll, 'YZX'));
    let l = 9, r = 9, b = 9;
    for (const p of pts) {
      v.copy(p).applyQuaternion(q); const c = v.y - height(v.x + x, v.z + z);
      if (p.z < -1.5) b = Math.min(b, c); else if (p.z > -.6) { if (p.x < 0) l = Math.min(l, c); else r = Math.min(r, c); }
    }
    low = Math.min(l, r, b); if (n === 15) break;
    pitch -= (b - Math.min(l, r)) / 2.3 * .6; roll -= (r - l) / 1.3 * .5;
  }
  return { cost: Math.abs(roll) + Math.abs(pitch - .08) * .5, p: new THREE.Vector3(x, -low - .008, z), q: q.clone(), s: 1 }; };
  // מחפשים סביב הנקודה את המקום הכי ישר
  let best = null;
  for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const r = settle(x + i * .2, z + j * .15); r.cost += Math.abs(i) * .008; if (!best || r.cost < best.cost) best = r; }
  return best;
}

// ---------- עדשה: מעבר אחד צובע את מה שמאחוריה, מעבר שני מוסיף את ההשתקפות ----------
export function lensMaterials() {
  const tint = new THREE.ShaderMaterial({
    uniforms: { ...shared, uTint: { value: new THREE.Vector3() } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec3 color; varying float vG; varying vec3 vN,vV; void main(){vG=color.r; vec4 p=modelViewMatrix*vec4(position,1.); vV=-p.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying float vG; varying vec3 vN,vV; uniform vec3 uTint; uniform float uAdapt;
    void main(){ float nv=max(.25,abs(dot(normalize(vN),normalize(vV))));
      vec3 t=pow(uTint,vec3(mix(.72,1.22,clamp((1.2-vG)*2.,0.,1.))/mix(nv,1.,.55)));
      vec3 seen=uTint/max(uTint.r,max(uTint.g,uTint.b)); seen=pow(seen,vec3(.3))*.76;
      gl_FragColor=vec4(mix(t,seen,uAdapt),1.); }`,
  });
  const coat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uMirror: { value: new THREE.Color() }, uR0: { value: .1 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec3 color; varying float vG; varying vec3 vN,vV; void main(){vG=color.r; vec4 p=modelViewMatrix*vec4(position,1.); vV=-p.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying float vG; varying vec3 vN,vV; ${PANO} uniform vec3 uMirror,uSunDir; uniform float uR0,uAdapt;
    void main(){ vec3 V=normalize(vV),N=normalize(vN); if(!gl_FrontFacing) N=-N;
      bool inner=dot(N,V)<0.; if(inner) N=-N;
      float nv=clamp(dot(N,V),0.,1.); vec3 R=reflect(-V,N);
      float lod=clamp(log2(uTexW*.15915494*length(fwidth(R))*.6+1e-4),0.,9.);
      float f=pow(1.-nv,5.), r0=gl_FrontFacing?uR0*mix(1.25,.7,clamp((1.2-vG)*2.,0.,1.)):.045;
      vec3 film=mix(uMirror,uMirror.gbr,f*.0+pow(1.-nv,2.)*.22);
      vec3 c=pano(R,lod)*mix(film*r0,vec3(1.),f)*1.15;
      float s=max(dot(R,normalize(uSunDir)),0.); c+=vec3(1.,.93,.82)*(smoothstep(.99985,.99997,s)*6.+pow(s,900.)*.35)*(gl_FrontFacing?1.:.25);
      gl_FragColor=vec4(c*(1.-uAdapt*.8),1.);
      #include <colorspace_fragment>
    }`,
  });
  // הזכוכית מטילה צל חלקי: מסננת דגימות בתוך מפת הצל
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)<1.5) discard;'); };
  return { tint, coat, depth };
}
