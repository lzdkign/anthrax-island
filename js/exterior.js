// Exterior nature pass (Rebuild Pass 2):
// - Wind-swept Scots pines with plated orange-upper / dark-lower bark & flattened needle-spray tiers (5 variants)
// - Low organic muted-purple/olive heather clumps & dark-olive spiny gorse mounds (zero magenta boxes)
// - Atmospheric distant mainland mountain ranges
import * as THREE from 'three';
import { heightAt, inland, pathDist, SITES, solids } from './island.js';

let seed = 20261227;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

function canvasTex(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Scots pine bark: dark fissured grey-brown lower plates transitioning to warm orange-terracotta upper plates
function barkTextures() {
  const map = canvasTex(256, 512, (x, w, h) => {
    const bg = x.createLinearGradient(0, h, 0, 0);
    bg.addColorStop(0, '#3a2c24');
    bg.addColorStop(0.42, '#4f3526');
    bg.addColorStop(0.75, '#8c4b2b');
    bg.addColorStop(1, '#a95c34');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);

    // Bark plates (darker/thicker low down, orange-red flaky higher up)
    for (let i = 0; i < 620; i++) {
      const px = rnd() * w, py = rnd() * h;
      const top = 1 - py / h;
      const pw = (10 + rnd() * 24) * (1.15 - top * .35);
      const ph = (18 + rnd() * 58) * (1.1 - top * .25);
      const hue = top > .45 ? (15 + rnd() * 14) : (20 + rnd() * 12);
      const sat = top > .45 ? (40 + rnd() * 24) : (14 + rnd() * 16);
      const l = top > .45 ? (28 + rnd() * 20) : (16 + rnd() * 15);
      x.fillStyle = `hsl(${hue},${sat}%,${l}%)`;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + pw * .88, py + ph * .08);
      x.lineTo(px + pw, py + ph * .82);
      x.lineTo(px + pw * .15, py + ph);
      x.closePath();
      x.fill();
      x.strokeStyle = `rgba(18,12,8,${.48 - top * .18})`;
      x.lineWidth = top > .5 ? 1.0 : 1.7;
      x.stroke();
    }
    // Deep vertical bark fissures on lower trunk
    for (let i = 0; i < 85; i++) {
      x.strokeStyle = `rgba(14,9,6,${.28 + rnd() * .38})`;
      x.lineWidth = 1.2 + rnd() * 2.6;
      const px = rnd() * w;
      x.beginPath();
      x.moveTo(px, h);
      for (let y = h; y >= 0; y -= 28) x.lineTo(px + Math.sin(y * .045 + px) * 5, y);
      x.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function needleTexture(kind = 'pine') {
  return canvasTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    if (kind === 'pine') {
      // Feathery Scots pine needle sprays radiating from dark woody twigs with real sky gaps
      const twigs = [
        [128, 224, 128, 66], [128, 178, 62, 102], [128, 172, 194, 98],
        [128, 134, 48, 72], [128, 130, 208, 68], [128, 96, 86, 44], [128, 96, 170, 46]
      ];
      x.strokeStyle = '#3d2a1d'; x.lineCap = 'round';
      for (const [x0, y0, x1, y1] of twigs) {
        x.lineWidth = 3.2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      }
      // Clustered tufts of blue-green Scots pine needles along twig ends (leaving airy gaps)
      for (const [x0, y0, x1, y1] of twigs) {
        for (let s = 0; s < 5; s++) {
          const t = .35 + s * .16;
          const cx = x0 + (x1 - x0) * t + (rnd() - .5) * 14;
          const cy = y0 + (y1 - y0) * t + (rnd() - .5) * 12;
          const baseA = Math.atan2(y1 - y0, x1 - x0);
          for (let n = 0; n < 24; n++) {
            const a = baseA + (rnd() - .5) * 2.5;
            const L = 12 + rnd() * 20;
            const hue = 96 + rnd() * 34; // blue-green / dark pine green
            const sat = 20 + rnd() * 22;
            const l = 13 + rnd() * 17;
            x.strokeStyle = `hsl(${hue},${sat}%,${l}%)`;
            x.lineWidth = 1.4 + rnd() * .9;
            x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke();
          }
        }
      }
    } else if (kind === 'gorse') {
      // Dense dark-olive spiny gorse twigs with subtle tiny warm-yellow flower accents
      for (let c = 0; c < 680; c++) {
        const cx = 24 + rnd() * 208, cy = 44 + rnd() * 200;
        const d = Math.hypot((cx - 128) / 112, (cy - 165) / 115);
        if (d > 1.0 || (d > .72 && rnd() < .55)) continue;
        const a = -Math.PI / 2 + (rnd() - .5) * 2.9;
        const L = 6 + rnd() * 14;
        x.strokeStyle = `hsl(${78 + rnd() * 24},${24 + rnd() * 18}%,${12 + rnd() * 13}%)`;
        x.lineWidth = 1.5 + rnd() * .7;
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke();
      }
      // Subtle small warm yellow gorse blossoms (sparing, not neon)
      for (let c = 0; c < 46; c++) {
        const cx = 42 + rnd() * 172, cy = 58 + rnd() * 148;
        const d = Math.hypot((cx - 128) / 96, (cy - 148) / 96);
        if (d > .88) continue;
        x.fillStyle = `hsl(${45 + rnd() * 6},${72 + rnd() * 14}%,${44 + rnd() * 10}%)`;
        x.beginPath(); x.ellipse(cx, cy, 2.5 + rnd() * 1.4, 1.8 + rnd(), rnd() * 3, 0, 7); x.fill();
      }
    } else {
      // Heather: low fine olive-brown & dry-tan stems with very muted plum/dusty-mauve tiny buds
      // (zero hot-pink, zero magenta, natural Scottish moorland low-saturation palette)
      for (let c = 0; c < 210; c++) {
        const bx = 30 + rnd() * 196, by = 256;
        const spread = (bx - 128) * .45 + (rnd() - .5) * 62;
        const edge = 1 - Math.abs(bx - 128) / 118;
        const len = (75 + rnd() * 115) * (.45 + edge * .55);
        const tx = bx + spread, ty = by - len;
        // Wiry woody olive-brown / dry-tan stem
        const dry = rnd() < .42;
        x.strokeStyle = dry
          ? `hsl(${34 + rnd() * 14},${20 + rnd() * 12}%,${24 + rnd() * 12}%)`
          : `hsl(${66 + rnd() * 22},${18 + rnd() * 12}%,${19 + rnd() * 10}%)`;
        x.lineWidth = 1.4 + rnd() * .6;
        x.beginPath();
        x.moveTo(bx, by);
        x.quadraticCurveTo(bx + spread * .35, by - len * .55, tx, ty);
        x.stroke();
        // Fine olive heather foliage needles along lower stem
        x.fillStyle = `hsl(${74 + rnd() * 18},18%,${20 + rnd() * 8}%)`;
        for (let k = 0; k < 4; k++) {
          const t = .25 + k * .13;
          x.fillRect(bx + spread * t + (rnd() - .5) * 4, by - len * t, 2.2, 2.5);
        }
        // Subtle muted dusty-plum / heather-mauve tiny buds on upper tips only (~55% of stems)
        if (rnd() < .58) {
          for (let k = 0; k < 5; k++) {
            const t = .58 + k * .085;
            const px = bx + spread * t + (rnd() - .5) * 3.5;
            const py = by - len * t;
            const hue = 304 + rnd() * 20;
            const sat = 16 + rnd() * 13; // intentionally muted, earthy moorland purple
            const l = 30 + rnd() * 13;
            x.fillStyle = `hsl(${hue},${sat}%,${l}%)`;
            x.beginPath(); x.arc(px, py, 1.4 + rnd() * .9, 0, 7); x.fill();
          }
        }
      }
    }
  });
}

// ---------------- geometry helpers ----------------
function merge(list) {
  const pos = [], nrm = [], uv = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array);
    nrm.push(...g.attributes.normal.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array);
    else uv.push(...new Array(g.attributes.position.count * 2).fill(0));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

function branchTube(points, r0, r1, seg = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, Math.max(3, points.length * 2), 1, seg, false);
  const pos = g.attributes.position, rings = Math.max(3, points.length * 2) + 1, per = seg + 1;
  const c = new THREE.Vector3();
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1); curve.getPointAt(t, c); const r = r0 + (r1 - r0) * Math.pow(t, .82);
    for (let j = 0; j < per; j++) {
      const k = i * per + j;
      const v = new THREE.Vector3().fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

function foliageCard(cx, cy, cz, w, h, yaw, tilt, roll = 0) {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  g.rotateX(tilt); g.rotateZ(roll); g.rotateY(yaw); g.translate(cx, cy, cz);
  return g;
}

// ---------------- Scots pine (5 distinct natural Highland silhouettes) ----------------
// Gnarled trunks with orange upper / dark lower bark, tiered flattened needle-spray pads with sky holes.
function scotsPine(variant = 0) {
  const wood = [], leaves = [];
  const specs = [
    { H: 7.8, lean: .11, wind: .7, fork: false, spread: 1.05, levels: 5 },
    { H: 9.4, lean: -.07, wind: 1.8, fork: false, spread: .92, levels: 6 },
    { H: 6.4, lean: .18, wind: 2.9, fork: false, spread: 1.15, levels: 4 },
    { H: 8.6, lean: .04, wind: 4.1, fork: true,  spread: 1.18, levels: 5 },
    { H: 5.4, lean: -.14, wind: 5.2, fork: false, spread: .88, levels: 4 },
  ];
  const sp = specs[variant % specs.length];
  const { H, lean, wind, fork, spread, levels } = sp;

  // Trunk with root flare and gentle S-curve
  const trunkAt = t => new THREE.Vector3(
    Math.sin(t * 2.5 + variant * 1.3) * .28 * t + lean * t * t * H * .48,
    t * H * .90,
    Math.cos(t * 1.9 + variant * .9) * .18 * t
  );
  const tp = [];
  for (let i = 0; i <= 7; i++) { const v = trunkAt(i / 7); tp.push([v.x, v.y, v.z]); }
  wood.push(branchTube(tp, .31 * (H / 8), .07, 8));
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * 6.28 + variant * .7;
    wood.push(branchTube([[0, .48, 0], [Math.cos(a) * .36, .12, Math.sin(a) * .36], [Math.cos(a) * .78, -.08, Math.sin(a) * .78]], .13, .03, 5));
  }

  // Optional forked secondary upper leader for veteran Highland Scots pine silhouette
  const addSprayPad = (px, py, pz, s, a) => {
    const cw = (1.65 + rr(0, .55)) * s * (H / 8);
    const ch = (.62 + rr(0, .24)) * s * (H / 8); // flattened horizontal spray profile!
    // 2 crossed low-angle horizontal sprays + 1 slight pitched side spray (leaves sky holes)
    leaves.push(foliageCard(px, py + .04, pz, cw, cw * .82, a + rr(-.4, .4), -Math.PI / 2 + rr(-.22, .22), rr(-.15, .15)));
    leaves.push(foliageCard(px + rr(-.18, .18), py + .14, pz + rr(-.18, .18), cw * .88, cw * .72, a + 1.15 + rr(-.3, .3), -Math.PI / 2 + rr(-.28, .28), rr(-.18, .18)));
    leaves.push(foliageCard(px + rr(-.14, .14), py + .06, pz + rr(-.14, .14), cw * .92, ch, a + rr(-.4, .4), rr(-.32, .22), rr(-.15, .15)));
  };

  if (fork) {
    const fb = trunkAt(.56);
    const fmid = [fb.x - .65, fb.y + H * .17, fb.z + .35];
    const fend = [fb.x - 1.35, fb.y + H * .34, fb.z + .55];
    wood.push(branchTube([[fb.x, fb.y, fb.z], fmid, fend], .12, .04, 6));
    addSprayPad(fend[0], fend[1] + .1, fend[2], .95, 2.2);
    addSprayPad(fmid[0] - .35, fmid[1] + .2, fmid[2] + .15, .72, 1.4);
  }

  // Tiered whorls starting high up (~44% of height) with distinct gaps between tiers
  for (let L = 0; L < levels; L++) {
    const t = .44 + (L / Math.max(1, levels - 1)) * .54;
    const base = trunkAt(t);
    const nb = L === levels - 1 ? 3 : (L % 2 === 0 ? 4 : 3);
    const reach = (1 - (L / levels) * .58) * H * .36 * spread;
    for (let b = 0; b < nb; b++) {
      const a = b / nb * 6.28 + L * 1.35 + variant * 1.1 + rr(-.38, .38);
      const wx = Math.cos(wind) * .42 * (1 - t * .5), wz = Math.sin(wind) * .42 * (1 - t * .5);
      const len = reach * rr(.72, 1.18);
      const rise = L < 1 ? -.06 : (L < levels - 1 ? .14 : .26);
      const mid = [base.x + Math.cos(a) * len * .52 + wx * .7, base.y + rise * len * .45 + rr(-.12, .12), base.z + Math.sin(a) * len * .52 + wz * .7];
      const end = [base.x + Math.cos(a) * len + wx * 1.45, base.y + rise * len + .18 + rr(-.1, .22), base.z + Math.sin(a) * len + wz * 1.45];
      wood.push(branchTube([[base.x, base.y, base.z], mid, end], .085 * (1 - L * .09) + .02, .018, 5));
      addSprayPad(end[0], end[1], end[2], .95 + rr(-.12, .18), a);
      if (len > 1.7 && rnd() < .65) addSprayPad(mid[0], mid[1] + .18, mid[2], .68, a + .6);
    }
  }

  // Flat-topped irregular crown cap (distinctly pine, not a ball)
  const top = trunkAt(1.0);
  addSprayPad(top.x, top.y + .18, top.z, 1.08, variant * 1.2);
  addSprayPad(top.x + Math.cos(wind) * .55, top.y + .28, top.z + Math.sin(wind) * .55, .82, wind);
  return { wood: merge(wood), leaves: merge(leaves), H };
}

const WIND = { uTime: { value: 0 } };
function windify(mat, amp, freq = .85) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
      '#include <begin_vertex>',
      '#ifdef USE_INSTANCING',
      ' vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);',
      '#else',
      ' vec2 ip = vec2(0.0);',
      '#endif',
      ' float gust = sin(uTime * ' + freq.toFixed(2) + ' + ip.x * .11 + ip.y * .07) * .6 + sin(uTime * ' + (freq * 2.3).toFixed(2) + ' + ip.x * .45 + position.y * .7) * .35;',
      ' float hw = clamp(position.y / 6.0, 0.0, 1.3);',
      ' transformed.x += gust * ' + amp.toFixed(3) + ' * hw; transformed.z += gust * ' + (amp * .55).toFixed(3) + ' * hw;',
    ].join('\n'));
  };
  return mat;
}

function placeable(x, z, { minH = 2.0, path = 3.0, site = 1.0 } = {}) {
  const h = heightAt(x, z); if (h < minH || inland(x, z) < .05) return false;
  if (pathDist(x, z) < path) return false;
  for (const [id, s] of Object.entries(SITES)) {
    const zz = id === 'bunker' ? s.z + 2 : s.z;
    if (Math.hypot(x - s.x, z - zz) < s.r * site + 2) return false;
  }
  return true;
}

// Low organic heather clump (splayed angled sprays, NO box walls, NO flat lids)
function buildHeatherGeo() {
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + (k % 2) * .28;
    const rad = .14 + (k % 3) * .08;
    const w = .92 + (k % 2) * .28;
    const h = .36 + (k % 3) * .07;
    const g = new THREE.PlaneGeometry(w, h, 1, 1);
    g.translate(0, h * .46, 0);
    g.rotateX(.52 + (k % 2) * .18); // splayed outward like real low heather cushions
    g.rotateY(a);
    g.translate(Math.cos(a) * rad, -.02, Math.sin(a) * rad);
    parts.push(g);
  }
  // 2 inner low crossed sprays
  for (let k = 0; k < 2; k++) {
    const g = new THREE.PlaneGeometry(.85, .38, 1, 1);
    g.translate(0, .18, 0);
    g.rotateY(k * 1.57 + .4);
    parts.push(g);
  }
  const geo = merge(parts);
  // Upward-biased smooth normals so heather blends softly into grass without harsh facets
  const na = geo.attributes.normal;
  for (let i = 0; i < na.count; i++) na.setXYZ(i, na.getX(i) * .2, 1, na.getZ(i) * .2);
  return geo;
}

// Dense dark-olive spiny gorse mound (organic irregular radial cushion, no boxy silhouette)
function buildGorseGeo() {
  const parts = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + (k % 2) * .35;
    const rad = .16 + (k % 3) * .07;
    const w = 1.05 + (k % 2) * .25;
    const h = .64 + (k % 3) * .14;
    const g = new THREE.PlaneGeometry(w, h, 1, 1);
    g.translate(0, h * .45, 0);
    g.rotateX(.38 + (k % 2) * .18);
    g.rotateY(a);
    g.translate(Math.cos(a) * rad, -.03, Math.sin(a) * rad);
    parts.push(g);
  }
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(.95, .62, 1, 1);
    g.translate(0, .28, 0);
    g.rotateY(k * 1.05 + .2);
    g.rotateX(.18);
    parts.push(g);
  }
  const geo = merge(parts);
  const na = geo.attributes.normal;
  for (let i = 0; i < na.count; i++) na.setXYZ(i, na.getX(i) * .25, 1, na.getZ(i) * .25);
  return geo;
}

export function buildNature(scene, { mobile = false } = {}) {
  const bark = barkTextures();
  const woodMat = new THREE.MeshStandardMaterial({ map: bark, roughness: .94 });
  const pineTex = needleTexture('pine');
  const leafMat = windify(new THREE.MeshStandardMaterial({ map: pineTex, alphaTest: .36, side: THREE.DoubleSide, roughness: .92 }), .16, .8);

  const trees = [];
  const clumps = [
    [-92, 18, 7], [-78, -30, 5], [-40, -62, 6], [30, -70, 5], [84, -8, 6],
    [70, 52, 4], [-20, 50, 5], [-104, -8, 4], [40, 8, 3], [-58, 8, 4],
    [96, 30, 3], [-8, -20, 3], [8, -72, 4], [-18, -68, 4]
  ];
  for (const [cx, cz, n] of clumps) for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (4 + n * 1.35);
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (!placeable(x, z, { minH: 1.8, path: 3.2, site: .95 })) continue;
    trees.push([x, z, rnd()]);
  }
  // Q (Dec 29, 2026): no trees on the island, bare Highland moorland like the real Gruinard.
  // Placement loop still runs so the random sequence (and the heather/gorse layout) stays the same.
  trees.length = 0;

  const variants = trees.length ? [0, 1, 2, 3, 4].map(v => scotsPine(v)) : [];
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  variants.forEach((v, vi) => {
    const list = trees.filter(t => Math.floor(t[2] * 5) === vi);
    if (!list.length) return;
    const wm = new THREE.InstancedMesh(v.wood, woodMat, list.length); wm.castShadow = true; wm.receiveShadow = true;
    const lm = new THREE.InstancedMesh(v.leaves, leafMat, list.length); lm.castShadow = true; lm.receiveShadow = true;
    lm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach(([x, z, r], i) => {
      const s = .76 + r * .54, gy = heightAt(x, z);
      dummy.position.set(x, gy - .16, z);
      dummy.rotation.set((r - .5) * .06, r * 43.7, (r - .5) * .08);
      dummy.scale.set(s * (.92 + r * .18), s * (.88 + r * .28), s * (.92 + (1 - r) * .18));
      dummy.updateMatrix();
      wm.setMatrixAt(i, dummy.matrix); lm.setMatrixAt(i, dummy.matrix);
      col.setRGB(.78 + r * .28, .84 + r * .22, .76 + r * .22);
      lm.setColorAt(i, col);
      solids.push({ x, z, r: .45 * s });
    });
    wm.frustumCulled = lm.frustumCulled = false;
    scene.add(wm); scene.add(lm);
  });

  // ---- Organic heather clumps & dark-olive gorse mounds ----
  const scrub = [];
  const want = mobile ? 340 : 580;
  for (let i = 0; i < want * 4 && scrub.length < want; i++) {
    const x = rr(-138, 138), z = rr(-108, 108);
    if (!placeable(x, z, { minH: 1.6, path: 2.5, site: .85 })) continue;
    scrub.push([x, z, rnd(), rnd()]);
  }

  for (const kind of ['gorse', 'heather']) {
    const list = scrub.filter(s => kind === 'gorse' ? s[3] < .42 : s[3] >= .42);
    const geo = kind === 'gorse' ? buildGorseGeo() : buildHeatherGeo();
    const mat = windify(new THREE.MeshStandardMaterial({
      map: needleTexture(kind), alphaTest: .30, side: THREE.DoubleSide, roughness: .96, metalness: 0
    }), .045, 1.2);
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.castShadow = kind === 'gorse'; im.receiveShadow = true; im.frustumCulled = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach(([x, z, r], i) => {
      const s = kind === 'gorse' ? (.68 + r * .72) : (.75 + r * .85);
      dummy.position.set(x, heightAt(x, z) - .06, z);
      dummy.rotation.set(0, r * 37.3, 0);
      dummy.scale.set(s * (1.0 + r * .35), s * (kind === 'heather' ? (.72 + r * .28) : (.82 + r * .3)), s * (1.0 + (1 - r) * .35));
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      // Muted earthy variation so shrubs sit naturally inside the Highland turf
      if (kind === 'heather') col.setRGB(.76 + r * .22, .78 + r * .20, .74 + r * .18);
      else col.setRGB(.78 + r * .24, .82 + r * .22, .72 + r * .18);
      im.setColorAt(i, col);
    });
    scene.add(im);
  }

  return { trees: trees.length, scrub: scrub.length, update(dt) { WIND.uTime.value += dt; } };
}

// Shoreline surf is now integrated organically into buildSea() in island.js (no sticker ring!)
export function buildSurf(scene) {
  const g = new THREE.Group(); g.name = 'surf'; scene.add(g);
  return { mesh: g, uni: { uTime: { value: 0 }, uNight: { value: 0 } } };
}

// ---------------- distant mainland mountains ----------------
export function buildMountains(scene) {
  const group = new THREE.Group(); group.name = 'mountains'; scene.add(group);
  const uni = { uHaze: { value: new THREE.Color(0xb9c6d0) }, uNight: { value: 0 }, uSun: { value: new THREE.Color(0xffffff) } };
  const ranges = [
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
      pos.push(c * o.R, -35, s * o.R, c * o.R, h, s * o.R);
      att.push(0, a, h, 1, a, h);
      if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(att, 3));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...uni, uHazeK: { value: o.haze }, uTint: { value: new THREE.Color(...o.tint) } },
      side: THREE.DoubleSide, fog: false, depthWrite: true,
      vertexShader: 'attribute vec3 aM; varying vec3 vM; varying float vY; void main(){ vM = aM; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uHaze, uSun, uTint; uniform float uNight, uHazeK; varying vec3 vM; varying float vY;',
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }',
        'float fbm(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= .5; } return s; }',
        'void main(){',
        '  float a = vM.y; float ridge = max(vM.z, 1.0);',
        '  float t = clamp(vY / ridge, 0.0, 1.0);',
        '  float n = fbm(vec2(a * 140.0, vY * .035));',
        '  float spur = fbm(vec2(a * 420.0, vY * .012 + a * 30.0));',
        '  vec3 moor = vec3(0.27, 0.29, 0.22);',
        '  vec3 rock = vec3(0.33, 0.33, 0.35);',
        '  vec3 base = mix(moor, rock, smoothstep(0.35, 0.9, t + n * .3));',
        '  base *= 0.78 + n * 0.32 + (spur - 0.5) * 0.22;',
        '  base = mix(base, uTint, 0.45);',
        '  base *= mix(1.0, 0.22, uNight);',
        '  float hz = uHazeK + (1.0 - t) * 0.22;',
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
