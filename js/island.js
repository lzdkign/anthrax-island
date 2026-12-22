// Anthrax Island (Gruinard-inspired): big oval island, height field, terrain colouring, sky/sea, grass.
import * as THREE from 'three';
import { tx, A } from './assets.js';

export const SEA = 0;
// Sites laid out like the approved aerial concept: dock south, tents west, ruins middle, bunker north in the hill,
// Charlie pad east, facility blocks north-east.
export const SITES = {
  dock:    { x: 0,   z: 96,  r: 9,  name: 'Dock',           pin: [.50, .81] },
  camp:    { x: -62, z: 44,  r: 11, name: 'Tent camp',      pin: [.215, .65] },
  ruins:   { x: -26, z: -2,  r: 13, name: 'Old ruins',      pin: [.36, .56] },
  bunker:  { x: 12,  z: -52, r: 12, name: 'Bunker entrance',pin: [.565, .40] },
  charlie: { x: 66,  z: 24,  r: 15, name: 'Charlie bomb site', pin: [.745, .64] },
  facility:{ x: 52,  z: -30, r: 12, name: 'Facility ruins', pin: [.71, .47] },
};
export const PATHS = [
  [[0, 92], [2, 60], [-6, 30], [-20, 6]],
  [[-6, 30], [-34, 40], [-58, 44]],
  [[-20, 6], [-4, -20], [10, -44]],
  [[-20, 6], [14, 8], [44, 16], [62, 24]],
  [[10, -44], [32, -38], [50, -32]],
];
const PADS = [
  [SITES.dock.x, SITES.dock.z - 6, 10, 8], [SITES.camp.x, SITES.camp.z, 14, 9], [SITES.ruins.x, SITES.ruins.z, 15, 9],
  [SITES.charlie.x, SITES.charlie.z, 17, 8], [SITES.facility.x, SITES.facility.z, 12, 8], [SITES.bunker.x, SITES.bunker.z + 7, 9, 6],
];

const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
export function fbm(x, z, oct = 4) { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); n += a; a *= .5; f *= 2.07; } return s / n; }
const smooth = THREE.MathUtils.smoothstep;

export function inland(x, z) {
  const a = Math.atan2(z, x);
  const wob = 1 + .07 * Math.sin(a * 3 + .6) + .045 * Math.sin(a * 7 + 2.1) + .03 * Math.sin(a * 13 + .3) + .02 * Math.sin(a * 23);
  const rx = 132 * wob, rz = 100 * wob;
  return 1 - Math.hypot(x / rx, z / rz);
}

function rawHeight(x, z) {
  const d = inland(x, z);
  if (d < -.35) return -6;
  const land = smooth(d, -.02, .16);
  let h = -2.2 + land * 4.6;
  const hills = fbm(x * .012 + 3, z * .012 + 7, 4) - .5;
  const ridge = Math.exp(-(((x + 10) / 70) ** 2 + ((z + 55) / 38) ** 2)) * 13;
  const east = Math.exp(-(((x - 80) / 40) ** 2 + ((z + 10) / 45) ** 2)) * 6;
  const west = Math.exp(-(((x + 85) / 38) ** 2 + ((z + 5) / 40) ** 2)) * 5;
  h += land * (hills * 9 + ridge + east + west + 1.5);
  h += land * (fbm(x * .07, z * .07, 3) - .5) * 1.1;
  if (d < .05) h += (fbm(x * .05 + 9, z * .05, 2) - .5) * 1.2 * (1 - land);
  return h;
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function pathDist(x, z) {
  let m = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) m = Math.min(m, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
  return m;
}

const HC = new Map();
export function heightAt(x, z) {
  const kx = Math.round(x * 4), kz = Math.round(z * 4), key = kx * 100003 + kz;
  if (HC.has(key)) return HC.get(key);
  let h = rawHeight(x, z);
  for (const [px, pz, r, b] of PADS) {
    const dd = Math.hypot(x - px, z - pz);
    if (dd < r + b) { const w = 1 - smooth(dd, r, r + b); const target = Math.max(rawHeight(px, pz), 1.6); h = h * (1 - w) + target * w; }
  }
  if (HC.size > 60000) HC.clear();
  HC.set(key, h); return h;
}
export const solids = [];
export function distSeg(x, z, s) { const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz; let t = L ? ((x - s.ax) * dx + (z - s.az) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)); }
export function insideSolid(x, z, pad = 0) { for (const s of solids) { if (s.ax !== undefined) { if (distSeg(x, z, s) < s.r + pad) return true; } else if (s.r > 0 && Math.hypot(x - s.x, z - s.z) < s.r + pad) return true; } return false; }
export function walkable(x, z) {
  if (heightAt(x, z) < .35) return false;
  for (const s of solids) {
    if (s.ax !== undefined) { if (distSeg(x, z, s) < s.r) return false; }
    else if (Math.hypot(x - s.x, z - s.z) < s.r) return false;
  }
  return true;
}

export function buildTerrain(scene) {
  const S = 330, N = 260, g = new THREE.PlaneGeometry(S, S * .78, N, Math.round(N * .78)); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, n = pos.count;
  const grassC = new Float32Array(n * 2), rockC = new Float32Array(n * 2), sandC = new Float32Array(n * 2);
  const wRock = new Float32Array(n), wSand = new Float32Array(n), tint = new Float32Array(n * 3);
  const c = new THREE.Color(), earth = new THREE.Color(.62, .52, .38);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = heightAt(x, z); pos.setY(i, h);
    grassC.set([x / 5.5, z / 5.5], i * 2); rockC.set([x / 7, z / 7], i * 2); sandC.set([x / 6, z / 6], i * 2);
    const d = inland(x, z);
    const slope = Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;
    let rock = smooth(slope, .55, 1.0) * .9 + smooth(h, 13, 19) * .7;
    rock = Math.max(rock, (1 - smooth(d, .0, .07)) * smooth(fbm(x * .03, z * .03, 2), .35, .6));
    const sand = 1 - smooth(h, .25, 1.7);
    const pd = pathDist(x, z); const path = (1 - smooth(pd, 1.1, 2.2)) * .85;
    wRock[i] = Math.min(1, rock) * (1 - sand); wSand[i] = Math.min(1, sand);
    const v = .82 + fbm(x * .05 + 20, z * .05, 3) * .36;
    c.setRGB(v, v, v);
    if (path > 0) c.lerp(earth, path * (1 - sand * .3));
    tint.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('uv1', new THREE.BufferAttribute(grassC, 2));
  g.setAttribute('aRockUv', new THREE.BufferAttribute(rockC, 2));
  g.setAttribute('aSandUv', new THREE.BufferAttribute(sandC, 2));
  g.setAttribute('aRock', new THREE.BufferAttribute(wRock, 1));
  g.setAttribute('aSand', new THREE.BufferAttribute(wSand, 1));
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  g.computeVertexNormals();
  const rockTex = tx('mossy_rock', 'c'), rockN = tx('mossy_rock', 'n');
  const sandTex = tx('coast_sand_rocks_02', 'c'), sandN = tx('coast_sand_rocks_02', 'n');
  const mat = new THREE.MeshStandardMaterial({ map: tx('island_grass', 'c'), normalMap: tx('island_grass', 'n'), roughness: .95, vertexColors: true, color: 0xffffff });
  mat.onBeforeCompile = sh => {
    sh.uniforms.tRock = { value: rockTex }; sh.uniforms.tSand = { value: sandTex };
    sh.uniforms.tRockN = { value: rockN }; sh.uniforms.tSandN = { value: sandN };
    sh.vertexShader = 'attribute vec2 aRockUv; attribute vec2 aSandUv; attribute float aRock; attribute float aSand;\nvarying vec2 vRockUv; varying vec2 vSandUv; varying float vRock; varying float vSand;\n' +
      sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vRockUv = aRockUv; vSandUv = aSandUv; vRock = aRock; vSand = aSand;');
    sh.fragmentShader = 'uniform sampler2D tRock; uniform sampler2D tSand; uniform sampler2D tRockN; uniform sampler2D tSandN;\nvarying vec2 vRockUv; varying vec2 vSandUv; varying float vRock; varying float vSand;\n' +
      sh.fragmentShader
        .replace('#include <map_fragment>', [
          'vec4 sampledDiffuseColor = texture2D(map, vMapUv);',
          'vec4 rockC = texture2D(tRock, vRockUv); rockC.rgb *= vec3(.92, .95, .9);',
          'vec4 sandC = texture2D(tSand, vSandUv);',
          'sampledDiffuseColor = mix(sampledDiffuseColor, rockC, vRock);',
          'sampledDiffuseColor = mix(sampledDiffuseColor, sandC, vSand);',
          'diffuseColor *= sampledDiffuseColor;'].join('\n'))
        .replace('#include <normal_fragment_maps>', [
          'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;',
          'mapN = mix(mapN, texture2D(tRockN, vRockUv).xyz * 2.0 - 1.0, vRock);',
          'mapN = mix(mapN, texture2D(tSandN, vSandUv).xyz * 2.0 - 1.0, vSand);',
          'mapN.xy *= normalScale;',
          'normal = normalize(tbn * mapN);'].join('\n'));
  };
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'terrain'; scene.add(m);
  return m;
}

export function buildSea(scene) {
  const g = new THREE.PlaneGeometry(3000, 3000, 1, 1); g.rotateX(-Math.PI / 2);
  const uni = { uTime: { value: 0 } };
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x1d3b44, roughness: .18, metalness: 0, clearcoat: .6, clearcoatRoughness: .12, normalMap: tx('coast_sand_rocks_02', 'n', 400), normalScale: new THREE.Vector2(.35, .35), envMapIntensity: 1.1 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uni.uTime;
    sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', [
      'vec3 mapN = texture2D(normalMap, vNormalMapUv + vec2(uTime * .012, uTime * .007)).xyz * 2.0 - 1.0;',
      'vec3 mapN2 = texture2D(normalMap, vNormalMapUv * 2.3 - vec2(uTime * .009, uTime * .015)).xyz * 2.0 - 1.0;',
      'mapN = normalize(vec3(mapN.xy + mapN2.xy, mapN.z));',
      'mapN.xy *= normalScale;',
      'normal = normalize(tbn * mapN);'].join('\n'));
  };
  const m = new THREE.Mesh(g, mat); m.position.y = SEA - .05; m.name = 'sea'; scene.add(m);
  return { mesh: m, uni };
}

export function buildSky(scene, renderer, mobile) {
  if (A.sky) { scene.background = A.sky; scene.backgroundIntensity = .95; scene.backgroundBlurriness = 0; }
  else scene.background = new THREE.Color(0xb9bcbd);
  scene.environment = A.env; scene.environmentIntensity = .9;
  scene.fog = new THREE.FogExp2(0xa9b2b8, .0032);
  const hemi = new THREE.HemisphereLight(0xd6e0ea, 0x4f5a3a, .75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf4f1ea, 2.1); sun.position.set(-40, 70, 30); sun.castShadow = true;
  const sc = sun.shadow.camera, R = mobile ? 24 : 34; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 220;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);
  return { hemi, sun };
}

function grassTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const bx = 4 + rnd() * 248, h = 120 + rnd() * 130, lean = (rnd() - .5) * 110, w = 1.2 + rnd() * 2.0;
    const l = 36 + rnd() * 18, sat = 30 + rnd() * 18, hue = 78 + rnd() * 22;
    const grd = x.createLinearGradient(0, 256, 0, 256 - h); grd.addColorStop(0, 'hsl(' + hue + ',' + sat + '%,' + (l * .5) + '%)'); grd.addColorStop(.5, 'hsl(' + hue + ',' + sat + '%,' + l + '%)'); grd.addColorStop(1, 'hsl(' + (hue + 6) + ',' + (sat * .8) + '%,' + (l + 14) + '%)');
    x.fillStyle = grd; x.beginPath(); x.moveTo(bx - w, 256); x.quadraticCurveTo(bx + lean * .3, 256 - h * .6, bx + lean, 256 - h); x.quadraticCurveTo(bx + lean * .3 + w * .4, 256 - h * .6, bx + w, 256); x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class Grass {
  constructor(scene, { perTile = 1500, tile = 22, mask = () => 1 } = {}) {
    this.tile = tile; this.per = perTile; this.mask = mask; this.tiles = [];
    const quads = [], W = .55, H = .32;
    for (let k = 0; k < 3; k++) { const p = new THREE.PlaneGeometry(W, H, 1, 2); p.translate(0, H / 2, 0); p.rotateY(k * Math.PI / 3); quads.push(p); }
    const pos = [], nrm = [], uv = [], idx = []; let off = 0;
    for (const q of quads) { const n = q.attributes.position.count; pos.push(...q.attributes.position.array); nrm.push(...q.attributes.normal.array); uv.push(...q.attributes.uv.array); for (const i of q.index.array) idx.push(i + off); off += n; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const na = g.attributes.normal; for (let i = 0; i < na.count; i++) na.setXYZ(i, na.getX(i) * .25, 1, na.getZ(i) * .25);
    this.uni = { uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ map: grassTexture(), alphaTest: .42, side: THREE.DoubleSide, roughness: .95 });
    mat.alphaToCoverage = true;
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.uni.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);\n float sway = sin(uTime * 1.6 + ip.x * .35 + ip.y * .22) * .6 + sin(uTime * 3.1 + ip.x * 1.3) * .25;\n float hh = uv.y * uv.y; transformed.x += sway * .09 * hh; transformed.z += sway * .05 * hh;');
    };
    for (let i = 0; i < 9; i++) {
      const im = new THREE.InstancedMesh(g, mat, perTile); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.receiveShadow = true;
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(perTile * 3), 3);
      scene.add(im); this.tiles.push({ im, tx: 1e9, tz: 1e9 });
    }
  }
  fill(t, tx_, tz_) {
    t.tx = tx_; t.tz = tz_; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    let seed = (tx_ * 73856093 ^ tz_ * 19349663) >>> 0 || 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let n = 0;
    for (let i = 0; i < this.per; i++) {
      const x = (tx_ + rnd()) * this.tile, z = (tz_ + rnd()) * this.tile, keep = rnd(), sc = .7 + rnd() * .8, rot = rnd() * 6.28, cv = rnd();
      const dens = this.mask(x, z); if (keep > dens) continue;
      p.set(x, heightAt(x, z) - .03, z); q.setFromAxisAngle(up, rot); s.set(sc, sc * (.8 + rnd() * .5), sc);
      m.compose(p, q, s); t.im.setMatrixAt(n, m);
      c.setHSL(.23 + cv * .04, .34 + cv * .12, .42 + cv * .16); t.im.setColorAt(n, c); n++;
    }
    t.im.count = n; t.im.instanceMatrix.needsUpdate = true; t.im.instanceColor.needsUpdate = true;
  }
  update(dt, pos) {
    this.uni.uTime.value += dt;
    const cx = Math.floor(pos.x / this.tile), cz = Math.floor(pos.z / this.tile), want = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.push([cx + i, cz + j]);
    const free = this.tiles.filter(t => !want.some(([a, b]) => a === t.tx && b === t.tz));
    for (const [a, b] of want) if (!this.tiles.some(t => t.tx === a && t.tz === b)) { const f = free.pop(); if (f) this.fill(f, a, b); }
  }
}
