// Shared PBR materials (cached). Textures: CC0 ambientCG fabrics (from the museum) + CC0 Poly Haven surfaces.
import * as THREE from 'three';
import { tx } from './assets.js';
const cache = new Map();
const get = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = o => new THREE.MeshStandardMaterial(o);
const phys = o => new THREE.MeshPhysicalMaterial(o);
const N = (x) => new THREE.Vector2(x, x);
export const M = {
  // garments
  cotton: (hex, r = 7) => get('cot' + hex, () => std({ color: hex, map: tx('cotton', 'c', r), normalMap: tx('cotton', 'n', r), normalScale: N(1), roughness: 1, side: THREE.DoubleSide })),
  canvas: (hex, r = 7) => get('can' + hex, () => std({ color: hex, map: tx('canvas', 'c', r), normalMap: tx('canvas', 'n', r), normalScale: N(1), roughness: .95, side: THREE.DoubleSide })),
  tyvek: (hex) => get('tyv' + hex, () => phys({ color: hex, map: tx('tyvek', 'c', 5), normalMap: tx('tyvek', 'n', 5), normalScale: N(.6), roughness: .72, sheen: .4, sheenRoughness: .6, sheenColor: 0xffffff, side: THREE.DoubleSide })),
  coated: (hex, rough = .38, nrm = .35) => get('coat' + hex + rough + nrm, () => phys({ color: hex, map: tx('fabric', 'c', 6), normalMap: tx('rubber', 'n', 5), normalScale: N(nrm), roughness: Math.max(rough, .62), clearcoat: .12, clearcoatRoughness: .6, sheen: .35, sheenRoughness: .8, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide })),
  rubber: (hex = 0x1c1c1c, rough = .62) => get('rub' + hex + rough, () => phys({ color: hex, roughness: rough, normalMap: tx('rubber', 'n', 5), normalScale: N(.5), clearcoat: .25, clearcoatRoughness: .45, side: THREE.DoubleSide })),
  leather: (hex = 0x5a3b26) => get('lea' + hex, () => std({ color: hex, map: tx('leather', 'c', 5), normalMap: tx('leather', 'n', 5), roughness: .7, side: THREE.DoubleSide })),
  wool: (hex) => get('wool' + hex, () => std({ color: hex, map: tx('fabric', 'c', 8), normalMap: tx('fabric', 'n', 8), normalScale: N(1), roughness: 1, side: THREE.DoubleSide })),
  paint: (hex, rough = .6, metal = 0) => get('paint' + hex + rough + metal, () => std({ color: hex, roughness: rough, metalness: metal })),
  metal: (hex = 0xb0b4b8, rough = .35) => get('met' + hex + rough, () => std({ color: hex, metalness: 1, roughness: rough })),
  visor: (op = .28) => get('visor' + op, () => phys({ color: 0xdfe9ea, metalness: 0, roughness: .03, transmission: 0, transparent: true, opacity: op, clearcoat: 1, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide })),
  lens: () => get('lens', () => phys({ color: 0x9fb0b2, metalness: .2, roughness: .05, transparent: true, opacity: .55, clearcoat: 1, envMapIntensity: 2 })),
  darkLens: () => get('dlens', () => phys({ color: 0x1d2224, metalness: .4, roughness: .06, clearcoat: 1, envMapIntensity: 2 })),
  emissive: (hex, i = 1) => get('em' + hex + i, () => std({ color: 0x000000, emissive: hex, emissiveIntensity: i, roughness: .4 })),
  // world
  ground: () => get('ground', () => std({ map: tx('dry_ground_01', 'c', 40), normalMap: tx('dry_ground_01', 'n', 40), roughnessMap: tx('dry_ground_01', 'arm', 40), roughness: 1, color: 0xc2bb98 })),
  concrete: (hex = 0xbdb6aa) => get('conc' + hex, () => std({ map: tx('cracked_concrete_wall', 'c', 1), normalMap: tx('cracked_concrete_wall', 'n', 1), roughnessMap: tx('cracked_concrete_wall', 'arm', 1), aoMap: tx('cracked_concrete_wall', 'arm', 1), roughness: 1, color: hex })),
  concrete2: (hex = 0xb5afa6) => get('conc2' + hex, () => std({ map: tx('concrete_wall_006', 'c', 1), normalMap: tx('concrete_wall_006', 'n', 1), roughnessMap: tx('concrete_wall_006', 'arm', 1), roughness: 1, color: hex })),
  rust: (hex = 0xffffff) => get('rust' + hex, () => std({ map: tx('green_metal_rust', 'c', 1), normalMap: tx('green_metal_rust', 'n', 1), roughnessMap: tx('green_metal_rust', 'arm', 1), metalnessMap: tx('green_metal_rust', 'arm', 1), metalness: 1, roughness: 1, color: hex })),
  mud: () => get('mud', () => std({ map: tx('brown_mud_dry', 'c', 6), normalMap: tx('brown_mud_dry', 'n', 6), roughness: 1, color: 0xb7a58a })),
};
