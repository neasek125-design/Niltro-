"use client";
import { Environment, Lightformer, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { ShoeId } from "@/lib/products";
import { bySlug } from "@/lib/products";
import { live, pose, reduced, REST, useStage, type Pose } from "@/lib/stage";
import { world } from "@/lib/world";
import { ShoeModel } from "./ShoeModel";

THREE.DefaultLoadingManager.onProgress = (_u, n, all) => { const s = useStage.getState(); if (!s.ready) s.set({ progress: Math.max(s.progress, n / Math.max(all, 9)) }); };

const FOV = 24, DIST = 10;
const MID = new THREE.Vector3(1.4, 0.62, 0);
const cur: Pose = { ...REST, alpha: 0, s: 0.3 };

function Ground({ explode }: { explode: React.RefObject<number> }) {
  const map = useTexture("/tex/shadow.png");
  const m = useRef<THREE.ShaderMaterial>(null), o = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => ({ t: { value: map }, a: { value: 0.5 }, soft: { value: 0 }, c: { value: new THREE.Color() } }), [map]);
  useFrame(() => {
    const h = Math.max(0, cur.lift + live.hold.h * 1.5 + (explode.current ?? 0) * 1.7);
    uniforms.soft.value = Math.min(1, h / 0.7);
    uniforms.a.value = cur.shadow * cur.alpha * (1 - Math.min(0.75, h * 0.5)) * (1 - (explode.current ?? 0) * 0.6);
    uniforms.c.value.set(world.hex).multiplyScalar(0.12);
    o.current!.position.y = -h - 0.0;
    o.current!.scale.setScalar(1 + h * 0.16);
  });
  return (
    <mesh ref={o} rotation-x={-Math.PI / 2} position-x={1.4} renderOrder={-1}>
      <planeGeometry args={[4, 2]} />
      <shaderMaterial ref={m} uniforms={uniforms} transparent depthWrite={false} toneMapped={false}
        vertexShader="varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
        fragmentShader="uniform sampler2D t; uniform float a,soft; uniform vec3 c; varying vec2 v; void main(){ vec3 s=texture2D(t,vec2(v.x,v.y)).rgb; float k=soft<.5?mix(max(s.r,s.b*.8),s.b,soft*2.):mix(s.b,s.g,soft*2.-1.); gl_FragColor=vec4(c,k*a); }" />
    </mesh>
  );
}

function Rig({ lite }: { lite: boolean }) {
  const want = useStage((s) => s.shoe), palette = useStage((s) => s.palette) ?? bySlug("interval-flare")!.palette;
  const [shown, setShown] = useState<ShoeId>(want);
  const place = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null), key = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const explode = useRef(0), swap = useRef(0), clock = useRef(0), oy = useRef(0), tl = useRef({ x: 0, y: 0 });
  const { size, gl, scene, camera } = useThree();

  // changing silhouette: the shoe whips round once and is another shoe when it comes back
  useEffect(() => {
    if (want === shown) return;
    if (cur.alpha < 0.05) { setShown(want); return; }
    const t = gsap.timeline();
    t.to(swap, { current: 1, duration: 0.32, ease: "power2.in", onComplete: () => setShown(want) }).to(swap, { current: 2, duration: 0.7, ease: "power3.out" }).set(swap, { current: 0 });
    return () => { t.kill(); swap.current = 0; };
  }, [want]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // a square portrait of the live shoe, for dyed pairs in the bag
    live.shot = () => {
      const w = 320, t = new THREE.WebGLRenderTarget(w, w, { samples: 4, colorSpace: THREE.SRGBColorSpace });
      const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100), g = place.current!, r = turn.current!;
      const keep = [g.position.clone(), g.scale.x, r.rotation.clone(), explode.current] as const;
      g.position.set(0, 0, 0); g.scale.setScalar(1); r.rotation.set(0.2, Math.PI + 0.6, 0); r.position.set(0, 0, 0); g.updateMatrixWorld(true);
      cam.position.z = 8.2; cam.updateMatrixWorld();
      const tm = gl.toneMapping, buf = new Uint8Array(w * w * 4);
      gl.setRenderTarget(t); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.readRenderTargetPixels(t, 0, 0, w, w, buf); gl.setRenderTarget(null); gl.toneMapping = tm;
      g.position.copy(keep[0]); g.scale.setScalar(keep[1]); r.rotation.copy(keep[2]);
      t.dispose();
      const c = document.createElement("canvas"); c.width = c.height = w;
      const x = c.getContext("2d")!, im = x.createImageData(w, w);
      const enc = (v: number) => { const l = v / 255; return 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055); };
      for (let y = 0; y < w; y++) for (let i = 0; i < w; i++) {
        const a = (y * w + i) * 4, b = ((w - 1 - y) * w + i) * 4;
        for (let k = 0; k < 3; k++) im.data[b + k] = enc(buf[a + k]);
        im.data[b + 3] = buf[a + 3];
      }
      x.putImageData(im, 0, 0);
      return c.toDataURL("image/webp", 0.8);
    };
    return () => { live.shot = null; };
  }, [gl, scene]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1), k = live.snap ? 1 : 1 - Math.exp(-dt * live.k);
    live.snap = false;
    for (const f of Object.keys(pose) as (keyof Pose)[]) cur[f] += (pose[f] - cur[f]) * k;
    // glued-to-page offset: when it is switched on or off, hand the difference to the spring instead of jumping
    // (unless it had already left the screen, when it simply enters again with the next section)
    if (Math.abs(live.oy - oy.current) > 0.2 && Math.abs(cur.y + oy.current) < 0.62) cur.y += oy.current - live.oy;
    oy.current = live.oy;
    explode.current = cur.explode;
    clock.current += dt;

    // hold-to-lift: a constant pull up while held, real free fall when released
    const H = live.hold;
    // small fixed steps, so a slow device falls just as fast as a quick one
    const n = Math.ceil(Math.min(dtRaw, 0.5) * 60), hd = Math.min(dtRaw, 0.5) / n;
    for (let i = 0; i < n; i++) {
      if (H.on) H.v += (1 - H.h) * 5.2 * hd - H.v * 2.6 * hd; else if (H.h > 0) H.v -= 7.4 * hd;
      H.h += H.v * hd;
      if (H.h <= 0) { if (H.v < -0.4) { H.impact = Math.min(1, -H.v / 2.6); H.v *= -0.22; } else H.v = 0; H.h = 0; }
    }
    H.impact *= Math.exp(-dt * 5.5);

    // free spin with inertia
    const D = live.drag;
    if (!D.active) { D.yaw += D.vy * dt; D.vy *= Math.exp(-dt * 2.6); D.pitch *= Math.exp(-dt * 1.6); }

    const p = live.pointer, tt = tl.current;
    tt.x += (p.x - tt.x) * (1 - Math.exp(-dt * 4)); tt.y += (p.y - tt.y) * (1 - Math.exp(-dt * 4));
    const calm = reduced() ? 0 : 1;
    const bob = Math.sin(clock.current * 1.25) * 0.045 * calm * (1 - cur.explode);

    const vh = 2 * Math.tan((FOV * Math.PI) / 360) * DIST, vw = (vh * size.width) / size.height;
    const sc = Math.max(1e-4, ((cur.s * vw) / 3.05) * Math.min(1, cur.alpha * 1.02));
    const sw = swap.current, pop = sw <= 1 ? 1 - sw * 0.35 : 0.65 + (sw - 1) * 0.35;
    const g = place.current!, r = turn.current!;
    g.position.set(cur.x * vw + tt.x * 0.06 * cur.tilt * calm, (cur.y + live.oy) * vh + (bob + H.h * 0.62) * sc, 0);
    g.scale.setScalar(sc * pop);
    const sq = H.impact * 0.10;
    g.scale.y *= 1 - sq; g.scale.x *= 1 + sq * 0.5;
    r.rotation.set(
      cur.pitch + D.pitch + tt.y * 0.16 * cur.tilt * calm + Math.sin(clock.current * 0.9) * 0.018 * calm,
      Math.PI + cur.yaw + D.yaw + tt.x * 0.34 * cur.tilt * calm + sw * Math.PI + H.h * 0.35,
      cur.roll + Math.sin(clock.current * 0.7) * 0.014 * calm + H.h * 0.16, "XYZ");
    g.visible = cur.alpha > 0.004;
    if (hemi.current) { hemi.current.color.set(world.hex); hemi.current.groundColor.set(world.hex); }
  });

  useEffect(() => {
    let dead = false;
    gl.compileAsync(scene, camera).catch(() => {}).then(() => requestAnimationFrame(() => !dead && useStage.getState().set({ ready: true })));
    return () => { dead = true; };
  }, [gl, scene, camera, shown]);

  return (
    <>
      <hemisphereLight ref={hemi} intensity={1.25} />
      <directionalLight ref={key} position={[-2.6, 6.5, 5]} intensity={2.1} color="#fff6ea" castShadow={!lite} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-3.4, 3.4, 3.4, -3.4, 0.5, 18]} />
      </directionalLight>
      <directionalLight position={[5, 2.5, -4]} intensity={1.1} color="#e8f0ff" />
      <group ref={place}>
        <group ref={turn}>
          <group position={[-MID.x, -MID.y, -MID.z]}>
            <Ground explode={explode} />
            <Suspense fallback={null}><ShoeModel shoe={shown} palette={palette} explode={explode} lite={lite} /></Suspense>
          </group>
        </group>
      </group>
    </>
  );
}

function Pump() {
  // render only while there is a shoe on screen and the tab is visible
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const f = () => { if (!document.hidden && (pose.alpha > 0.002 || cur.alpha > 0.002)) invalidate(); };
    gsap.ticker.add(f);
    return () => gsap.ticker.remove(f);
  }, [invalidate]);
  return null;
}

/** steps the resolution down if a device cannot hold the frame rate, once per step */
function Governor() {
  const setDpr = useThree((s) => s.setDpr), dpr = useThree((s) => s.viewport.dpr);
  const slow = useRef(0);
  useFrame((_, dt) => {
    slow.current = dt > 1 / 40 && dt < 0.4 ? slow.current + 1 : Math.max(0, slow.current - 0.5);
    if (slow.current > 45 && dpr > 0.8) { slow.current = 0; setDpr(Math.max(0.75, dpr - 0.35)); }
  });
  return null;
}

export default function Stage() {
  const lite = useStage((s) => s.lite);
  return (
    <Canvas
      frameloop="demand" shadows={lite ? false : "percentage"} dpr={lite ? [1, 1.75] : [1, 2]} camera={{ fov: FOV, position: [0, 0, DIST], near: 1, far: 30 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      style={{ pointerEvents: "none" }} resize={{ scroll: false, debounce: { scroll: 0, resize: 120 } }}
    >
      <Suspense fallback={null}>
        <Rig lite={lite} />
        <Environment resolution={lite ? 128 : 256} frames={1} environmentIntensity={0.85}>
          <color attach="background" args={["#6d7175"]} />
          <Lightformer form="rect" intensity={5.5} position={[-2, 6, 2]} scale={[7, 4, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={3.2} position={[-7, 1.5, 3]} scale={[1.2, 7, 1]} target={[0, 0, 0]} color="#fff3e4" />
          <Lightformer form="rect" intensity={4.2} position={[7, 2, -3]} scale={[1.6, 7, 1]} target={[0, 0, 0]} color="#e6efff" />
          <Lightformer form="rect" intensity={1.6} position={[0, 1, 8]} scale={[8, 1, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.3} position={[0, -6, 0]} scale={[10, 10, 1]} target={[0, 0, 0]} />
        </Environment>
      </Suspense>
      <Pump /><Governor />
    </Canvas>
  );
}
