// Asset loader. Single-file build inlines every asset as a data URI in window.__ASSETS (see tools/single.py).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/RGBELoader.js';

export const PEOPLE = ['eli', 'daniel'];
export const PROPS = ['old_military_crate', 'wooden_crate_02', 'barrel_03', 'concrete_road_barrier', 'rock_moss_set_01', 'rock_07', 'boulder_01', 'stone_fire_pit'];
export const TEXSETS = ['dry_ground_01', 'brown_mud_dry', 'cracked_concrete_wall', 'concrete_wall_006', 'green_metal_rust', 'tyvek', 'rubber', 'fabric', 'canvas', 'cotton', 'leather', 'aerial_grass_rock', 'mossy_rock', 'rocky_terrain_02', 'coast_sand_rocks_02', 'island_grass'];

const base = (window.__ASSET_BASE || './assets/');
export const U = (p) => (window.__ASSETS && window.__ASSETS[p]) || base + p;
const people = {}, models = {}, texImg = {}, texCache = new Map();
let maxAniso = 4;
export const A = { env: null, sky: null, ready: false };

// Dequantise attributes (meshopt/quantised glTF) so we can edit geometry, and bake node transforms.
export function floatify(geo, matrix) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) {
    const n = a.count, s = a.itemSize, arr = new Float32Array(n * s);
    for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) arr[i * s + j] = a.getComponent(i, j);
    g.setAttribute(k, new THREE.BufferAttribute(arr, s));
  }
  if (geo.index) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(geo.index.array), 1));
  if (matrix) g.applyMatrix4(matrix);
  for (const gr of geo.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  return g;
}
function prepModel(root) {
  root.traverse(m => {
    if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true;
    const ms = Array.isArray(m.material) ? m.material : [m.material];
    for (const mt of ms) for (const t of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (mt[t]) mt[t].anisotropy = maxAniso;
  });
}

export async function loadAssets(renderer, onProgress = () => { }) {
  maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  const tl = new THREE.TextureLoader();
  const jobs = []; let done = 0, total = 0;
  const track = p => { total++; return p.then(v => { done++; onProgress(done / total); return v; }); };
  for (const p of PEOPLE) jobs.push(track(gl.loadAsync(U('people/' + p + '.glb'))).then(g => { people[p] = g.scene; }));
  for (const p of PROPS) jobs.push(track(gl.loadAsync(U('props/' + p + '.glb'))).then(g => { prepModel(g.scene); models[p] = g.scene; }).catch(e => console.warn('prop failed', p, e)));
  for (const s of TEXSETS) for (const k of ['c', 'n', 'arm']) jobs.push(track(tl.loadAsync(U('tex/' + s + '_' + k + '.jpg'))).then(t => { texImg[s + '_' + k] = t; }));
  jobs.push(track(new RGBELoader().setDataType(THREE.HalfFloatType).loadAsync(U('env/sky.hdr'))).then(t => {
    t.mapping = THREE.EquirectangularReflectionMapping; A.sky = t;
    const pm = new THREE.PMREMGenerator(renderer); A.env = pm.fromEquirectangular(t).texture; pm.dispose();
  }).catch(e => console.warn('hdr failed', e)));
  await Promise.all(jobs); A.ready = true;
}
export const person = n => people[n];
export function model(name, { scale = 1 } = {}) {
  const src = models[name]; if (!src) return new THREE.Group();
  const c = src.clone(true); c.scale.multiplyScalar(scale); return c;
}
// PBR texture by set and channel (c = colour, n = normal GL, arm = AO/rough/metal)
export function tx(set, ch, repeat = 1) {
  const r = Array.isArray(repeat) ? repeat : [repeat, repeat], key = set + ch + r.join('x');
  if (texCache.has(key)) return texCache.get(key);
  const srcT = texImg[set + '_' + ch]; if (!srcT) return null;
  const t = srcT.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r[0], r[1]);
  t.colorSpace = ch === 'c' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true;
  texCache.set(key, t); return t;
}
