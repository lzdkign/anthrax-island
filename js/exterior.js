// Exterior nature pass: wind-swept Scots pines, gorse & heather scrub, shoreline surf foam,
// distant mainland mountains. All procedural (canvas textures + custom geometry), mobile friendly.
import * as THREE from 'three';
import { heightAt, inland, pathDist, SITES, solids } from './island.js';

let seed = 20261226; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

// ---------------- canvas textures ----------------
function canvasTex(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function barkTextures() {
  const map = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#5a3a2a'; x.fillRect(0, 0, w, h);
    // Scots pine bark: orange-red plates high up, grey-brown fissured plates lower; vertical plate pattern
    for (let i = 0; i < 520; i++) {
      const px = rnd() * w, py = rnd() * h, pw = 10 + rnd() * 26, ph = 18 + rnd() * 60;
      const top = 1 - py / h;
      const hue = 14 + rnd() * 12 + top * 6, sat = 28 + rnd() * 22 - (1 - top) * 10, l = 22 + rnd() * 20 + top * 8;
      x.fillStyle = 'hsl(' + hue + ',' + sat + '%,' + l + '%)';
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + pw * .9, py + ph * .1); x.lineTo(px + pw, py + ph * .8); x.lineTo(px + pw * .2, py + ph); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(20,12,8,.55)'; x.lineWidth = 1.5; x.stroke();
    }
    for (let i = 0; i < 90; i++) { x.strokeStyle = 'rgba(15,8,5,' + (.3 + rnd() * .4) + ')'; x.lineWidth = 1 + rnd() * 3; const px = rnd() * w; x.beginPath(); x.moveTo(px, 0); for (let y = 0; y <= h; y += 32) x.lineTo(px + Math.sin(y * .05 + px) * 6, y); x.stroke(); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}
function needleTexture(kind = 'pine') {
  return canvasTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    if (kind === 'pine') {
      // clusters of paired needles radiating from twig tips, dense in the middle, ragged edge
      for (let c = 0; c < 46; c++) {
        const cx = 40 + rnd() * 176, cy = 50 + rnd() * 170;
        const d = Math.hypot(cx - 128, cy - 135) / 120; if (d > .55 && rnd() < d - .3) continue;
        const base = rnd() * 6.28;
        for (let n = 0; n < 34; n++) {
          const a = base + (rnd() - .5) * 2.4, L = 12 + rnd() * 22;
          const hue = 95 + rnd() * 30, sat = 25 + rnd() * 25, l = 14 + rnd() * 20;
          x.strokeStyle = 'hsl(' + hue + ',' + sat + '%,' + l + '%)'; x.lineWidth = 1.3 + rnd() * 1.1;
          x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke();
        }
      }
      // fill core so clusters read as solid masses
      x.globalCompositeOperation = 'destination-over';
      for (let c = 0; c < 30; c++) { const cx = 60 + rnd() * 136, cy = 70 + rnd() * 140; x.fillStyle = 'hsla(' + (100 + rnd() * 20) + ',30%,' + (10 + rnd() * 8) + '%,.9)'; x.beginPath(); x.ellipse(cx, cy, 18 + rnd() * 16, 12 + rnd() * 12, rnd() * 3, 0, 7); x.fill(); }
    } else if (kind === 'gorse') {
      for (let c = 0; c < 900; c++) {
        const cx = rnd() * w, cy = rnd() * h; const d = Math.hypot((cx - 128) / 120, (cy - 140) / 120); if (d > 1 || (d > .75 && rnd() < .6)) continue;
        const a = rnd() * 6.28, L = 4 + rnd() * 9;
        x.strokeStyle = 'hsl(' + (85 + rnd() * 30) + ',' + (30 + rnd() * 20) + '%,' + (12 + rnd() * 16) + '%)'; x.lineWidth = 1.4;
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke();
      }
      for (let c = 0; c < 70; c++) { const cx = 30 + rnd() * 196, cy = 40 + rnd() * 180; const d = Math.hypot((cx - 128) / 120, (cy - 140) / 120); if (d > .9) continue; x.fillStyle = 'hsl(' + (48 + rnd() * 6) + ',90%,' + (45 + rnd() * 10) + '%)'; x.beginPath(); x.ellipse(cx, cy, 3.2, 2.2, rnd() * 3, 0, 7); x.fill(); }
    } else { // heather: wiry stems with tiny purple-pink bells
      for (let c = 0; c < 260; c++) {
        const bx = rnd() * w, by = h; const tx = bx + (rnd() - .5) * 80, ty = 30 + rnd() * 120;
        const d = Math.hypot((bx - 128) / 125, (by - 250) / 240); if (d > 1.05) continue;
        x.strokeStyle = 'hsl(' + (30 + rnd() * 30) + ',25%,' + (18 + rnd() * 12) + '%)'; x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + (tx - bx) * .3, (by + ty) / 2, tx, ty); x.stroke();
        for (let k = 0; k < 7; k++) { const t = .35 + k * .09; const px = bx + (tx - bx) * t, py = by + (ty - by) * t; x.fillStyle = rnd() < .25 ? 'hsl(300,25%,55%)' : 'hsl(' + (315 + rnd() * 15) + ',' + (35 + rnd() * 20) + '%,' + (38 + rnd() * 16) + '%)'; x.beginPath(); x.arc(px + (rnd() - .5) * 5, py, 1.8 + rnd() * 1.2, 0, 7); x.fill(); }
        x.fillStyle = 'hsl(95,25%,25%)'; for (let k = 0; k < 4; k++) { x.fillRect(bx + (tx - bx) * .2 + (rnd() - .5) * 6, by - 20 - rnd() * 60, 2, 3); }
      }
    }
  });
}

// ---------------- geometry helpers ----------------
function merge(list) {
  const pos = [], nrm = [], uv = [], idx = []; let off = 0;
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array); else uv.push(...new Array(g.attributes.position.count * 2).fill(0));
    off += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
// tapered tube along a polyline
function branchTube(points, r0, r1, seg = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, Math.max(3, points.length * 2), 1, seg, false);
  const pos = g.attributes.position, n = pos.count, rings = Math.max(3, points.length * 2) + 1, per = seg + 1;
  const c = new THREE.Vector3();
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1); curve.getPointAt(t, c); const r = r0 + (r1 - r0) * Math.pow(t, .8);
    for (let j = 0; j < per; j++) { const k = i * per + j; const v = new THREE.Vector3().fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return g;
}
function foliageCard(cx, cy, cz, w, h, yaw, tilt, roll = 0) {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  g.rotateX(tilt); g.rotateZ(roll); g.rotateY(yaw); g.translate(cx, cy, cz); return g;
}

// ---------------- Scots pine ----------------
// returns { wood, leaves } geometries in tree space, height ~H
function scotsPine(variant = 0) {
  const wood = [], leaves = [];
  const H = [7.5, 9.0, 6.2][variant % 3];
  const lean = [.10, -.06, .16][variant % 3];
  const windDir = .7 + variant;
  // trunk with root flare
  const tp = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; tp.push([Math.sin(t * 2.2 + variant) * .25 * t + lean * t * t * H * .5, t * H * .92, Math.cos(t * 1.7) * .15 * t]); }
  wood.push(branchTube(tp, .30, .07, 9));
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + variant; wood.push(branchTube([[0, .5, 0], [Math.cos(a) * .35, .12, Math.sin(a) * .35], [Math.cos(a) * .75, -.05, Math.sin(a) * .75]], .14, .03, 5)); }
  const trunkAt = t => new THREE.Vector3(Math.sin(t * 2.2 + variant) * .25 * t + lean * t * t * H * .5, t * H * .92, Math.cos(t * 1.7) * .15 * t);
  // whorls of branches, crown starts ~40% up, flat-topped irregular
  const levels = 6;
  for (let L = 0; L < levels; L++) {
    const t = .40 + (L / (levels - 1)) * .58;
    const base = trunkAt(t);
    const nb = L > 3 ? 3 : 4;
    const reach = (1 - (L / levels) * .72) * H * .36;
    for (let b = 0; b < nb; b++) {
      const a = b / nb * 6.28 + L * 1.1 + variant * .8 + rr(-.3, .3);
      const wx = Math.cos(windDir) * .35 * (1 - t), wz = Math.sin(windDir) * .35 * (1 - t); // wind-swept lean
      const len = reach * rr(.75, 1.15);
      const droop = L < 2 ? -.12 : .18;
      const mid = [base.x + Math.cos(a) * len * .5 + wx, base.y + droop * len * .3, base.z + Math.sin(a) * len * .5 + wz];
      const end = [base.x + Math.cos(a) * len + wx * 1.6, base.y + droop * len + .25, base.z + Math.sin(a) * len + wz * 1.6];
      wood.push(branchTube([[base.x, base.y, base.z], mid, end], .09 * (1 - L * .1) + .02, .02, 5));
      // needle pads: flattened clusters of cards around the branch end and middle
      const pads = [[end, 1], [mid, .7]];
      for (const [p, s] of pads) {
        const cw = (1.5 + rr(0, .6)) * s * (H / 8), ch = (.9 + rr(0, .3)) * s * (H / 8);
        for (let k = 0; k < 3; k++) leaves.push(foliageCard(p[0] + rr(-.2, .2), p[1] + rr(-.05, .25) + k * .12, p[2] + rr(-.2, .2), cw, ch, a + k * 1.05 + rr(-.3, .3), rr(-.35, .15), rr(-.2, .2)));
        leaves.push(foliageCard(p[0], p[1] + .1, p[2], cw * .95, ch * .9, a + .5, -Math.PI / 2 + rr(-.2, .2)));
      }
    }
  }
  // crown top
  const top = trunkAt(1.0);
  for (let k = 0; k < 5; k++) leaves.push(foliageCard(top.x + rr(-.4, .4), top.y + rr(-.2, .5), top.z + rr(-.4, .4), 1.9, 1.1, k * 1.25, rr(-.4, -.1)));
  for (let k = 0; k < 2; k++) leaves.push(foliageCard(top.x, top.y + .2, top.z, 2.0, 1.6, k * 1.57, -Math.PI / 2));
  return { wood: merge(wood), leaves: merge(leaves), H };
}

const WIND = { uTime: { value: 0 } };
function windify(mat, amp, freq = 1.0) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
      '#include <begin_vertex>',
      '#ifdef USE_INSTANCING',
      ' vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);',
      '#else',
      ' vec2 ip = vec2(0.0);',
      '#endif',
      ' float gust = sin(uTime * ' + freq.toFixed(2) + ' + ip.x * .11 + ip.y * .07) * .6 + sin(uTime * ' + (freq * 2.7).toFixed(2) + ' + ip.x * .5 + position.y * .8) * .4;',
      ' float hw = clamp(position.y / 6.0, 0.0, 1.4);',
      ' transformed.x += gust * ' + amp.toFixed(3) + ' * hw; transformed.z += gust * ' + (amp * .55).toFixed(3) + ' * hw;',
    ].join('\n'));
  };
  return mat;
}

function placeable(x, z, { minH = 2.0, path = 3.0, site = 1.0 } = {}) {
  const h = heightAt(x, z); if (h < minH || inland(x, z) < .05) return false;
  if (pathDist(x, z) < path) return false;
  for (const [id, s] of Object.entries(SITES)) { const zz = id === 'bunker' ? s.z + 2 : s.z; if (Math.hypot(x - s.x, z - zz) < s.r * site + 2) return false; }
  return true;
}

export function buildNature(scene, { mobile = false } = {}) {
  const bark = barkTextures();
  const woodMat = new THREE.MeshStandardMaterial({ map: bark, roughness: .95 });
  const pineTex = needleTexture('pine');
  const leafMat = windify(new THREE.MeshStandardMaterial({ map: pineTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .9 }), .22, .9);
  const trees = [];
  // clumps of pines, like the scattered groups on the aerial concept, plus a few loners
  const clumps = [[-92, 18, 7], [-78, -30, 5], [-40, -62, 6], [30, -70, 4], [84, -8, 6], [70, 52, 4], [-20, 50, 5], [-104, -8, 4], [40, 8, 3], [-58, 8, 4], [96, 30, 3], [-8, -20, 3]];
  for (const [cx, cz, n] of clumps) for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (4 + n * 1.3);
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (!placeable(x, z, { minH: 1.8, path: 3.2, site: .95 })) continue;
    trees.push([x, z, rnd()]);
  }
  const variants = [0, 1, 2].map(v => scotsPine(v));
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  variants.forEach((v, vi) => {
    const list = trees.filter(t => Math.floor(t[2] * 3) === vi);
    if (!list.length) return;
    const wm = new THREE.InstancedMesh(v.wood, woodMat, list.length); wm.castShadow = true; wm.receiveShadow = true;
    const lm = new THREE.InstancedMesh(v.leaves, leafMat, list.length); lm.castShadow = true; lm.receiveShadow = true;
    lm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach(([x, z, r], i) => {
      const s = .75 + r * .55, gy = heightAt(x, z);
      dummy.position.set(x, gy - .15, z); dummy.rotation.set(0, r * 40, (r - .5) * .08); dummy.scale.set(s, s * (.9 + r * .25), s); dummy.updateMatrix();
      wm.setMatrixAt(i, dummy.matrix); lm.setMatrixAt(i, dummy.matrix);
      col.setHSL(.0, 0, .0); col.setRGB(.82 + r * .3, .86 + r * .22, .78 + r * .25); lm.setColorAt(i, col);
      solids.push({ x, z, r: .45 * s });
    });
    wm.frustumCulled = lm.frustumCulled = false;
    scene.add(wm); scene.add(lm);
  });

  // ---- scrub: gorse and heather clumps ----
  const scrub = [];
  const want = mobile ? 420 : 760;
  for (let i = 0; i < want * 4 && scrub.length < want; i++) {
    const x = rr(-140, 140), z = rr(-110, 110);
    if (!placeable(x, z, { minH: 1.5, path: 2.2, site: .8 })) continue;
    scrub.push([x, z, rnd(), rnd()]);
  }
  const mkScrub = kind => {
    const parts = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; parts.push(foliageCard(Math.cos(a) * .25, .55, Math.sin(a) * .25, 1.5, 1.15, a + .4, -.15)); }
    parts.push(foliageCard(0, .75, 0, 1.5, 1.3, .3, -Math.PI / 2 + .25));
    parts.push(foliageCard(0, .7, 0, 1.4, 1.2, 1.9, -Math.PI / 2 + .2));
    const geo = merge(parts);
    const mat = windify(new THREE.MeshStandardMaterial({ map: needleTexture(kind), alphaTest: .4, side: THREE.DoubleSide, roughness: .95 }), .08, 1.6);
    return { geo, mat };
  };
  for (const kind of ['gorse', 'heather']) {
    const list = scrub.filter(s => kind === 'gorse' ? s[3] < .45 : s[3] >= .45);
    const { geo, mat } = mkScrub(kind);
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach(([x, z, r], i) => {
      const s = .7 + r * .9;
      dummy.position.set(x, heightAt(x, z) - .05, z); dummy.rotation.set(0, r * 30, 0); dummy.scale.set(s * (1 + r * .4), s * (.8 + r * .3), s * (1 + r * .4)); dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      col.setRGB(.8 + r * .35, .82 + r * .3, .75 + r * .3); im.setColorAt(i, col);
    });
    scene.add(im);
  }
  return { trees: trees.length, scrub: scrub.length, update(dt) { WIND.uTime.value += dt; } };
}

// ---------------- shoreline surf foam ----------------
export function buildSurf(scene) {
  // walk around the island outline and find where terrain crosses sea level
  const N = 720, inner = [], outer = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let lo = 60, hi = 200; // binary search radius of h = .05
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (heightAt(dx * m, dz * m) > .05) lo = m; else hi = m; }
    const R = (lo + hi) / 2;
    inner.push([dx * (R - 3.2), dz * (R - 3.2)]); outer.push([dx * (R + 7.5), dz * (R + 7.5)]);
  }
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const k = i % N; pos.push(inner[k][0], 0, inner[k][1], outer[k][0], 0, outer[k][1]); uv.push(i / N, 0, i / N, 1);
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const uni = { uTime: { value: 0 }, uNight: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: [
      'uniform float uTime, uNight; varying vec2 vUv; varying vec3 vW;',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }',
      'float fbm(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= .5; } return s; }',
      'void main(){',
      '  float v = vUv.y;', // 0 = land side, 1 = sea side
      '  float ph = uTime * 0.22;',
      '  float wob = fbm(vec2(vUv.x * 90.0, 3.0)) * .25;',
      '  float surge = fract(ph + wob * .3);',            // wave rolling in
      '  float surge2 = fract(ph + 0.5 + wob * .3);',
      '  float band = smoothstep(0.10, 0.0, abs(v - (1.0 - surge) * 0.9 - 0.05));',
      '  float band2 = smoothstep(0.07, 0.0, abs(v - (1.0 - surge2) * 0.9 - 0.05)) * 0.6;',
      '  float edge = smoothstep(0.0, 0.18, v) * smoothstep(1.0, 0.75, v);',
      '  float lace = fbm(vec2(vUv.x * 260.0, v * 9.0 - uTime * 0.35));',
      '  float wash = smoothstep(0.35, 0.0, v) * (0.55 + 0.45 * sin(uTime * 0.7 + wob * 8.0));', // foam left on the rocks
      '  float f = (band + band2) * smoothstep(0.35, 0.7, lace + 0.15) + wash * smoothstep(0.4, 0.75, lace);',
      '  f *= edge;',
      '  vec3 col = mix(vec3(0.93, 0.95, 0.95), vec3(0.45, 0.52, 0.62), uNight);',
      '  gl_FragColor = vec4(col, clamp(f, 0.0, 1.0) * 0.85);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  const m = new THREE.Mesh(g, mat); m.position.y = .07; m.renderOrder = 2; m.name = 'surf'; scene.add(m);
  return { mesh: m, uni };
}

// ---------------- distant mainland mountains ----------------
// Three overlapping ranges of the mainland coast: irregular ridgelines, spur gullies and
// atmospheric perspective (far ranges paler and bluer, bases dissolving into sea haze).
export function buildMountains(scene) {
  const group = new THREE.Group(); group.name = 'mountains'; scene.add(group);
  const uni = { uHaze: { value: new THREE.Color(0xb9c6d0) }, uNight: { value: 0 }, uSun: { value: new THREE.Color(0xffffff) } };
  const ranges = [
    // radius, height scale, base height, phase, haze amount, tint
    { R: 2350, hs: 1.25, base: 26, ph: 0.0, haze: 0.74, tint: [0.62, 0.67, 0.76], cover: 1.0 },
    { R: 2000, hs: 0.95, base: 16, ph: 2.3, haze: 0.58, tint: [0.50, 0.55, 0.62], cover: 0.9 },
    { R: 1700, hs: 0.62, base: 8,  ph: 4.1, haze: 0.40, tint: [0.40, 0.45, 0.46], cover: 0.75 },
  ];
  const profile = (a, o) => {
    let h = 0;
    h += Math.max(0, Math.sin(a * 2.0 + .4 + o.ph)) * 120;
    h += Math.max(0, Math.sin(a * 5.0 + 1.9 + o.ph * 1.7)) * 70;
    h += Math.max(0, Math.sin(a * 11.0 + .3 + o.ph * .6)) * 35;
    h += Math.sin(a * 23.0 + o.ph) * 12 + Math.sin(a * 47.0 + 1 + o.ph) * 6 + Math.sin(a * 91.0 + o.ph * 2) * 3;
    const cover = THREE.MathUtils.smoothstep(Math.sin(a * 1.0 + 2.2 + o.ph * .35) + Math.sin(a * 3.0 + o.ph) * .4, -.3, .5);
    return o.base + Math.max(0, h) * o.hs * Math.min(1, cover * o.cover + (o.cover >= 1 ? 0.25 : 0));
  };
  const N = 720;
  for (const o of ranges) {
    const pos = [], att = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const h = profile(a, o);
      // bottom, ridge, back skirt dropping behind the ridge (never taller than the ridge)
      pos.push(c * o.R, -40, s * o.R, c * o.R, h, s * o.R, c * o.R * 1.03, -40, s * o.R * 1.03);
      att.push(0, a, h, 1, a, h, 0, a, h);
    }
    for (let i = 0; i < N; i++) { const b = i * 3; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(att, 3));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...uni, uHazeK: { value: o.haze }, uTint: { value: new THREE.Vector3(...o.tint) } },
      side: THREE.DoubleSide, depthWrite: true, fog: false,
      vertexShader: 'attribute vec3 aM; varying vec3 vM; varying float vY; void main(){ vM = aM; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uHaze, uSun, uTint; uniform float uNight, uHazeK; varying vec3 vM; varying float vY;',
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }',
        'float fbm(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= .5; } return s; }',
        'void main(){',
        '  float a = vM.y; float ridge = max(vM.z, 1.0);',
        '  float t = clamp(vY / ridge, 0.0, 1.0);',            // 0 at sea level, 1 at the ridge line
        '  float n = fbm(vec2(a * 140.0, vY * .035));',
        '  float spur = fbm(vec2(a * 420.0, vY * .012 + a * 30.0));', // gullies running down the slopes
        '  vec3 moor = vec3(0.27, 0.29, 0.22);',
        '  vec3 rock = vec3(0.33, 0.33, 0.35);',
        '  vec3 base = mix(moor, rock, smoothstep(0.35, 0.9, t + n * .3));',
        '  base *= 0.78 + n * 0.32 + (spur - 0.5) * 0.22;',
        '  base = mix(base, uTint, 0.45);',
        '  base *= mix(1.0, 0.22, uNight);',
        '  float hz = uHazeK + (1.0 - t) * 0.22;',              // thicker haze at the foot
        '  vec3 hazeCol = mix(uHaze, uHaze * vec3(0.92, 0.96, 1.06), uHazeK);',
        '  vec3 c = mix(base, hazeCol, clamp(hz, 0.0, 0.92));',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m);
  }
  return { mesh: group, uni };
}
