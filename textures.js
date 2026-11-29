// טעינת טקסטורות צילום אמיתיות (Poly Haven, רישיון CC0)
import * as THREE from 'three';

const NAMES = [
  'grass_diff', 'grass_nor_gl', 'sand_diff', 'sand_nor_gl', 'rock_diff', 'rock_nor_gl', 'snow_diff', 'snow_nor_gl',
  'asphalt_diff', 'asphalt_nor_gl', 'asphalt_arm', 'pavers_diff', 'pavers_nor_gl',
  'brick_diff', 'brick_nor_gl', 'concrete_diff', 'concrete_nor_gl', 'bark_diff', 'bark_nor_gl',
];

export async function loadTextures(renderer, onProgress) {
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const T = {};
  let done = 0;
  await Promise.all(NAMES.map((n) => new Promise((resolve) => {
    loader.load(`assets/textures/${n}.jpg`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso;
      if (n.endsWith('_diff')) t.colorSpace = THREE.SRGBColorSpace;
      T[n.replace('_nor_gl', '_nor')] = t;
      onProgress?.(++done / NAMES.length);
      resolve();
    }, undefined, () => { onProgress?.(++done / NAMES.length); resolve(); }); // a missing texture falls back to procedural look
  })));
  return T;
}
