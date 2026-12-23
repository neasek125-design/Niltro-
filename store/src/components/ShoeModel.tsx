"use client";
import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { ShoeId, Palette } from "@/lib/products";
import { live, useStage } from "@/lib/stage";
import { lum } from "@/lib/world";

const TEX = ["knit", "suede", "leather", "jersey", "terry", "web", "foam"] as const;
type Tex = (typeof TEX)[number];
export const texUrls = [...TEX.map((t) => `/tex/${t}.webp`), "/tex/label.png"];

// [scan, tiles per 100 mm, normal, roughness, sheen, clearcoat, metalness, albedo variation]
type Fab = [Tex | null, number, number, number, number, number, number, number];
const F: Record<string, Fab> = {
  knit: ["knit", 0.62, 0.9, 0.82, 0.35, 0, 0, 0.55], suede: ["suede", 0.75, 0.7, 0.95, 0.8, 0, 0, 0.8], leather: ["leather", 0.8, 0.22, 0.44, 0, 0.12, 0, 0.35],
  jersey: ["jersey", 1.2, 0.3, 0.9, 0.4, 0, 0, 0.5], terry: ["terry", 1.3, 0.8, 0.95, 0.5, 0, 0, 0.7], web: ["web", 1.6, 0.9, 0.8, 0.2, 0, 0, 0.6],
  foam: ["foam", 1.0, 0.06, 0.58, 0, 0, 0, 0.12], rubber: ["foam", 1.6, 0.1, 0.5, 0, 0, 0, 0.2], tpu: [null, 1, 0, 0.26, 0, 0.6, 0, 0],
  plain: [null, 1, 0, 0.6, 0, 0, 0, 0], metal: [null, 1, 0, 0.3, 0, 0, 0.9, 0], carbon: [null, 1, 0, 0.24, 0, 0.9, 0.3, 0],
};
const COMMON: Record<string, string> = {
  outsole: "rubber", midsole: "foam", midsole2: "foam", plate: "carbon", lining: "jersey", insole: "terry", tongue: "jersey", laces: "web",
  stitch: "plain", eyelet: "metal", aglet: "tpu", pull: "web", perf: "plain", label: "plain",
};
const SURF: Record<ShoeId, Record<string, string>> = {
  interval: { upper: "knit", overlay: "suede", eyestay: "suede", counter: "tpu", mark: "leather" },
  idle: { upper: "leather", overlay: "leather", eyestay: "leather", counter: "leather", mark: "suede" },
  apogee: { upper: "leather", overlay: "suede", eyestay: "leather", counter: "suede", mark: "leather", strap: "leather" },
  scree: { upper: "knit", overlay: "tpu", eyestay: "tpu", counter: "tpu", mark: "tpu" },
};
/** where each part travels in the exploded view: x toe-ward, y up, z apart */
const FLY: Record<string, [number, number, number]> = {
  outsole: [0, -1.5, 0], midsole_low: [0, -1.02, 0], plate: [0, -0.62, 0], midsole_up: [0, -0.22, 0], insole: [0, 0.16, 0],
  lining: [0, 0.5, 0], upper: [0, 0.62, 0], overlay: [0.62, 0.52, 0], counter: [-0.62, 0.5, 0], mark: [0, 0.62, 0.34], strap: [0, 0.8, 0.4],
  eyestay: [0.1, 1.05, 0], eyelets: [0.1, 1.22, 0], tongue: [0.0, 1.42, 0], laces: [0.12, 1.86, 0], pull: [-0.5, 1.15, 0],
};
const GROUP: Record<string, string> = { eyelets: "eyestay", overlay: "upper", mark: "upper", strap: "upper", lining: "upper", pull: "counter" };

interface Mat { sz: number; m: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial; zone: string; part: string; u: { ao: { value: number }; split: { value: number }; dim: { value: number } } }

function material(zone: string, shoe: ShoeId, tex: Record<string, THREE.Texture>, lite: boolean) {
  const [scan, tile, ns, rough, sheen, coat, metal, vary] = F[SURF[shoe][zone] ?? COMMON[zone] ?? "plain"];
  const u = { ao: { value: 1 }, split: { value: 0 }, dim: { value: 0 } };
  const base = { roughness: rough, metalness: metal, side: THREE.DoubleSide };
  const m = lite ? new THREE.MeshStandardMaterial(base) : new THREE.MeshPhysicalMaterial({ ...base, sheen, sheenRoughness: 0.5, clearcoat: coat, clearcoatRoughness: 0.2 });
  if (scan) { m.normalMap = tex[scan]; m.normalScale.setScalar(ns * (lite ? 0.8 : 1)); }
  const label = zone === "label";
  if (label) m.map = tex.label;
  const ink = { value: new THREE.Color("#fff") };
  m.userData.ink = ink;
  m.onBeforeCompile = (s) => {
    s.uniforms.uAo = u.ao; s.uniforms.uSplit = u.split; s.uniforms.uDim = u.dim; s.uniforms.uTile = { value: tile }; s.uniforms.uVary = { value: vary }; s.uniforms.uInk = ink;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aAo; varying float vAo; uniform float uSplit; uniform float uTile;")
      .replace("#include <uv_vertex>", `#include <uv_vertex>\n${scan ? "vNormalMapUv = uv * uTile;" : ""}\nvAo = aAo;`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.z += (position.z > 0. ? 1. : -1.) * uSplit;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vAo; uniform float uAo; uniform float uVary; uniform float uDim; uniform vec3 uInk;")
      .replace("#include <map_fragment>", label
        ? "diffuseColor.rgb = mix(diffuseColor.rgb, uInk, texture2D(map, vMapUv).r);"
        : scan ? "diffuseColor.rgb *= mix(1., clamp(texture2D(normalMap, vNormalMapUv).b * 2., .35, 1.65), uVary);" : "")
      .replace("#include <normal_fragment_maps>", scan
        ? THREE.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = [^;]+;/, "vec3 mapN; mapN.xy = texture2D(normalMap, vNormalMapUv).xy * 2. - 1.; mapN.z = sqrt(max(1. - dot(mapN.xy, mapN.xy), .05));")
        : "#include <normal_fragment_maps>")
      .replace("#include <aomap_fragment>", `
        float ao = mix(1., pow(clamp(vAo, 0., 1.), .6), uAo);
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao;
        reflectedLight.directDiffuse *= mix(1., ao, .3); reflectedLight.directSpecular *= ao;`)
      .replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3,.6,.1))) * .35 + .22, uDim);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => `${scan ? 1 : 0}${label ? 1 : 0}${lite ? 1 : 0}`;
  return { m, u };
}

const c = new THREE.Color();
export function ShoeModel({ shoe, palette, explode, lite }: { shoe: ShoeId; palette: Palette; explode: React.RefObject<number>; lite: boolean }) {
  const { scene } = useGLTF(`/models/${shoe}.glb`, false, true);
  const maps = useTexture(texUrls);
  const { root, mats, nodes } = useMemo(() => {
    const tex: Record<string, THREE.Texture> = {};
    TEX.forEach((t, i) => { const x = maps[i]; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; x.colorSpace = THREE.NoColorSpace; tex[t] = x; });
    tex.label = maps[TEX.length]; tex.label.colorSpace = THREE.NoColorSpace; tex.label.anisotropy = 8;
    const root = scene.clone(true);
    const mats: Mat[] = [], nodes: { o: THREE.Object3D; part: string; home: THREE.Vector3; mid: THREE.Vector3 }[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const [part, zone] = (mesh.parent && mesh.parent.name.includes("|") ? mesh.parent.name : mesh.userData.name ?? mesh.name).split(".");
      const g = mesh.geometry;
      if (!g.getAttribute("aAo")) {
        const src = g.getAttribute("color"), n = g.getAttribute("position").count, a = new Float32Array(n).fill(1);
        if (src) for (let i = 0; i < n; i++) a[i] = src.getX(i);
        g.setAttribute("aAo", new THREE.BufferAttribute(a, 1));
        g.deleteAttribute("color");
      }
      const { m, u } = material(zone, shoe, tex, lite);
      m.color.set(palette[zone] ?? "#888");
      mesh.material = m; mesh.castShadow = !lite && zone !== "stitch"; mesh.receiveShadow = !lite;
      mats.push({ sz: mesh.scale.z, m, zone, part, u });
      g.computeBoundingBox();
      nodes.push({ o: mesh, part, home: mesh.position.clone(), mid: g.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().compose(mesh.position, mesh.quaternion, mesh.scale)) });
    });
    return { root, mats, nodes };
    // the palette only seeds the first frame; useFrame eases towards later changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, maps, shoe, lite]);
  const pal = useRef(palette);
  pal.current = palette;

  useFrame((st, dt) => {
    const e = explode.current ?? 0, k = 1 - Math.exp(-dt * 7);
    for (const n of nodes) {
      const f = FLY[n.part] ?? [0, 0, 0];
      // outer parts leave first, so the shoe opens like a flower rather than scaling apart
      const late = 0.35 * (1 - Math.min(1, Math.abs(f[1]) / 1.6)), t = Math.min(1, Math.max(0, (e - late) / (1 - late)));
      const q = t * t * (3 - 2 * t);
      n.o.position.set(n.home.x + f[0] * q, n.home.y + f[1] * q, n.home.z);
    }
    for (const { m, zone, part, u, sz } of mats) {
      m.color.lerp(c.set(pal.current[zone] ?? "#888"), k);
      if (zone === "label") m.userData.ink.value.set(lum(pal.current.label) > 0.35 ? "#101014" : "#f4f2ec");
      u.ao.value = 1 - e * 0.85;
      u.split.value = (FLY[part]?.[2] ?? 0) * e * e / sz;
      const own = GROUP[part] ?? part;
      u.dim.value += ((live.focus && live.focus !== own ? 0.82 : 0) - u.dim.value) * k;
    }
    if (e > 0.02) {
      const v = new THREE.Vector3();
      for (const n of nodes) {
        if (GROUP[n.part]) continue;
        v.copy(n.mid).add(n.o.position).sub(n.home);
        root.localToWorld(v).project(st.camera);
        live.anchors[n.part] = { x: (v.x * 0.5 + 0.5) * st.size.width, y: (-v.y * 0.5 + 0.5) * st.size.height };
      }
    }
  });
  return <primitive object={root} />;
}

export function preloadShoe(id: ShoeId) { useGLTF.preload(`/models/${id}.glb`, false, true); }
export const stageReady = () => useStage.getState().ready;
