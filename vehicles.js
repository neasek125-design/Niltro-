// רכבים: מודל פרוצדורלי, תנועה אוטומטית ברחובות ונהיגה של השחקן
import * as THREE from 'three';

const PAINTS = [0xf2f2f0, 0x111214, 0xa7abb0, 0x1d3557, 0x8d1a1a, 0x4a4f55, 0x24452e, 0xc9b38a, 0x2f6fb0, 0xd0d4d8];

let shared = null;
function sharedParts() {
  if (shared) return shared;
  // side profile of the lower body (x = length, y = height), with wheel arches
  const body = new THREE.Shape();
  body.moveTo(2.2, 0.32);
  body.lineTo(1.82, 0.32); body.absarc(1.35, 0.32, 0.47, 0, Math.PI, false);
  body.lineTo(-0.88, 0.32); body.absarc(-1.35, 0.32, 0.47, 0, Math.PI, false);
  body.lineTo(-2.2, 0.32); body.lineTo(-2.3, 0.52); body.lineTo(-2.26, 0.9);
  body.lineTo(-1.75, 0.99); body.lineTo(0.95, 0.99); body.lineTo(1.95, 0.88);
  body.quadraticCurveTo(2.32, 0.82, 2.3, 0.56); body.lineTo(2.2, 0.32);
  const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, curveSegments: 14 });
  bodyGeo.translate(0, 0, -0.85);
  // glasshouse
  const cab = new THREE.Shape();
  cab.moveTo(0.98, 0.97); cab.lineTo(0.22, 1.43); cab.quadraticCurveTo(-0.4, 1.49, -1.05, 1.44); cab.lineTo(-1.8, 0.97); cab.lineTo(0.98, 0.97);
  const cabGeo = new THREE.ExtrudeGeometry(cab, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  cabGeo.translate(0, 0, -0.75);
  // roof panel painted like the body
  const roof = new THREE.Shape();
  roof.moveTo(0.12, 1.45); roof.quadraticCurveTo(-0.4, 1.52, -0.98, 1.465); roof.lineTo(-0.98, 1.43); roof.lineTo(0.12, 1.43);
  const roofGeo = new THREE.ExtrudeGeometry(roof, { depth: 1.46, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  roofGeo.translate(0, 0.02, -0.73);
  const tire = new THREE.CylinderGeometry(0.37, 0.37, 0.27, 24, 1); tire.rotateX(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.24, 0.24, 0.285, 10, 1); rim.rotateX(Math.PI / 2);
  const head = new THREE.BoxGeometry(0.08, 0.13, 0.42);
  const tail = new THREE.BoxGeometry(0.06, 0.12, 0.38);
  const grille = new THREE.BoxGeometry(0.05, 0.16, 0.8);
  const plate = new THREE.BoxGeometry(0.03, 0.12, 0.42);
  shared = {
    bodyGeo, cabGeo, roofGeo, tire, rim, head, tail, grille, plate,
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0f14, metalness: 0.3, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }),
    alloy: new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 1, roughness: 0.25 }),
    black: new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.5, metalness: 0.4 }),
    plateMat: new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.6 }),
    headMat: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0.4, roughness: 0.1 }),
    tailMat: new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a10, emissiveIntensity: 0.6, roughness: 0.2 }),
    paints: {},
  };
  return shared;
}
function paint(hex) {
  const s = sharedParts();
  if (!s.paints[hex]) s.paints[hex] = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 });
  return s.paints[hex];
}

export function makeCar(rand) {
  const s = sharedParts();
  const color = PAINTS[Math.floor(rand() * PAINTS.length)];
  const g = new THREE.Group();
  g.rotation.order = 'YZX';
  const bodyMat = paint(color);
  const bodyMesh = new THREE.Mesh(s.bodyGeo, bodyMat); bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  const cab = new THREE.Mesh(s.cabGeo, s.glass); cab.castShadow = true;
  const roof = new THREE.Mesh(s.roofGeo, bodyMat); roof.castShadow = true;
  g.add(bodyMesh, cab, roof);
  for (const z of [-0.55, 0.55]) {
    const h = new THREE.Mesh(s.head, s.headMat); h.position.set(2.3, 0.7, z); g.add(h);
    const t = new THREE.Mesh(s.tail, s.tailMat); t.position.set(-2.33, 0.76, z); g.add(t);
  }
  const gr = new THREE.Mesh(s.grille, s.black); gr.position.set(2.33, 0.52, 0); g.add(gr);
  const pf = new THREE.Mesh(s.plate, s.plateMat); pf.position.set(2.36, 0.36, 0); g.add(pf);
  const pr = new THREE.Mesh(s.plate, s.plateMat); pr.position.set(-2.36, 0.5, 0); g.add(pr);
  const wheels = [];
  for (const [x, z] of [[1.35, 0.82], [1.35, -0.82], [-1.35, 0.82], [-1.35, -0.82]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.37, z);
    const spin = new THREE.Group();
    const t = new THREE.Mesh(s.tire, s.rubber); t.castShadow = true;
    const r = new THREE.Mesh(s.rim, s.alloy);
    spin.add(t, r); pivot.add(spin); g.add(pivot);
    wheels.push({ pivot, spin, front: x > 0 });
  }
  g.userData = { wheels, speed: 0, heading: 0, ai: true, path: [], seg: null, y: 0 };
  return g;
}

// ---------------------------------------------------------------- traffic + driving
export class Vehicles {
  constructor({ scene, city, getGround, getHeight, water, rand, traffic, parked, isBlocked }) {
    Object.assign(this, { scene, city, getGround, getHeight, water, rand, isBlocked });
    this.cars = [];
    this.driven = null;
    this.spot = null;
    const n = city.n;
    // traffic on random road segments
    for (let k = 0; k < traffic; k++) {
      const car = makeCar(rand);
      const i = Math.floor(rand() * (n + 1)), j = Math.floor(rand() * (n + 1));
      const nb = this.neighbors([i, j]);
      const b = nb[Math.floor(rand() * nb.length)];
      this.startSegment(car, [i, j], b, rand());
      scene.add(car); this.cars.push(car);
    }
    // parked along the curbs
    const curb = city.road / 2 - 1.05;
    let tries = 0, placed = 0;
    while (placed < parked && tries < parked * 20) {
      tries++;
      const k = Math.floor(rand() * (n + 1)), t = (rand() - 0.5) * 2 * city.half;
      const m = ((t + city.half) % city.block + city.block) % city.block;
      if (m < city.road / 2 + 6 || m > city.block - city.road / 2 - 6) continue;
      const side = rand() < 0.5 ? -1 : 1, alongX = rand() < 0.5;
      const line = -city.half + k * city.block;
      const x = city.x + (alongX ? t : line + side * curb), z = city.z + (alongX ? line + side * curb : t);
      if (this.cars.some((c) => c.position.distanceTo(new THREE.Vector3(x, c.position.y, z)) < 6)) continue;
      const car = makeCar(rand);
      car.userData.ai = false; car.userData.parked = true;
      car.userData.heading = alongX ? (side > 0 ? 0 : Math.PI) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      car.position.set(x, getGround(x, z), z);
      car.rotation.y = -car.userData.heading;
      scene.add(car); this.cars.push(car); placed++;
    }
    // headlight for the player's car
    this.spot = new THREE.SpotLight(0xfff1dc, 0, 70, 0.55, 0.5, 1.2);
    this.spotTarget = new THREE.Object3D();
    scene.add(this.spot, this.spotTarget); this.spot.target = this.spotTarget;
  }
  node([i, j]) { const c = this.city; return new THREE.Vector2(c.x - c.half + i * c.block, c.z - c.half + j * c.block); }
  neighbors([i, j]) {
    const n = this.city.n, out = [];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a <= n && b <= n) out.push([a, b]); }
    return out;
  }
  lanePoints(a, b) {
    const A = this.node(a), B = this.node(b), d = B.clone().sub(A).normalize(), right = new THREE.Vector2(-d.y, d.x);
    const e = 7.5, lane = 3;
    return [A.clone().addScaledVector(d, e).addScaledVector(right, lane), B.clone().addScaledVector(d, -e).addScaledVector(right, lane)];
  }
  startSegment(car, a, b, t = 0) {
    const [p0, p1] = this.lanePoints(a, b);
    const p = p0.clone().lerp(p1, t);
    const u = car.userData;
    u.seg = [a, b]; u.path = [p1];
    u.heading = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    car.position.set(p.x, this.getGround(p.x, p.y), p.y);
    car.rotation.y = -u.heading;
  }
  nextSegment(car) {
    const u = car.userData, [a, b] = u.seg;
    let nb = this.neighbors(b).filter((x) => !(x[0] === a[0] && x[1] === a[1]));
    if (!nb.length) nb = [a];
    const nxt = nb[Math.floor(this.rand() * nb.length)];
    u.seg = [b, nxt];
    const [p0, p1] = this.lanePoints(b, nxt);
    u.path = [p0, p1];
  }
  nearest(pos, maxD = 4.5) {
    let best = null, bd = maxD;
    for (const c of this.cars) { const d = Math.hypot(c.position.x - pos.x, c.position.z - pos.z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  enter(car) { this.driven = car; car.userData.ai = false; car.userData.parked = false; }
  exit() {
    const c = this.driven; if (!c) return null;
    this.driven = null; c.userData.speed = 0; this.spot.intensity = 0;
    const h = c.userData.heading;
    // try the left side first, then the right
    for (const side of [1, -1]) {
      const x = c.position.x + Math.sin(h) * 2.4 * side, z = c.position.z - Math.cos(h) * 2.4 * side;
      if (!this.isBlocked(x, z, 0.4)) return new THREE.Vector3(x, this.getGround(x, z), z);
    }
    return new THREE.Vector3(c.position.x, c.position.y + 1.6, c.position.z);
  }

  update(dt, { night, playerPos, input }) {
    const s = sharedParts();
    s.headMat.emissiveIntensity = 0.4 + night * 7;
    s.tailMat.emissiveIntensity = 0.6 + night * 3;
    for (const car of this.cars) {
      const u = car.userData;
      if (u.fling) this.flingStep(car, dt);
      else if (car === this.driven) this.drive(car, dt, input, night);
      else if (u.ai) { if (this.frozen) u.speed = 0; else this.ai(car, dt, playerPos); }
      // wheels
      for (const w of u.wheels) w.spin.rotation.z -= (u.speed * dt) / 0.37;
    }
  }

  // thrown by a shockwave: fly, spin, land
  fling(center, radius, force) {
    let n = 0;
    for (const car of this.cars) {
      if (car === this.driven) continue;
      const dx = car.position.x - center.x, dz = car.position.z - center.z, d = Math.hypot(dx, dz);
      if (d > radius) continue;
      const k = (1 - d / radius) * force + force * 0.3;
      car.userData.fling = {
        v: new THREE.Vector3((dx / (d || 1)) * k, k * 0.7 + 6, (dz / (d || 1)) * k),
        spin: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8),
      };
      car.userData.speed = 0; n++;
    }
    return n;
  }
  flingStep(car, dt) {
    const f = car.userData.fling;
    f.v.y -= 22 * dt;
    let nx = car.position.x + f.v.x * dt, nz = car.position.z + f.v.z * dt;
    if (this.isBlocked(nx, nz, 1.2)) { f.v.x *= -0.4; f.v.z *= -0.4; nx = car.position.x; nz = car.position.z; }
    car.position.set(nx, car.position.y + f.v.y * dt, nz);
    car.rotation.x += f.spin.x * dt; car.rotation.y += f.spin.y * dt; car.rotation.z += f.spin.z * dt;
    const g = this.getGround(car.position.x, car.position.z);
    if (car.position.y <= g && f.v.y < 0) {
      car.position.y = g;
      if (f.v.y < -6) { f.v.y *= -0.3; f.v.x *= 0.5; f.v.z *= 0.5; f.spin.multiplyScalar(0.4); return; }
      car.userData.fling = null;
      car.userData.heading = -car.rotation.y;
      car.rotation.set(0, car.rotation.y, 0);
      car.userData.path = [];
      if (car.userData.ai) this.nextSegment(car);
    }
  }

  ai(car, dt, playerPos) {
    const u = car.userData;
    let target = u.path[0];
    if (!target) { this.nextSegment(car); target = u.path[0]; }
    const dx = target.x - car.position.x, dz = target.y - car.position.z;
    if (Math.hypot(dx, dz) < 2.2) { u.path.shift(); if (!u.path.length) this.nextSegment(car); return; }
    const desired = Math.atan2(dz, dx);
    let diff = desired - u.heading; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    u.heading += Math.max(-1.4 * dt, Math.min(1.4 * dt, diff)) * Math.min(1, u.speed / 3 + 0.3);
    let targetSpeed = 12.5 * (1 - Math.min(0.65, Math.abs(diff) * 1.2));
    const fx = Math.cos(u.heading), fz = Math.sin(u.heading);
    // keep distance to whatever is ahead
    const ahead = (px, pz, dist, lat) => {
      const vx = px - car.position.x, vz = pz - car.position.z;
      const along = vx * fx + vz * fz, side = Math.abs(-vx * fz + vz * fx);
      return along > 0 && along < dist && side < lat;
    };
    for (const o of this.cars) {
      if (o === car) continue;
      if (ahead(o.position.x, o.position.z, 10, 1.4)) { targetSpeed = 0; break; }
    }
    if (playerPos && ahead(playerPos.x, playerPos.z, 9, 1.6)) targetSpeed = 0;
    u.speed += Math.max(-14 * dt, Math.min(4 * dt, targetSpeed - u.speed));
    car.position.x += fx * u.speed * dt; car.position.z += fz * u.speed * dt;
    car.position.y = this.getGround(car.position.x, car.position.z);
    car.rotation.set(0, -u.heading, 0);
    for (const w of u.wheels) if (w.front) w.pivot.rotation.y = -diff * 0.8;
  }

  drive(car, dt, input, night) {
    const u = car.userData;
    const { throttle, steer, brake, boost } = input;
    const max = boost ? 52 : 36;
    if (brake) u.speed -= Math.sign(u.speed) * Math.min(Math.abs(u.speed), 30 * dt);
    if (throttle > 0) u.speed += (u.speed < 0 ? 22 : (boost ? 13 : 9) * (1 - u.speed / max)) * throttle * dt;
    else if (throttle < 0) u.speed += (u.speed > 0 ? 22 : 6) * throttle * dt;
    else u.speed -= Math.sign(u.speed) * Math.min(Math.abs(u.speed), 2.5 * dt);
    u.speed = Math.max(-9, Math.min(max, u.speed * (1 - 0.06 * dt)));
    const steerAng = steer * 0.6 / (1 + Math.abs(u.speed) * 0.05);
    u.heading += (u.speed / 2.7) * Math.tan(steerAng) * dt;
    const fx = Math.cos(u.heading), fz = Math.sin(u.heading);
    const nx = car.position.x + fx * u.speed * dt, nz = car.position.z + fz * u.speed * dt;
    const gh = this.getHeight(nx, nz);
    const climb = (this.getGround(nx, nz) - car.position.y) / Math.max(1e-4, Math.abs(u.speed * dt));
    const frontX = nx + fx * 1.9 * Math.sign(u.speed || 1), frontZ = nz + fz * 1.9 * Math.sign(u.speed || 1);
    let hitCar = false;
    for (const o of this.cars) {
      if (o === car) continue;
      if (Math.hypot(o.position.x - frontX, o.position.z - frontZ) < 2.1) { hitCar = true; o.userData.speed = 0; }
    }
    if (gh < this.water - 0.4 || climb > 1.1 || hitCar || this.isBlocked(frontX, frontZ, 0.8) || this.isBlocked(nx, nz, 1.0)) {
      u.speed *= -0.25;
      if (Math.abs(u.speed) > 3 && this.onCrash) this.onCrash(Math.abs(u.speed));
    } else {
      car.position.x = nx; car.position.z = nz;
    }
    // suspension: follow ground and tilt to slope
    const g = this.getGround(car.position.x, car.position.z);
    u.y = u.y ? u.y + (g - u.y) * Math.min(1, dt * 14) : g;
    car.position.y = u.y;
    const sx = -fz, sz = fx;
    const hf = this.getGround(car.position.x + fx * 1.4, car.position.z + fz * 1.4), hb = this.getGround(car.position.x - fx * 1.4, car.position.z - fz * 1.4);
    const hl = this.getGround(car.position.x - sx * 0.8, car.position.z - sz * 0.8), hr = this.getGround(car.position.x + sx * 0.8, car.position.z + sz * 0.8);
    const pitch = Math.atan2(hf - hb, 2.8), roll = Math.atan2(hl - hr, 1.6) - steerAng * Math.min(1, Math.abs(u.speed) / 25) * 0.08;
    car.rotation.set(roll, -u.heading, pitch);
    for (const w of u.wheels) if (w.front) w.pivot.rotation.y = -steerAng;
    // headlights
    this.spot.intensity = night * 120;
    this.spot.position.set(car.position.x + fx * 2.2, car.position.y + 0.8, car.position.z + fz * 2.2);
    this.spotTarget.position.set(car.position.x + fx * 20, car.position.y - 1, car.position.z + fz * 20);
  }
}
