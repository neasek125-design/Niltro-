// דמות השחקן: גוף תלת-ממדי עם תמונת פנים אמיתית על הראש, ואנימציית הליכה
import * as THREE from 'three';

const capsule = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 6, seg);

// optional photo of the face (kept private, not in the repository)
export function loadFace() {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load('assets/private/face.png', (t) => { t.colorSpace = THREE.SRGBColorSpace; resolve(t); }, undefined, () => resolve(null));
  });
}

export function makeCharacter(faceTex, rand = Math.random) {
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a27f, roughness: 0.6 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.95 });
  const jeans = new THREE.MeshStandardMaterial({ color: 0x3a4a63, roughness: 0.9 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.7 });
  const sole = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.85 });

  const root = new THREE.Group();     // feet at y = 0, faces -z (same as the camera)
  const body = new THREE.Group(); root.add(body);
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  // legs (pivot at hip)
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.1 * s, 0.92, 0); body.add(hip);
    add(hip, capsule(0.075, 0.36), jeans, 0, -0.22, 0);
    const knee = new THREE.Group(); knee.position.set(0, -0.45, 0); hip.add(knee);
    add(knee, capsule(0.062, 0.34), jeans, 0, -0.2, 0);
    const foot = add(knee, new THREE.BoxGeometry(0.11, 0.08, 0.27), shoe, 0, -0.41, -0.05);
    add(foot, new THREE.BoxGeometry(0.115, 0.025, 0.28), sole, 0, -0.045, 0);
    legs.push({ hip, knee });
  }
  // torso (black t-shirt) + hips
  add(body, new THREE.CylinderGeometry(0.17, 0.15, 0.2, 14), jeans, 0, 0.98, 0);
  const torso = add(body, capsule(0.18, 0.32, 14), shirt, 0, 1.25, 0);
  torso.scale.set(1.02, 1, 0.6);
  // arms (pivot at shoulder): sleeve, forearm, hand
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.235 * s, 1.43, 0); body.add(sh);
    add(sh, capsule(0.056, 0.13), shirt, 0, -0.1, 0);
    add(sh, capsule(0.048, 0.24), skin, 0, -0.3, 0);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.3, 0); sh.add(elbow);
    add(elbow, capsule(0.042, 0.22), skin, 0, -0.16, 0);
    add(elbow, new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -0.32, 0).scale.set(0.8, 1.2, 0.6);
    arms.push({ sh, elbow, s });
  }
  // neck + head
  add(body, new THREE.CylinderGeometry(0.055, 0.065, 0.12, 12), skin, 0, 1.55, 0);
  const head = new THREE.Group(); head.position.set(0, 1.69, 0); head.scale.setScalar(1.06); body.add(head);
  const skull = add(head, new THREE.SphereGeometry(0.105, 32, 24), skin, 0, 0, 0);
  skull.scale.set(1, 1.24, 1.02);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.028, 10, 8), skin, 0.104 * s, -0.005, 0.005).scale.set(0.5, 1.1, 0.8);
  // face: a curved patch of the head that carries the photo
  if (faceTex) {
    const fg = new THREE.CylinderGeometry(0.126, 0.126, 0.262, 32, 1, true, Math.PI - 0.84, 1.68);
    fg.translate(0, -0.012, 0.012);
    const face = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: faceTex, color: 0xeadbd0, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    face.renderOrder = 2;
    head.add(face);
  } else {
    for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshStandardMaterial({ color: 0x7fa6c4 }), 0.035 * s, 0.02, -0.105);
  }
  // curly hair: a cap made of many small bumps, cropped short at the sides
  const hairGeos = [];
  for (let i = 0; i < 260; i++) {
    const th = Math.acos(1 - rand() * 0.95), ph = rand() * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    const front = -dir.z;                          // fringe stops above the forehead
    if (front > 0.4 && dir.y < 0.72) continue;
    if (Math.abs(dir.x) > 0.8 && dir.y < 0.35) continue;  // short sides (fade)
    const g = new THREE.IcosahedronGeometry(0.017 + rand() * 0.011, 1);
    g.translate(dir.x * 0.106, dir.y * 0.127 + 0.01, dir.z * 0.115);
    hairGeos.push(g);
  }
  // thin cap on top, deeper at the back and sides so the forehead stays visible
  const top = new THREE.SphereGeometry(0.109, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.24);
  const back = new THREE.SphereGeometry(0.11, 24, 12, Math.PI * 0.5 - 1.75, 3.5, 0, Math.PI * 0.5);
  for (const cap of [top, back]) {
    cap.scale(1.02, 1.2, 1.1); cap.translate(0, 0.006, 0.004);
    head.add(Object.assign(new THREE.Mesh(cap, hairMat), { castShadow: true }));
  }
  for (const g of hairGeos) add(head, g, hairMat, 0, 0, 0);
  // short beard shadow along the jaw
  const beard = new THREE.SphereGeometry(0.108, 24, 12, Math.PI * 1.5 - 0.9, 1.8, Math.PI * 0.62, Math.PI * 0.2);
  const beardMesh = new THREE.Mesh(beard, new THREE.MeshStandardMaterial({ color: 0x3a2a1e, transparent: true, opacity: faceTex ? 0.0 : 0.6, roughness: 1 }));
  beardMesh.scale.copy(skull.scale); head.add(beardMesh);

  let phase = 0;
  return {
    root,
    update(dt, speed, onGround, swim) {
      const k = Math.min(1, speed / 5);
      phase += dt * (2.2 + speed * 1.25);
      const sw = Math.sin(phase) * 0.75 * k;
      legs.forEach((l, i) => {
        const s = i ? -1 : 1;
        l.hip.rotation.x = onGround ? sw * s : -0.5;
        l.knee.rotation.x = onGround ? Math.max(0, -Math.sin(phase + (i ? Math.PI : 0)) * 0.9 * k) : 0.9;
      });
      arms.forEach((a, i) => {
        const s = i ? 1 : -1;
        a.sh.rotation.x = swim ? Math.sin(phase * 0.6 + i * Math.PI) * 1.4 : sw * s * 0.8;
        a.sh.rotation.z = a.s * (0.08 + (swim ? 0.6 : 0));
        a.elbow.rotation.x = -0.25 - k * 0.35;
      });
      body.position.y = onGround ? Math.abs(Math.cos(phase)) * 0.035 * k : 0;
      body.rotation.x = swim ? -1.2 : speed > 7 ? -0.12 : 0;
      head.rotation.x = swim ? 1.0 : 0;
    },
  };
}
