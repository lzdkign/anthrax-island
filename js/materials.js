// Shared PBR materials (cached). Textures: CC0 ambientCG fabrics + CC0 Poly Haven surfaces + procedural suit fabric folds.
import * as THREE from 'three';
import { tx } from './assets.js';
const cache = new Map();
const get = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = o => new THREE.MeshStandardMaterial(o);
const phys = o => new THREE.MeshPhysicalMaterial(o);
const N = (x) => new THREE.Vector2(x, x);

// Procedural 512px heavy field-suit fabric wrinkle, seam & ripstop normal + roughness maps
function suitFabricMaps() {
  return get('suitFabricMaps', () => {
    const W = 512;
    const h = new Float32Array(W * W);
    // Layered fabric creases (diagonal/horizontal fold waves) + fine ripstop grid + vertical stitched seams
    for (let y = 0; y < W; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W, v = y / W;
        // Soft garment folds
        const f1 = Math.sin(v * Math.PI * 14 + Math.sin(u * Math.PI * 6) * 1.4) * .35;
        const f2 = Math.sin((u * 3 + v * 9) * Math.PI * 2 + Math.cos(v * Math.PI * 8)) * .22;
        const f3 = Math.sin((u * 7 - v * 11) * Math.PI * 2) * .12;
        // Fine ripstop crosshatch weave
        const gx = Math.abs(((x % 16) / 16) - .5), gy = Math.abs(((y % 16) / 16) - .5);
        const rip = (gx > .42 || gy > .42) ? .14 : 0;
        // Stitched panel seam lines
        const seam = (Math.abs(u - .25) < .006 || Math.abs(u - .75) < .006 || Math.abs(v - .5) < .006) ? -.35 : 0;
        h[y * W + x] = f1 + f2 + f3 + rip + seam;
      }
    }
    const ncv = document.createElement('canvas'); ncv.width = ncv.height = W;
    const nctx = ncv.getContext('2d'), nimg = nctx.createImageData(W, W), nd = nimg.data;
    const rcv = document.createElement('canvas'); rcv.width = rcv.height = W;
    const rctx = rcv.getContext('2d'), rimg = rctx.createImageData(W, W), rd = rimg.data;
    const strength = 2.6;
    for (let y = 0; y < W; y++) {
      const ym = (y - 1 + W) % W, yp = (y + 1) % W;
      for (let x = 0; x < W; x++) {
        const xm = (x - 1 + W) % W, xp = (x + 1) % W;
        const dx = (h[y * W + xp] - h[y * W + xm]) * strength;
        const dy = (h[yp * W + x] - h[ym * W + x]) * strength;
        const len = Math.hypot(dx, dy, 1);
        const k = (y * W + x) * 4;
        nd[k] = Math.round((-dx / len * .5 + .5) * 255);
        nd[k + 1] = Math.round((-dy / len * .5 + .5) * 255);
        nd[k + 2] = Math.round((1 / len * .5 + .5) * 255);
        nd[k + 3] = 255;
        // Slightly rougher in crease troughs & seams, subtly smoother on raised fabric ridges
        const rVal = Math.round(THREE.MathUtils.clamp(.76 - h[y * W + x] * .14, .54, .94) * 255);
        rd[k] = rd[k + 1] = rd[k + 2] = rVal; rd[k + 3] = 255;
      }
    }
    nctx.putImageData(nimg, 0, 0);
    rctx.putImageData(rimg, 0, 0);
    const norm = new THREE.CanvasTexture(ncv); norm.wrapS = norm.wrapT = THREE.RepeatWrapping; norm.repeat.set(3, 3);
    const rough = new THREE.CanvasTexture(rcv); rough.wrapS = rough.wrapT = THREE.RepeatWrapping; rough.repeat.set(3, 3);
    return { norm, rough };
  });
}

export const M = {
  // garments
  cotton: (hex, r = 7) => get('cot' + hex, () => std({ color: hex, map: tx('cotton', 'c', r), normalMap: tx('cotton', 'n', r), normalScale: N(1), roughness: 1, side: THREE.DoubleSide })),
  canvas: (hex, r = 7) => get('can' + hex, () => std({ color: hex, map: tx('canvas', 'c', r), normalMap: tx('canvas', 'n', r), normalScale: N(1), roughness: .95, side: THREE.DoubleSide })),
  tyvek: (hex) => get('tyv' + hex, () => phys({ color: hex, map: tx('tyvek', 'c', 5), normalMap: tx('tyvek', 'n', 5), normalScale: N(.6), roughness: .72, sheen: .4, sheenRoughness: .6, sheenColor: 0xffffff, side: THREE.DoubleSide })),
  coated: (hex, rough = .68, nrm = .85) => get('coat2_' + hex + '_' + rough + '_' + nrm, () => {
    const fm = suitFabricMaps();
    return phys({
      color: hex,
      map: tx('fabric', 'c', 5),
      normalMap: fm.norm,
      normalScale: N(nrm),
      roughnessMap: fm.rough,
      roughness: Math.max(rough, .68),
      metalness: 0.02,
      clearcoat: .09,
      clearcoatRoughness: .55,
      sheen: .38,
      sheenRoughness: .78,
      sheenColor: new THREE.Color(0xffffff),
      side: THREE.DoubleSide,
    });
  }),
  rubber: (hex = 0x1c1c1c, rough = .62) => get('rub' + hex + rough, () => phys({ color: hex, roughness: rough, normalMap: tx('rubber', 'n', 5), normalScale: N(.5), clearcoat: .22, clearcoatRoughness: .48, side: THREE.DoubleSide })),
  leather: (hex = 0x5a3b26) => get('lea' + hex, () => std({ color: hex, map: tx('leather', 'c', 5), normalMap: tx('leather', 'n', 5), roughness: .7, side: THREE.DoubleSide })),
  wool: (hex) => get('wool' + hex, () => std({ color: hex, map: tx('fabric', 'c', 8), normalMap: tx('fabric', 'n', 8), normalScale: N(1), roughness: 1, side: THREE.DoubleSide })),
  paint: (hex, rough = .6, metal = 0) => get('paint' + hex + rough + metal, () => std({ color: hex, roughness: rough, metalness: metal })),
  metal: (hex = 0xb0b4b8, rough = .35) => get('met' + hex + rough, () => std({ color: hex, metalness: 1, roughness: rough })),
  visor: (op = .14) => get('visor2_' + op, () => phys({
    color: 0xeaf4f8,
    metalness: 0.0,
    roughness: .04,
    transparent: true,
    opacity: op,
    clearcoat: 1.0,
    clearcoatRoughness: .04,
    envMapIntensity: 1.8,
    depthWrite: false,
    side: THREE.DoubleSide,
  })),
  lens: () => get('lens', () => phys({ color: 0xb8ccd0, metalness: .1, roughness: .05, transparent: true, opacity: .32, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false })),
  darkLens: () => get('dlens', () => phys({ color: 0x1d2224, metalness: .4, roughness: .06, clearcoat: 1, envMapIntensity: 2 })),
  emissive: (hex, i = 1) => get('em' + hex + i, () => std({ color: 0x000000, emissive: hex, emissiveIntensity: i, roughness: .4 })),
  // world
  ground: () => get('ground', () => std({ map: tx('dry_ground_01', 'c', 40), normalMap: tx('dry_ground_01', 'n', 40), roughnessMap: tx('dry_ground_01', 'arm', 40), roughness: 1, color: 0xc2bb98 })),
  concrete: (hex = 0xbdb6aa) => get('conc' + hex, () => std({ map: tx('cracked_concrete_wall', 'c', 1), normalMap: tx('cracked_concrete_wall', 'n', 1), roughnessMap: tx('cracked_concrete_wall', 'arm', 1), aoMap: tx('cracked_concrete_wall', 'arm', 1), roughness: 1, color: hex })),
  concrete2: (hex = 0xb5afa6) => get('conc2' + hex, () => std({ map: tx('concrete_wall_006', 'c', 1), normalMap: tx('concrete_wall_006', 'n', 1), roughnessMap: tx('concrete_wall_006', 'arm', 1), roughness: 1, color: hex })),
  rust: (hex = 0xffffff) => get('rust' + hex, () => std({ map: tx('green_metal_rust', 'c', 1), normalMap: tx('green_metal_rust', 'n', 1), roughnessMap: tx('green_metal_rust', 'arm', 1), metalnessMap: tx('green_metal_rust', 'arm', 1), metalness: 1, roughness: 1, color: hex })),
  wood: (hex = 0xffffff) => get('wood' + hex, () => std({ map: tx('wood_table_001', 'c', 1), normalMap: tx('wood_table_001', 'n', 1), roughnessMap: tx('wood_table_001', 'arm', 1), roughness: 1, color: hex })),
  rock: (hex = 0xffffff) => get('rock' + hex, () => std({ map: tx('rocky_terrain_02', 'c', 1), normalMap: tx('rocky_terrain_02', 'n', 1), roughnessMap: tx('rocky_terrain_02', 'arm', 1), roughness: 1, color: hex })),
  plaster: (hex = 0xbfb8a8) => get('plas' + hex, () => std({ map: tx('yellow_plaster', 'c', 2), normalMap: tx('yellow_plaster', 'n', 2), roughnessMap: tx('yellow_plaster', 'arm', 2), roughness: 1, color: hex })),
};
