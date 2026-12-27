// Auto-rig: turns a static, standing human glTF (CC0 MakeHuman-based figures) into skinned meshes on a small
// procedural skeleton, so the realistic figure can walk. Weights = smooth nearest-bone-segment falloff.
import * as THREE from 'three';
import { floatify } from './assets.js';

const V = (a) => new THREE.Vector3(...a);
// bone: [name, parent, jointKey, endKey]
const BONES = [
  ['pelvis', null, 'pelvis', 'chest'], ['chest', 'pelvis', 'chest', 'neck'], ['neck', 'chest', 'neck', 'head'], ['head', 'neck', 'head', 'top'],
  ['shL', 'chest', 'shL', 'elL'], ['elL', 'shL', 'elL', 'wrL'], ['wrL', 'elL', 'wrL', 'tipL'],
  ['shR', 'chest', 'shR', 'elR'], ['elR', 'shR', 'elR', 'wrR'], ['wrR', 'elR', 'wrR', 'tipR'],
  ['hipL', 'pelvis', 'hipL', 'knL'], ['knL', 'hipL', 'knL', 'anL'], ['anL', 'knL', 'anL', 'toeL'],
  ['hipR', 'pelvis', 'hipR', 'knR'], ['knR', 'hipR', 'knR', 'anR'], ['anR', 'knR', 'anR', 'toeR'],
];
export const REGION = { pelvis: 'body', chest: 'body', neck: 'neck', head: 'head', shL: 'upper', shR: 'upper', elL: 'fore', elR: 'fore', wrL: 'hand', wrR: 'hand', hipL: 'leg', hipR: 'leg', knL: 'shin', knR: 'shin', anL: 'foot', anR: 'foot' };
const SHELLS = new Map();
const HEAD_ONLY = /hair|short0|afro|eyebrow|eyelash|low-poly|high-poly|eye/i;

function segDist(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 0 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2 : 0; t = Math.max(0, Math.min(1, t));
  const dx = p.x - a.x - abx * t, dy = p.y - a.y - aby * t, dz = p.z - a.z - abz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Collect meshes of a loaded glTF scene as baked, float geometries in figure space.
export function collectParts(scene) {
  scene.updateMatrixWorld(true); const parts = [];
  scene.traverse(m => {
    if (!m.isMesh || /teeth/i.test(m.name)) return;
    const geo = floatify(m.geometry, m.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const mn = ((m.material && m.material.name) || '').toLowerCase();
    const cat = /eyebrow|eyelash/.test(mn) ? 'brows' : /low-poly|high-poly|eyes/.test(mn) ? 'eyes' : /short0|hair|afro/.test(mn) ? 'hair' : /shoes/.test(mn) ? 'shoes' : /top|bottom|casualsuit/.test(mn) ? 'clothes' : 'body';
    parts.push({ name: cat + parts.length, cat, mat: m.material, geo, headOnly: cat === 'brows' || cat === 'eyes' || cat === 'hair' });
  });
  return parts;
}

export class Rig {
  // J: joint positions (figure space, metres, figure faces +Z). sharp: weight falloff exponent
  constructor(parts, J, { sharp = 7, headY } = {}) {
    this.J = {}; for (const k in J) this.J[k] = V(J[k]);
    this.root = new THREE.Group(); this.root.name = 'rig';
    this.bones = {}; const list = [];
    for (const [n, par, jk] of BONES) {
      const b = new THREE.Bone(); b.name = n; const p = this.J[jk];
      if (par) { b.position.copy(p).sub(this.J[BONES.find(x => x[0] === par)[2]]); this.bones[par].add(b); }
      else { b.position.copy(p); this.root.add(b); }
      this.bones[n] = b; list.push(b);
    }
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list);
    this.boneIndex = Object.fromEntries(list.map((b, i) => [b.name, i]));
    this.headY = headY ?? (this.J.neck.y + this.J.head.y) / 2;
    this.parts = {}; this.meshes = {};
    const segs = BONES.map(([n, , a, b]) => [n, this.J[a], this.J[b]]);
    const p = new THREE.Vector3();
    for (const part of parts) {
      const g = part.geo, pos = g.attributes.position, n = pos.count;
      if (part.region) { this.parts[part.name] = part; this.meshes[part.name] = this.skinned(g, part.mat); continue; } // weights cached (same joints)
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), region = new Array(n);
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(pos, i);
        let cand;
        if (part.headOnly || p.y > this.headY + .02) cand = [['head', 0.001]];
        else {
          cand = [];
          for (const [nm, a, b] of segs) {
            if (nm === 'head' && p.y < this.headY - .03) continue;
            let d = segDist(p, a, b);
            if (nm[0] === 'h' && nm[1] === 'i') d += Math.max(0, p.y - a.y + .01) * 2.5; // keep the waist on the pelvis
            if (nm[0] === 's' && nm[1] === 'h') d += Math.max(0, Math.abs(p.x - this.J.chest.x) < Math.abs(a.x - this.J.chest.x) - .02 ? (Math.abs(a.x - this.J.chest.x) - Math.abs(p.x - this.J.chest.x)) * 1.5 : 0); // chest stays on chest
            cand.push([nm, d]);
          }
          cand.sort((x, y) => x[1] - y[1]); cand = cand.slice(0, 3);
        }
        let tot = 0; const ws = cand.map(([nm, d]) => { const w = 1 / Math.pow(Math.max(d, .004), sharp); tot += w; return w; });
        for (let k = 0; k < 4; k++) {
          if (k < cand.length) { si[i * 4 + k] = this.boneIndex[cand[k][0]]; sw[i * 4 + k] = ws[k] / tot; }
        }
        region[i] = REGION[cand[0][0]];
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6;
      part.region = region;
      this.parts[part.name] = part;
      this.meshes[part.name] = this.skinned(g, part.mat);
    }
    this.phase = 0; this.walkAmt = 0;
  }
  skinned(geo, mat) {
    const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    m.bind(this.skeleton, new THREE.Matrix4()); this.root.add(m); return m;
  }
  // A shell (suit layer) made from some parts, keeping triangles whose vertices all lie in `regions`,
  // pushed out along smooth normals by offset (per-region offsets allowed).
  shell(partNames, regions, offset, mat, { offsets = {}, key, smooth = 0 } = {}) {
    if (key && SHELLS.has(key)) return SHELLS.get(key).map(g => this.skinned(g, mat));
    const geos = [];
    for (const pn of partNames) {
      const part = this.parts[pn]; if (!part) { console.warn('no part', pn, Object.keys(this.parts)); continue; }
      const src = part.geo, pos = src.attributes.position, n = pos.count;
      // smooth normals by position (fixes cracks at UV seams)
      const keyMap = new Map(), acc = [], nrm = src.attributes.normal, keyOf = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        const k = Math.round(pos.getX(i) * 2000) + '_' + Math.round(pos.getY(i) * 2000) + '_' + Math.round(pos.getZ(i) * 2000);
        let id = keyMap.get(k); if (id === undefined) { id = acc.length; keyMap.set(k, id); acc.push(new THREE.Vector3()); }
        keyOf[i] = id; acc[id].x += nrm.getX(i); acc[id].y += nrm.getY(i); acc[id].z += nrm.getZ(i);
      }
      for (const a of acc) a.normalize();
      const g = src.clone(), gp = g.attributes.position;
      for (let i = 0; i < n; i++) {
        const o = offsets[part.region[i]] ?? offset, a = acc[keyOf[i]];
        gp.setXYZ(i, gp.getX(i) + a.x * o, gp.getY(i) + a.y * o, gp.getZ(i) + a.z * o);
      }
      const idx = src.index ? src.index.array : [...Array(n).keys()], keep = [];
      if (smooth) { // Laplacian smoothing over the welded mesh: loose, baggy fabric instead of every clothing fold
        const W = acc.length, nb = Array.from({ length: W }, () => new Set()), P = new Float32Array(W * 3), cnt = new Float32Array(W);
        for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = keyOf[idx[t + e]], b = keyOf[idx[t + (e + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
        for (let i = 0; i < n; i++) { const k = keyOf[i]; P[k * 3] += gp.getX(i); P[k * 3 + 1] += gp.getY(i); P[k * 3 + 2] += gp.getZ(i); cnt[k]++; }
        for (let k = 0; k < W; k++) { P[k * 3] /= cnt[k]; P[k * 3 + 1] /= cnt[k]; P[k * 3 + 2] /= cnt[k]; }
        for (let it = 0; it < smooth; it++) {
          const Q = P.slice();
          for (let k = 0; k < W; k++) { if (nb[k].size < 3) continue; let x = 0, y = 0, z = 0; for (const j of nb[k]) { x += P[j * 3]; y += P[j * 3 + 1]; z += P[j * 3 + 2]; } const m = nb[k].size; Q[k * 3] = P[k * 3] * .4 + x / m * .6; Q[k * 3 + 1] = P[k * 3 + 1] * .4 + y / m * .6; Q[k * 3 + 2] = P[k * 3 + 2] * .4 + z / m * .6; }
          P.set(Q);
        }
        for (let i = 0; i < n; i++) { const k = keyOf[i]; gp.setXYZ(i, P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); }
      }
      const okR = regions === 'all' ? null : new Set(regions);
      for (let t = 0; t < idx.length; t += 3) {
        if (okR && !(okR.has(part.region[idx[t]]) || okR.has(part.region[idx[t + 1]]) || okR.has(part.region[idx[t + 2]]))) continue;
        keep.push(idx[t], idx[t + 1], idx[t + 2]);
      }
      g.setIndex(keep); g.clearGroups(); g.computeVertexNormals();
      geos.push(g);
    }
    const out = [];
    for (const g of geos) { g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; const m = this.skinned(g, mat); out.push(m); }
    if (key) SHELLS.set(key, geos);
    return out;
  }
  // attach a rigid object to a bone; obj is given in figure (bind) space
  attach(boneName, obj) {
    const b = this.bones[boneName]; const inv = new THREE.Matrix4().copy(this.skeleton.boneInverses[this.boneIndex[boneName]]);
    obj.applyMatrix4(inv); b.add(obj); return obj;
  }
  // procedural gait: speed in m/s, stride (one step) in m
  // seated pose for vehicles: thighs forward, knees bent, hands toward the lap / wheel
  sit(dt, { driver = false } = {}) {
    const B = this.bones, e = 1 - Math.exp(-dt * 10), L = (b, x, y = 0, z = 0) => { b.rotation.x += (x - b.rotation.x) * e; b.rotation.y += (y - b.rotation.y) * e; b.rotation.z += (z - b.rotation.z) * e; };
    this.walkAmt += (0 - this.walkAmt) * e; this.t = (this.t || 0) + dt;
    L(B.hipL, -1.5); L(B.hipR, -1.5); L(B.knL, 1.45); L(B.knR, 1.45); L(B.anL, .1); L(B.anR, .1);
    const sh = driver ? -1.0 : -.5;
    L(B.shL, sh, 0, -.08); L(B.shR, sh, 0, .08); L(B.elL, driver ? -.55 : -.9); L(B.elR, driver ? -.55 : -.9);
    L(B.chest, .05); L(B.neck, 0); L(B.head, 0); L(B.pelvis, 0);
    B.pelvis.position.y += ((this.J.pelvis.y - .03) - B.pelvis.position.y) * e;
  }
  update(dt, speed, { stride = .44, armsForward = 0, shamble = 0, lean = 0 } = {}) {
    const B = this.bones;
    const target = Math.min(1, speed / .35);
    this.walkAmt += (target - this.walkAmt) * (1 - Math.exp(-dt * 9));
    const w = this.walkAmt, run = THREE.MathUtils.clamp((speed - 1.5) / 1.7, 0, 1);
    this.phase += dt * Math.max(speed, .0) / (2 * stride) * Math.PI * 2;
    const ph = this.phase, s = Math.sin(ph), c = Math.cos(ph);
    const s2 = Math.sin(ph * 2), c2 = Math.cos(ph * 2);
    this.t = (this.t || 0) + dt;

    // Weighted 4-phase leg stride: contact -> down -> passing -> up (grounded stance + clean swing clearance)
    const thighF = (.44 + run * .28) * w;
    const thighB = (.36 + run * .24) * w;
    const hipL = s > 0 ? -s * thighF : -s * thighB;
    const hipR = s < 0 ?  s * thighF :  s * thighB;
    B.hipL.rotation.set(hipL, 0, .02 * w);
    B.hipR.rotation.set(hipR, 0, -.02 * w);

    // Asymmetric knee bend: deep flexion during swing/passing, subtle weight-absorption dip on stance
    const swingKnee = (.78 + run * .48) * w;
    const stanceKnee = (.10 + run * .14) * w;
    B.knL.rotation.set(Math.max(0, -c) * swingKnee + Math.max(0, s) * stanceKnee + .04 * w, 0, 0);
    B.knR.rotation.set(Math.max(0,  c) * swingKnee + Math.max(0, -s) * stanceKnee + .04 * w, 0, 0);

    // Foot ankle pitch: heel-strike dorsiflexion & push-off plantarflexion so feet read grounded
    B.anL.rotation.set((-Math.max(0, s) * .22 + Math.max(0, -s) * .26) * w, 0, 0);
    B.anR.rotation.set((-Math.max(0, -s) * .22 + Math.max(0, s) * .26) * w, 0, 0);

    // Opposite arm swing with slight natural elbow lag & clearance outside hips (zero torso clipping)
    const af = armsForward;
    const arm = (.36 + run * .34) * w;
    B.shL.rotation.set( s * arm * (1 - af) - af * 1.25, 0, -.06 - af * .05);
    B.shR.rotation.set(-s * arm * (1 - af) - af * 1.25, 0,  .06 + af * .05);
    B.elL.rotation.set(-(.20 + Math.max(0, -s) * .28 + run * .62) * w - .08 - af * .2, 0, 0);
    B.elR.rotation.set(-(.20 + Math.max(0,  s) * .28 + run * .62) * w - .08 - af * .2, 0, 0);

    // Weighted vertical hip bob (double frequency: lowest on down/contact, highest at passing) + subtle lateral sway
    const breathe = Math.sin(this.t * 1.7) * .012 * (1 - w);
    const bob = (c2 * .018 - .010) * w;
    B.pelvis.position.y = this.J.pelvis.y + bob - shamble * .03;
    B.pelvis.rotation.set(.02 * w, s * .09 * w, -c * .032 * w + s * .03 * w * shamble);
    B.chest.rotation.set(.055 * w + lean + run * .13 + breathe, -s * .13 * w, c * .02 * w + Math.sin(this.t * .7) * .04 * shamble);
    B.neck.rotation.set(-.035 * w - lean * .5 + shamble * .25, 0, Math.sin(this.t * .5) * .08 * shamble);
    B.head.rotation.set(0, Math.sin(this.t * .37) * .10 * (1 - w) * (1 - shamble), 0);
  }
}
