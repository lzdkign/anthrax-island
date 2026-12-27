// Anthrax Island (Gruinard-inspired): rolling Highland terrain, 4-layer procedural blend,
// analytical North Atlantic ocean shader, sky/fog, and shimmer-free Highland grass.
import * as THREE from 'three';
import { tx, A } from './assets.js';

export const SEA = 0;
export const SITES = {
  dock:    { x: 0,   z: 96,  r: 9,  name: 'Dock',              pin: [.50, .81] },
  camp:    { x: -62, z: 44,  r: 11, name: 'Tent camp',         pin: [.215, .65] },
  ruins:   { x: -26, z: -2,  r: 13, name: 'Old ruins',         pin: [.36, .56] },
  bunker:  { x: 12,  z: -52, r: 12, name: 'Bunker entrance',   pin: [.565, .40] },
  charlie: { x: 66,  z: 24,  r: 15, name: 'Charlie bomb site', pin: [.745, .64] },
  facility:{ x: 52,  z: -30, r: 12, name: 'Facility ruins',    pin: [.71, .47] },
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
  const wob = 1 + .085 * Math.sin(a * 3 + .6) + .055 * Math.sin(a * 7 + 2.1) + .035 * Math.sin(a * 13 + .3) + .022 * Math.sin(a * 23 + .9);
  const rx = 132 * wob, rz = 100 * wob;
  return 1 - Math.hypot(x / rx, z / rz);
}

function rawHeight(x, z) {
  const d = inland(x, z);
  if (d < -.35) return -6;
  const land = smooth(d, -.02, .15);
  let h = -2.4 + land * 4.8;
  // rolling Highland ridges, headlands, and peat hollows
  const hills = fbm(x * .013 + 3, z * .013 + 7, 4) - .48;
  const ridge = Math.exp(-(((x + 12) / 68) ** 2 + ((z + 56) / 36) ** 2)) * 16.5;
  const nwCrag = Math.exp(-(((x + 76) / 34) ** 2 + ((z + 44) / 30) ** 2)) * 11.5;
  const east = Math.exp(-(((x - 84) / 38) ** 2 + ((z + 12) / 42) ** 2)) * 8.5;
  const west = Math.exp(-(((x + 88) / 36) ** 2 + ((z - 8) / 38) ** 2)) * 6.5;
  const hollow = Math.exp(-(((x - 14) / 32) ** 2 + ((z - 28) / 28) ** 2)) * -2.0;
  // steeper coastal headlands away from the south dock cove
  const dockCove = Math.exp(-(((x) / 34) ** 2 + ((z - 94) / 28) ** 2));
  const bluff = smooth(d, .01, .11) * (1 - dockCove) * (1.8 + fbm(x * .035, z * .035, 3) * 2.2);
  h += land * (hills * 11.5 + ridge + nwCrag + east + west + hollow + 1.4) + bluff;
  h += land * (fbm(x * .065, z * .065, 3) - .5) * 1.45;
  if (d < .06) h += (fbm(x * .055 + 9, z * .055, 2) - .5) * 1.1 * (1 - land);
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

// Procedural 512px stratified grey Highland rock with subtle pale lichen (no green camouflage)
function highlandRockTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const ctx = cv.getContext('2d');
  let sd = 41; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  ctx.fillStyle = '#5e6163'; ctx.fillRect(0, 0, 512, 512);
  // horizontal metamorphic strata bands
  for (let y = 0; y < 512; y += 6) {
    const shade = 74 + Math.sin(y * .09) * 14 + (r() - .5) * 18;
    ctx.fillStyle = `rgb(${shade | 0},${(shade + 2) | 0},${(shade + 5) | 0})`;
    ctx.fillRect(0, y, 512, 7);
  }
  // fractures and crevices
  for (let i = 0; i < 420; i++) {
    const x = r() * 512, y = r() * 512, w = 18 + r() * 75, h = 2 + r() * 6;
    ctx.fillStyle = r() < .55 ? 'rgba(28,30,33,.42)' : 'rgba(130,134,136,.24)';
    ctx.fillRect(x, y, w, h);
  }
  // subtle pale grey-sage coastal lichen patches
  for (let i = 0; i < 160; i++) {
    const x = r() * 512, y = r() * 512, rad = 4 + r() * 14;
    ctx.fillStyle = r() < .7 ? 'rgba(148,154,136,.18)' : 'rgba(162,150,118,.15)';
    ctx.beginPath(); ctx.ellipse(x, y, rad, rad * (.5 + r() * .6), r() * 3, 0, 7); ctx.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

// Procedural 512px reddish-grey Scottish coastal cobble/pebble band
function coastalCobbleTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const ctx = cv.getContext('2d');
  let sd = 89; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  ctx.fillStyle = '#584e48'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    const x = r() * 512, y = r() * 512, rx = 3 + r() * 10, ry = rx * (.55 + r() * .45);
    const kind = r();
    let col;
    if (kind < .36) col = `hsl(${16 + r() * 14},${16 + r() * 14}%,${28 + r() * 18}%)`; // Torridonian reddish-brown sandstone cobble
    else if (kind < .78) col = `hsl(${205 + r() * 20},${6 + r() * 8}%,${30 + r() * 22}%)`; // cold grey slate cobble
    else col = `hsl(${32 + r() * 10},${14 + r() * 10}%,${42 + r() * 16}%)`; // buff granite pebble
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, r() * 3.14, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,14,.32)'; ctx.lineWidth = .9; ctx.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

// Procedural 512px brown-tan Highland moorland / bracken / peat ground
function moorlandTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const ctx = cv.getContext('2d');
  let sd = 131; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  ctx.fillStyle = '#5d4d34'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const x = r() * 512, y = r() * 512, rad = 3 + r() * 18;
    const pick = r();
    if (pick < .4) ctx.fillStyle = `hsla(${30 + r() * 14},${26 + r() * 16}%,${26 + r() * 14}%,.45)`; // peat brown
    else if (pick < .75) ctx.fillStyle = `hsla(${38 + r() * 16},${28 + r() * 14}%,${34 + r() * 14}%,.4)`; // dry bracken tan
    else ctx.fillStyle = `hsla(${68 + r() * 18},${22 + r() * 12}%,${26 + r() * 12}%,.38)`; // olive moss
    ctx.beginPath(); ctx.ellipse(x, y, rad, rad * (.5 + r() * .6), r() * 3.14, 0, 7); ctx.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function buildTerrain(scene) {
  const S = 330, N = 260, g = new THREE.PlaneGeometry(S, S * .78, N, Math.round(N * .78)); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, n = pos.count;
  const grassC = new Float32Array(n * 2), rockC = new Float32Array(n * 2), sandC = new Float32Array(n * 2);
  const wRock = new Float32Array(n), wSand = new Float32Array(n), wMoor = new Float32Array(n), tint = new Float32Array(n * 3);
  const c = new THREE.Color(), earth = new THREE.Color(.52, .45, .36), hollowC = new THREE.Color(.38, .41, .28);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = heightAt(x, z); pos.setY(i, h);
    grassC.set([x / 6.5, z / 6.5], i * 2); rockC.set([x / 8.5, z / 8.5], i * 2); sandC.set([x / 5.5, z / 5.5], i * 2);
    const d = inland(x, z);
    const hx1 = heightAt(x + 1, z), hx0 = heightAt(x - 1, z), hz1 = heightAt(x, z + 1), hz0 = heightAt(x, z - 1);
    const slope = Math.hypot(hx1 - hx0, hz1 - hz0) / 2;
    const avgH = (hx1 + hx0 + hz1 + hz0) * .25;
    const concavity = THREE.MathUtils.clamp((avgH - h) * 2.5, 0, 1);

    // 4-layer weights: olive grass (base), brown-tan moorland, grey stratified rock, reddish-grey cobble waterline
    let rock = smooth(slope, .36, .78) * .95 + smooth(h, 12.5, 18.5) * .65;
    rock = Math.max(rock, (1 - smooth(d, .0, .08)) * smooth(fbm(x * .032, z * .032, 3), .38, .64) * .85);
    const cobble = 1 - smooth(h, .35, 2.05);
    const moorNoise = fbm(x * .022 + 11, z * .022 + 5, 3);
    const brackenNoise = fbm(x * .045 + 31, z * .045 + 19, 3);
    let moor = smooth(moorNoise, .42, .68) * .82 + smooth(brackenNoise, .55, .78) * .35;
    moor *= (1 - cobble) * (1 - Math.min(1, rock) * .75);
    const pd = pathDist(x, z);
    const path = (1 - smooth(pd, 1.0, 2.2)) * .85;

    wRock[i] = Math.min(1, rock) * (1 - cobble * .65);
    wSand[i] = Math.min(1, cobble);
    wMoor[i] = Math.min(1, moor + path * .45);

    // Low-frequency Highland colour breakup + darker damp hollows
    const macro = .72 + fbm(x * .018 + 20, z * .018 + 9, 3) * .34;
    const micro = .90 + fbm(x * .085 + 3, z * .085 + 41, 2) * .18;
    c.setRGB(macro * micro * .86, macro * micro * .90, macro * micro * .74);
    const olive = smooth(fbm(x * .015 + 70, z * .015 + 3, 3), .38, .72);
    c.lerp(new THREE.Color(.62, .66, .44), olive * .38 * (1 - cobble) * (1 - wRock[i]));
    // Subtle muted heather-brown tint in high moorland patches (never magenta!)
    const heathTint = smooth(fbm(x * .038 + 40, z * .038 + 17, 3), .58, .76);
    c.lerp(new THREE.Color(.54, .47, .48), heathTint * .28 * (1 - cobble) * (1 - wRock[i]));
    if (concavity > .05) c.lerp(hollowC, concavity * .35 * (1 - cobble));
    // Wet darkening in wave-wash zone and submerged seabed
    const wet = (1 - smooth(h, .15, 1.35)) * smooth(h, -1.8, .35);
    c.multiplyScalar(1 - wet * .42);
    if (h < .05) c.lerp(new THREE.Color(.32, .34, .30), smooth(-h, 0, 1.6) * .45);
    if (path > 0) c.lerp(earth, path * (1 - cobble * .3));
    // Keep stratified grey rock neutral-cool, never green-tinted
    if (wRock[i] > .1) c.lerp(new THREE.Color(.92, .93, .95), wRock[i] * .85);
    tint.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('uv1', new THREE.BufferAttribute(grassC, 2));
  g.setAttribute('aRockUv', new THREE.BufferAttribute(rockC, 2));
  g.setAttribute('aSandUv', new THREE.BufferAttribute(sandC, 2));
  g.setAttribute('aRock', new THREE.BufferAttribute(wRock, 1));
  g.setAttribute('aSand', new THREE.BufferAttribute(wSand, 1));
  g.setAttribute('aMoor', new THREE.BufferAttribute(wMoor, 1));
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  g.computeVertexNormals();

  const rockTex = highlandRockTex(), rockN = tx('rocky_terrain_02', 'n');
  const cobbleTex = coastalCobbleTex(), cobbleN = tx('coast_sand_rocks_02', 'n');
  const moorTex = moorlandTex();
  const mat = new THREE.MeshStandardMaterial({ map: tx('island_grass', 'c'), normalMap: tx('island_grass', 'n'), roughness: .94, vertexColors: true, color: 0xffffff });
  mat.onBeforeCompile = sh => {
    sh.uniforms.tRock = { value: rockTex }; sh.uniforms.tSand = { value: cobbleTex }; sh.uniforms.tMoor = { value: moorTex };
    sh.uniforms.tRockN = { value: rockN }; sh.uniforms.tSandN = { value: cobbleN };
    sh.vertexShader = 'attribute vec2 aRockUv; attribute vec2 aSandUv; attribute float aRock; attribute float aSand; attribute float aMoor;\nvarying vec2 vRockUv; varying vec2 vSandUv; varying float vRock; varying float vSand; varying float vMoor;\n' +
      sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vRockUv = aRockUv; vSandUv = aSandUv; vRock = aRock; vSand = aSand; vMoor = aMoor;');
    sh.fragmentShader = 'uniform sampler2D tRock; uniform sampler2D tSand; uniform sampler2D tMoor; uniform sampler2D tRockN; uniform sampler2D tSandN;\nvarying vec2 vRockUv; varying vec2 vSandUv; varying float vRock; varying float vSand; varying float vMoor;\n' +
      sh.fragmentShader
        .replace('#include <map_fragment>', [
          'vec4 sampledDiffuseColor = texture2D(map, vMapUv);',
          'vec4 moorC = texture2D(tMoor, vMapUv * 0.72);',
          'vec4 rockC = texture2D(tRock, vRockUv);',
          'vec4 sandC = texture2D(tSand, vSandUv);',
          'sampledDiffuseColor = mix(sampledDiffuseColor, moorC, vMoor);',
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
  // Real North Atlantic ocean shader: multi-directional damped Gerstner swells, analytical
  // multi-scale capillary wave normals (zero brushed streaks), Schlick Fresnel sky reflection,
  // translucent turquoise shallows over visible seabed, sparse offshore whitecaps, organic irregular surf.
  const N = 280, S = 3000, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
  {
    const pos = g.attributes.position;
    const warp = v => Math.sign(v) * Math.pow(Math.abs(v) / (S / 2), 2.15) * (S / 2);
    for (let i = 0; i < pos.count; i++) { pos.setX(i, warp(pos.getX(i))); pos.setZ(i, warp(pos.getZ(i))); }
  }
  const TS = 512, EXT = 190;
  const data = new Uint8Array(TS * TS * 4);
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const x = (i / (TS - 1) * 2 - 1) * EXT, z = (j / (TS - 1) * 2 - 1) * EXT;
    const d = inland(x, z), h = heightAt(x, z);
    const k = (j * TS + i) * 4;
    data[k] = Math.round(THREE.MathUtils.clamp(d * 2.5 + .5, 0, 1) * 255);
    data[k + 1] = Math.round(THREE.MathUtils.clamp((h + 6) / 30, 0, 1) * 255);
    data[k + 2] = 0; data[k + 3] = 255;
  }
  const shoreTex = new THREE.DataTexture(data, TS, TS, THREE.RGBAFormat); shoreTex.magFilter = shoreTex.minFilter = THREE.LinearFilter; shoreTex.needsUpdate = true;
  const uni = {
    uTime: { value: 0 }, uShore: { value: shoreTex }, uExt: { value: EXT },
    uSunDir: { value: new THREE.Vector3(-40, 70, 30).normalize() }, uSunCol: { value: new THREE.Color(0xfff4e0) },
    uZen: { value: new THREE.Color(0x6e8ea8) }, uHor: { value: new THREE.Color(0xc5d0d8) },
    uNight: { value: 0 }, uDeep: { value: new THREE.Color(0x0b2330) }, uShallow: { value: new THREE.Color(0x286f73) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    transparent: true,
    depthWrite: true,
    vertexShader: [
      'uniform float uTime, uExt; uniform sampler2D uShore;',
      'varying vec3 vW; varying vec3 vN; varying float vCrest;',
      '#include <fog_pars_vertex>',
      'vec3 gerst(vec2 p, vec2 d, float steep, float wl, float t, inout vec3 n){',
      '  float k = 6.28318 / wl; float c = sqrt(9.8 / k) * 0.55; float f = k * (dot(d, p) - c * t); float a = steep / k;',
      '  n.x -= d.x * steep * cos(f); n.z -= d.y * steep * cos(f); n.y -= steep * sin(f) * 0.35;',
      '  return vec3(d.x * a * cos(f) * 0.45, a * sin(f), d.y * a * cos(f) * 0.45); }',
      'void main(){',
      '  vec3 p = position; vec2 xz = p.xz; vec3 n = vec3(0.0, 1.0, 0.0); vec3 disp = vec3(0.0);',
      '  vec2 suv = xz / (2.0 * uExt) + 0.5;',
      '  float inb = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);',
      '  float th = texture2D(uShore, clamp(suv, 0.0, 1.0)).g * 30.0 - 6.0;',
      '  float shoreDamp = mix(1.0, smoothstep(0.0, 1.8, -th), inb);',
      '  float distFade = 1.0 - smoothstep(260.0, 950.0, length(xz));',
      '  float amp = distFade * (0.28 + 0.72 * shoreDamp);',
      '  disp += gerst(xz, normalize(vec2(0.84, 0.54)), 0.065 * amp, 28.0, uTime, n);',
      '  disp += gerst(xz, normalize(vec2(-0.38, 0.92)), 0.055 * amp, 16.5, uTime * 1.07, n);',
      '  disp += gerst(xz, normalize(vec2(0.91, -0.41)), 0.042 * amp, 9.8, uTime * 1.15, n);',
      '  disp += gerst(xz, normalize(vec2(-0.74, -0.67)), 0.030 * amp, 5.6, uTime * 1.24, n);',
      '  vCrest = disp.y;',
      '  p += disp;',
      '  vN = normalize(n);',
      '  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;',
      '  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;',
      '  #include <fog_vertex>',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float uTime, uExt, uNight; uniform sampler2D uShore; uniform vec3 uSunDir, uSunCol, uZen, uHor, uDeep, uShallow;',
      '#include <fog_pars_fragment>',
      'varying vec3 vW; varying vec3 vN; varying float vCrest;',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }',
      'float fbm(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.05 + vec2(1.7, 9.2); a *= .5; } return s; }',
      '// analytical derivative of a directional wave packet (clean crisp Atlantic chop, zero brushed streaks)',
      'vec2 waveGrad(vec2 p, vec2 dir, float wl, float amp, float spd, float t){',
      '  float k = 6.28318 / wl; float ph = k * dot(dir, p) - spd * t;',
      '  return dir * (amp * k * cos(ph));',
      '}',
      'void main(){',
      '  vec2 suv = vW.xz / (2.0 * uExt) + 0.5;',
      '  float inb = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);',
      '  vec4 sm = texture2D(uShore, clamp(suv, 0.0, 1.0));',
      '  float th = sm.g * 30.0 - 6.0;',
      '  float waterDepth = mix(8.0, -th, inb);',
      '  if (inb > 0.5 && waterDepth < -0.18) discard;',
      '  float depthN = clamp(waterDepth / 3.8, 0.0, 1.0);',
      '  vec2 p = vW.xz;',
      '  float camD = length(cameraPosition - vW);',
      '  float detailFade = 1.0 - smoothstep(140.0, 620.0, camD);',
      '  // 6 non-axis-aligned analytical wave octaves',
      '  vec2 grad = vec2(0.0);',
      '  grad += waveGrad(p, normalize(vec2( 0.86,  0.51)), 11.0, 0.055, 1.25, uTime);',
      '  grad += waveGrad(p, normalize(vec2(-0.42,  0.91)),  6.4, 0.036, 1.65, uTime);',
      '  grad += waveGrad(p, normalize(vec2( 0.93, -0.36)),  3.7, 0.022, 2.15, uTime);',
      '  grad += waveGrad(p, normalize(vec2(-0.78, -0.62)),  2.1, 0.013 * detailFade, 2.75, uTime);',
      '  grad += waveGrad(p, normalize(vec2( 0.24,  0.97)),  1.15, 0.0075 * detailFade, 3.4, uTime);',
      '  grad += waveGrad(p, normalize(vec2(-0.96,  0.28)),  0.62, 0.0042 * detailFade, 4.1, uTime);',
      '  // subtle organic domain perturbation so swells never form straight grid lines',
      '  float warp = fbm(p * 0.08 + uTime * 0.03) - 0.5;',
      '  grad += waveGrad(p + warp * 1.6, normalize(vec2(0.58, -0.81)), 4.6, 0.018, 1.9, uTime);',
      '  vec3 n = normalize(vec3(vN.x - grad.x, vN.y, vN.z - grad.y));',
      '  vec3 V = normalize(cameraPosition - vW);',
      '  float ndotv = max(dot(n, V), 0.0);',
      '  float fres = 0.03 + 0.97 * pow(1.0 - ndotv, 4.8);',
      '  vec3 R = reflect(-V, n);',
      '  vec3 sky = mix(uHor, uZen, clamp(pow(max(R.y, 0.0), 0.65) * 1.2, 0.0, 1.0));',
      '  // North Atlantic body color: translucent turquoise-slate shallows -> cold deep Atlantic blue-slate',
      '  vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 0.72, depthN));',
      '  // subtle subsurface teal scatter on backlit wave crests',
      '  float sss = smoothstep(0.05, 0.24, vCrest) * pow(max(dot(V, -uSunDir + n * 0.45), 0.0), 2.5);',
      '  body += vec3(0.06, 0.16, 0.15) * sss * (1.0 - uNight * 0.8);',
      '  vec3 col = mix(body, sky, clamp(fres * 0.88 + 0.05, 0.0, 0.94));',
      '  // crisp sun specular breakup',
      '  vec3 H = normalize(V + uSunDir);',
      '  float nh = max(dot(n, H), 0.0);',
      '  float spec = pow(nh, 360.0) * 2.6 + pow(nh, 54.0) * 0.14;',
      '  col += uSunCol * spec * (1.0 - uNight * 0.68);',
      '  // sparse broken offshore whitecaps on steep wave crests only',
      '  float steep = length(grad);',
      '  float capNoise = fbm(p * 0.48 + vec2(uTime * 0.18, -uTime * 0.12));',
      '  float wc = smoothstep(0.24, 0.42, steep + vCrest * 0.65) * smoothstep(0.56, 0.76, capNoise) * smoothstep(0.35, 0.9, depthN);',
      '  // organic, irregular coastal surf (varies by shoreline noise & advancing wave phase - zero uniform sticker ring)',
      '  float coastNoise = fbm(p * 0.065 + vec2(3.1, 7.4));',
      '  float bandW = mix(0.22, 1.05, coastNoise);',
      '  float waveRun = sin(uTime * 1.15 - waterDepth * 3.8 + coastNoise * 6.0) * 0.5 + 0.5;',
      '  float surfZone = inb * (1.0 - smoothstep(0.0, bandW, waterDepth)) * smoothstep(-0.14, 0.06, waterDepth);',
      '  float lace = fbm(p * 0.68 + vec2(uTime * 0.12, -uTime * 0.09));',
      '  float edgeLine = inb * smoothstep(0.28, 0.0, abs(waterDepth - (0.08 + waveRun * bandW * 0.55))) * smoothstep(0.42, 0.72, lace);',
      '  float sf = (surfZone * smoothstep(0.46, 0.76, lace + waveRun * 0.22) * 0.62 + edgeLine * 0.55) * smoothstep(0.18, 0.68, coastNoise + 0.22);',
      '  float foam = clamp(wc * 0.55 + sf * 0.85, 0.0, 0.9);',
      '  vec3 foamCol = mix(vec3(0.88, 0.92, 0.93), vec3(0.42, 0.48, 0.58), uNight);',
      '  col = mix(col, foamCol, foam);',
      '  col *= mix(1.0, 0.34, uNight);',
      '  // translucent feather right at the cobble waterline so seabed shows through smoothly',
      '  float alpha = mix(1.0, clamp(smoothstep(-0.12, 0.42, waterDepth) + foam * 0.7, 0.0, 1.0), inb);',
      '  gl_FragColor = vec4(col, alpha);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '  #include <fog_fragment>',
      '}',
    ].join('\n'),
    fog: true,
  });
  for (const k in uni) mat.uniforms[k] = uni[k];
  const m = new THREE.Mesh(g, mat); m.position.y = SEA; m.name = 'sea'; scene.add(m);
  return { mesh: m, uni };
}

export function buildSky(scene, renderer, mobile) {
  if (A.sky) { scene.background = A.sky; scene.backgroundIntensity = .95; scene.backgroundBlurriness = 0; }
  else scene.background = new THREE.Color(0xb9bcbd);
  scene.environment = A.env; scene.environmentIntensity = .9;
  scene.fog = new THREE.FogExp2(0xa9b2b8, .0028);
  const hemi = new THREE.HemisphereLight(0xd6e0ea, 0x4f5a3a, .78); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf4f1ea, 2.1); sun.position.set(-40, 70, 30); sun.castShadow = true;
  const sc = sun.shadow.camera, R = mobile ? 24 : 34; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 220;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);
  return { hemi, sun };
}

// Soft, tapered, gently curved Highland grass clump texture (mixed olive greens & dry tans, zero harsh outlines)
function grassTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
  x.clearRect(0, 0, 256, 256);
  let seed = 19; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 82; i++) {
    const bx = 26 + rnd() * 204;
    const edgeFade = 1 - Math.abs(bx - 128) / 118;
    const h = (85 + rnd() * 145) * (.55 + edgeFade * .45);
    const lean = (bx - 128) * .45 + (rnd() - .5) * 68;
    const w = 3.2 + rnd() * 3.8;
    const dry = rnd() < .26;
    const hue = dry ? 44 + rnd() * 16 : 74 + rnd() * 20;
    const sat = dry ? 24 + rnd() * 14 : 22 + rnd() * 16;
    const l = dry ? 38 + rnd() * 14 : 30 + rnd() * 14;
    const grd = x.createLinearGradient(0, 256, 0, 256 - h);
    grd.addColorStop(0, `hsl(${hue},${sat}%,${l * .72}%)`);
    grd.addColorStop(.55, `hsl(${hue + 2},${sat}%,${l}%)`);
    grd.addColorStop(1, `hsl(${hue + 6},${sat * .85}%,${l + 12}%)`);
    x.fillStyle = grd;
    x.beginPath();
    x.moveTo(bx - w, 256);
    x.quadraticCurveTo(bx + lean * .35 - w * .35, 256 - h * .58, bx + lean, 256 - h);
    x.quadraticCurveTo(bx + lean * .35 + w * .35, 256 - h * .58, bx + w, 256);
    x.closePath();
    x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Grass {
  constructor(scene, { perTile = 1200, tile = 22, mask = () => 1 } = {}) {
    this.tile = tile; this.per = perTile; this.mask = mask; this.tiles = [];
    const quads = [], W = .72, H = .34;
    for (let k = 0; k < 3; k++) {
      const p = new THREE.PlaneGeometry(W, H, 1, 2);
      // gentle outward bow so grass tufts feel soft and organic from any angle
      const pa = p.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const y = pa.getY(i) + H / 2;
        pa.setY(i, y);
        pa.setZ(i, (y / H) * (y / H) * .09);
      }
      p.rotateY(k * Math.PI / 3);
      quads.push(p);
    }
    const pos = [], nrm = [], uv = [], idx = []; let off = 0;
    for (const q of quads) { const n = q.attributes.position.count; pos.push(...q.attributes.position.array); nrm.push(...q.attributes.normal.array); uv.push(...q.attributes.uv.array); for (const i of q.index.array) idx.push(i + off); off += n; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    // Upward-facing smooth normals prevent harsh dark blade-card shading flicker between frames
    const na = g.attributes.normal; for (let i = 0; i < na.count; i++) na.setXYZ(i, 0, 1, 0);
    this.uni = { uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ map: grassTexture(), alphaTest: .28, side: THREE.DoubleSide, roughness: .96, metalness: 0 });
    mat.alphaToCoverage = false; // disable stipple A2C so consecutive frames have zero grass shimmer
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.uni.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);\n float sway = sin(uTime * 1.15 + ip.x * .25 + ip.y * .18) * .55 + sin(uTime * 2.0 + ip.x * .7) * .2;\n float hh = uv.y * uv.y; transformed.x += sway * .055 * hh; transformed.z += sway * .03 * hh;');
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
      const x = (tx_ + rnd()) * this.tile, z = (tz_ + rnd()) * this.tile, keep = rnd(), sc = .72 + rnd() * .68, rot = rnd() * 6.28, cv = rnd();
      const dens = this.mask(x, z); if (keep > dens) continue;
      p.set(x, heightAt(x, z) - .04, z); q.setFromAxisAngle(up, rot); s.set(sc, sc * (.72 + rnd() * .42), sc);
      m.compose(p, q, s); t.im.setMatrixAt(n, m);
      // Soft olive & dry-moor palette blended seamlessly into the terrain
      c.setHSL(.17 + cv * .06, .18 + cv * .10, .36 + cv * .14); t.im.setColorAt(n, c); n++;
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
