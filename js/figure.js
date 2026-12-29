// Realistic rigged people (hero boy, hazmat crew, infected) and the wearable suits.
// Suits are built as layers over the real figure: garment shells pushed out from the body/clothes and skinned to the
// same skeleton (so they walk with him), plus rigid gear (masks, helmets, tanks) fixed to bones.
import * as THREE from 'three';
import { Rig, collectParts } from './rig.js';
import { person } from './assets.js';
import { JOINTS } from './people.js';
import { M } from './materials.js';

const PARTS = {}, ANCH = {};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };

function anchors(kind, rig) {
  if (ANCH[kind]) return ANCH[kind];
  const J = rig.J, R = (J.top.y - J.head.y) / 2;
  let nose = null, zs = 0, zn = 0, backZ = 1, p = new THREE.Vector3();
  for (const part of Object.values(rig.parts)) {
    const pos = part.geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      if (part.cat === 'body' && part.region[i] === 'head' && Math.abs(p.x - J.head.x) < .025 && p.y < J.top.y - R * .6) { if (!nose || p.z > nose.z) nose = p.clone(); }
      if (part.region[i] === 'head' && part.cat === 'body') { zs += p.z; zn++; }
      if ((part.cat === 'clothes' || part.cat === 'body') && Math.abs(p.y - (J.chest.y + .04)) < .05 && Math.abs(p.x - J.chest.x) < .06) backZ = Math.min(backZ, p.z);
    }
  }
  const C = V3(J.head.x, (J.head.y + J.top.y) / 2 + R * .05, zn ? zs / zn : J.head.z);
  return (ANCH[kind] = { R, C, F: nose || V3(C.x, C.y - R * .2, C.z + R), backZ, k: J.top.y / 1.75 });
}

// ---------- rigid gear (built in figure space, then fixed to a bone) ----------
// sphere with a window cut out facing +Z (phi half-width w, window theta t0..t1, open below tEnd)
function windowSphere(g, C, sc, w, t0, t1, tEnd, mat, winMat) {
  const piece = (ps, pl, ts, tl, m) => { const s = mesh(new THREE.SphereGeometry(1, 36, 22, ps, pl, ts, tl), m); s.scale.set(...sc); s.position.copy(C); g.add(s); return s; };
  piece(Math.PI / 2 + w, Math.PI * 2 - 2 * w, 0, tEnd, mat);
  piece(Math.PI / 2 - w, 2 * w, 0, t0, mat); piece(Math.PI / 2 - w, 2 * w, t1, tEnd - t1, mat);
  if (winMat) { const v = piece(Math.PI / 2 - w - .02, 2 * w + .04, t0 - .02, t1 - t0 + .04, winMat); v.scale.multiplyScalar(1.012); v.renderOrder = 2; return v; }
}
function hood(a, mat) { // loose hood with a face opening
  const g = new THREE.Group(), R = a.R;
  windowSphere(g, a.C.clone().add(V3(0, R * .02, -R * .06)), [R * 1.02, R * 1.22, R * 1.12], .78, .62, 1.95, Math.PI * .82, mat);
  return g;
}
function fullFaceMask(a, { canisters = 'chin', lens = 'clear', body = M.rubber(0x161616) } = {}) {
  const g = new THREE.Group(), R = a.R, C = a.C, fy = a.F.y;
  const fz = Math.max(a.F.z, C.z + R) + R * .12; // just in front of the nose
  if (lens === 'round') { // vintage mask: rubber face piece with two round eyepieces
    const seal = mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * .5), body);
    seal.rotation.x = Math.PI / 2; seal.scale.set(R * .85, R * .5, R * 1.08); seal.position.set(C.x, fy - R * .12, fz - R * .45); g.add(seal);
    for (const sx of [-1, 1]) {
      g.add(mesh(new THREE.TorusGeometry(R * .19, R * .05, 8, 24), M.metal(0x3a3a3a, .5), C.x + sx * R * .33, fy + R * .22, fz - R * .05));
      g.add(mesh(new THREE.CircleGeometry(R * .19, 24), M.darkLens(), C.x + sx * R * .33, fy + R * .22, fz - R * .04));
    }
  } else { // modern full-face respirator: black rubber seal, big clear lens (you can see his face)
    const Cm = C.clone().add(V3(0, -R * .1, -R * .05)), sc = [R * .95, R * 1.15, fz - Cm.z];
    windowSphere(g, Cm, sc.map(v => v * 1.03), .9, .55, 2.15, 2.4, body, null);
    const l = mesh(new THREE.SphereGeometry(1, 32, 16, Math.PI / 2 - .9, 1.8, .55, 1.6), M.lens()); l.scale.set(...sc); l.position.copy(Cm); l.renderOrder = 2; g.add(l);
  }
  const front = fz + R * .12;
  const can = (x, y, z, rx, ry, col = 0x55613f) => { const c = mesh(new THREE.CylinderGeometry(R * .24, R * .24, R * .28, 20), M.paint(col, .55)); c.position.set(x, y, z); c.rotation.set(rx, ry, 0); g.add(c); const cap = mesh(new THREE.CylinderGeometry(R * .25, R * .25, R * .05, 20), M.paint(0x1d1d1d, .5)); cap.position.copy(c.position); cap.rotation.copy(c.rotation); g.add(cap); };
  if (canisters === 'chin') can(C.x, fy - R * .62, front - R * .1, 1.25, 0);
  if (canisters === 'side') for (const sx of [-1, 1]) can(C.x + sx * R * .55, fy - R * .58, front - R * .3, 1.35, sx * .75, 0xc23b6a);
  if (canisters === 'reg') g.add(mesh(new THREE.BoxGeometry(R * .4, R * .36, R * .3), M.paint(0x202020, .45), C.x, fy - R * .62, front - R * .12));
  return g;
}
function hoseTo(g, a, b, r) { const mid = a.clone().lerp(b, .5); mid.z += .05; g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 20, r, 8), M.rubber(0x111111, .5))); }

function encapHelmet(a, mat) {
  const g = new THREE.Group(), R = a.R, C = a.C.clone().add(V3(0, -R * .02, -R * .08));
  // large clear face shield
  windowSphere(g, C, [R * 1.92, R * 2.08, R * 2.0], 1.05, .48, 2.02, 2.28, mat, M.visor(.2));
  const rim = mesh(new THREE.TorusGeometry(R * 1.02, R * .07, 8, 24, Math.PI * 1.2), M.rubber(0x2a2a28, .4));
  rim.rotation.x = .2; rim.position.set(C.x, C.y - R * .02, C.z + R * .92); g.add(rim);
  const collar = mesh(new THREE.TorusGeometry(R * 1.12, R * .1, 8, 20), M.rubber(0x2a2a28, .45), C.x, C.y - R * 1.85, C.z); collar.rotation.x = Math.PI / 2; g.add(collar);
  return g;
}
function encapScba(a, mat) {
  const g = new THREE.Group(), R = a.R, x = a.C.x, y = a.C.y - R * 3.4, z = a.backZ - R * .72;
  for (const sx of [-.55, .55]) g.add(mesh(new THREE.CapsuleGeometry(R * .7, R * 2.0, 6, 12), mat, x + sx * R * .82, y, z));
  g.add(mesh(new THREE.SphereGeometry(R * .38, 12, 10), mat, x, y + R * 1.45, z));
  const hose = mesh(new THREE.TorusGeometry(R * .85, R * .11, 6, 12, Math.PI), M.rubber(0x222222, .5));
  hose.rotation.set(Math.PI / 2, 0, .2); hose.position.set(x + R * .85, y + R * 2.1, z + R * .25); g.add(hose);
  return g;
}
function chemTape(f) {
  const J = f.rig.J, k = f.a.k, tape = M.paint(0xf0e3a0, .48), dark = M.paint(0x5a4a18, .5);
  const ring = (bone, px, py, pz, r, h) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(r, r, h, 14, 1, true), tape));
    const t1 = mesh(new THREE.TorusGeometry(r, h * .12, 6, 14), dark, 0, h * .42, 0); t1.rotation.x = Math.PI / 2; g.add(t1);
    const t2 = mesh(new THREE.TorusGeometry(r, h * .12, 6, 14), dark, 0, -h * .42, 0); t2.rotation.x = Math.PI / 2; g.add(t2);
    g.position.set(px, py, pz); f.gear(bone, g);
  };
  const wr = .05 * k + .012;
  ring('wrL', J.wrL.x, J.wrL.y + .018 * k, J.wrL.z, wr, .028 * k);
  ring('wrR', J.wrR.x, J.wrR.y + .018 * k, J.wrR.z, wr, .028 * k);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: a.y * .35 + b.y * .65, z: (a.z + b.z) / 2 });
  const l = mid(J.knL, J.anL), r = mid(J.knR, J.anR), an = .072 * k + .02;
  ring('knL', l.x, l.y, l.z, an, .032 * k); ring('knR', r.x, r.y, r.z, an, .032 * k);
}
function suitSeams(f) {
  const J = f.rig.J, k = f.a.k, trim = M.rubber(0x2c2a24, .4);
  f.gear('chest', mesh(new THREE.BoxGeometry(.018 * k, .42 * k, .03 * k), trim, J.chest.x, J.chest.y - .08 * k, J.chest.z + .12 * k));
  const belt = mesh(new THREE.TorusGeometry(.16 * k, .012 * k, 6, 18), trim, J.pelvis.x, J.pelvis.y + .02 * k, J.pelvis.z);
  belt.rotation.x = Math.PI / 2; f.gear('pelvis', belt);
}
function scbaTank(a, J) {
  const g = new THREE.Group(), k = a.k, x = J.chest.x, y = J.chest.y - .02 * k, z = a.backZ - .085 * k;
  g.add(mesh(new THREE.BoxGeometry(.2 * k, .42 * k, .025 * k), M.paint(0x1d1d1d, .5), x, y, a.backZ - .02 * k));
  const t = mesh(new THREE.CapsuleGeometry(.075 * k, .36 * k, 8, 20), M.paint(0xc9c3b0, .35, .2), x, y, z); g.add(t);
  g.add(mesh(new THREE.CylinderGeometry(.03 * k, .03 * k, .06 * k, 12), M.metal(0xb5b5b5, .3), x, y - .27 * k, z));
  for (const sx of [-1, 1]) { // shoulder straps
    const s = mesh(new THREE.TorusGeometry(.13 * k, .014 * k, 6, 20, Math.PI * 1.1), M.rubber(0x202020, .7)); s.rotation.set(0, Math.PI / 2, -Math.PI * .55); s.position.set(x + sx * .075 * k, J.chest.y + .04 * k, (a.backZ + a.F.z) / 2 - .03 * k); g.add(s);
  }
  return g;
}

// ---------- suits ----------
// level: protection class (0 = dress-up only). Colours follow the concept art.
export const SUITS = [
  { id: 'D', level: 1, name: 'Level D', icon: '#c5a963' },
  { id: 'C', level: 2, name: 'Level C', icon: '#f1c51c' },
  { id: 'B', level: 3, name: 'Level B', icon: '#e8701e' },
  { id: 'A', level: 4, name: 'Level A', icon: '#ffd000' },
  { id: 'plague', level: 0, name: 'Plague doctor', icon: '#222', hist: true },
  { id: 'ww1', level: 0, name: 'WWI gas mask', icon: '#6b6a45', hist: true },
  { id: 'cold', level: 0, name: 'Cold War suit', icon: '#5b6355', hist: true },
  { id: 'cher', level: 0, name: 'Chernobyl worker', icon: '#eeeeea', hist: true },
];
export const SUIT = Object.fromEntries(SUITS.map(s => [s.id, s]));

const DRESS = {
  D(f) {
    const mat = M.canvas(0x9a8350);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .011, mat, 'D1'); f.shell(['body'], ['upper', 'fore', 'leg', 'body'], .014, mat, 'D2');
    f.shell(['body'], ['hand'], .005, M.leather(0x6b4f2e), 'D3'); f.boots(M.rubber(0x151515), 'D');
    return { hide: ['clothes', 'shoes'] };
  },
  C(f) {
    const mat = M.tyvek(0xf0c419);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .016, mat, 'C1'); f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], .02, mat, 'C2', { neck: .03 }); f.gear('head', hood(f.a, mat));
    f.shell(['body'], ['hand'], .007, M.rubber(0x2e5b2e, .55), 'C3'); f.boots(M.rubber(0x141414), 'C');
    f.gear('head', fullFaceMask(f.a, { canisters: 'side' }));
    return { hide: ['clothes', 'shoes', 'hair'] };
  },
  B(f) {
    const mat = M.coated(0xdc5f17, .42);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .02, mat, 'B1'); f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], .024, mat, 'B2', { neck: .034 }); f.gear('head', hood(f.a, mat));
    f.shell(['body'], ['hand'], .008, M.rubber(0x1f1f22, .5), 'B3'); f.boots(M.rubber(0x141414), 'B');
    f.gear('head', fullFaceMask(f.a, { canisters: 'reg' }));
    const tank = scbaTank(f.a, f.rig.J); f.gear('chest', tank);
    const hose = new THREE.Group(); hoseTo(hose, V3(f.a.C.x, f.a.F.y - f.a.R * .6, f.a.F.z), V3(f.rig.J.chest.x + .1 * f.a.k, f.rig.J.chest.y - .15 * f.a.k, f.a.backZ - .02), .012 * f.a.k * 1.6); f.gear('chest', hose);
    return { hide: ['clothes', 'shoes', 'hair'] };
  },
  A(f, col = 0xf3c300) {
    const boy = f.kind === 'eli';
    const mat = M.coated(col, boy ? .26 : .28, .55);
    const o1 = boy ? .042 : .036, o2 = boy ? .046 : .04;
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], o1, mat, 'A1v2' + col, { fore: .034 }, 8);
    f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], o2, mat, 'A2v2' + col, { fore: .038, neck: .055 });
    f.shell(['body'], ['hand'], boy ? .016 : .014, M.rubber(0x34552a, .5), 'A3v2');
    f.boots(M.rubber(0x161616), 'Av2', boy ? .048 : .042);
    f.gear('chest', encapHelmet(f.a, mat));
    f.gear('chest', encapScba(f.a, mat));
    chemTape(f); suitSeams(f);
    return { hide: ['clothes', 'shoes', 'hair'] };
  },
  plague(f) {
    const mat = M.leather(0x1c1a19);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .02, mat, 'P1'); f.shell(['body'], ['upper', 'fore', 'body'], .022, mat, 'P2');
    f.shell(['body'], ['hand'], .006, M.leather(0x2a2522), 'P3'); f.boots(M.leather(0x231d18), 'P');
    const a = f.a, J = f.rig.J, R = a.R, g = new THREE.Group();
    const skirt = mesh(new THREE.CylinderGeometry(R * 1.45, R * 2.6, (J.pelvis.y - J.knL.y) * 1.25, 28, 1, true), mat, J.pelvis.x, (J.pelvis.y + J.knL.y) / 2 + .01, J.pelvis.z); f.gear('pelvis', skirt);
    g.add(mesh(new THREE.CylinderGeometry(R * 2.1, R * 2.1, R * .06, 36), M.leather(0x141210), a.C.x, a.C.y + R * .62, a.C.z));
    g.add(mesh(new THREE.CylinderGeometry(R * .95, R * 1.05, R * .9, 28), M.leather(0x141210), a.C.x, a.C.y + R * 1.05, a.C.z));
    const beak = mesh(new THREE.ConeGeometry(R * .42, R * 1.9, 20), M.leather(0xcdb894)); beak.rotation.x = Math.PI / 2 + .25; beak.position.set(a.C.x, a.F.y - R * .25, a.C.z + R * 1.75); g.add(beak);
    const face = mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * .55), M.leather(0xcdb894)); face.rotation.x = Math.PI / 2; face.scale.set(R * .98, R * .55, R * 1.2); face.position.set(a.C.x, a.F.y, a.C.z + R * .55); g.add(face);
    for (const sx of [-1, 1]) g.add(mesh(new THREE.CircleGeometry(R * .2, 20), M.darkLens(), a.C.x + sx * R * .38, a.F.y + R * .22, a.C.z + R * 1.06)); // round glass eyes
    f.gear('head', g); return { hide: ['clothes', 'shoes'] };
  },
  ww1(f) {
    const mat = M.wool(0x6d6544);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .012, mat, 'W1'); f.shell(['body'], ['upper', 'fore', 'body'], .015, mat, 'W2');
    f.boots(M.leather(0x4a3424), 'W');
    const a = f.a, R = a.R, g = new THREE.Group();
    const dome = mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI * .42), M.paint(0x4f5134, .6, .3)); dome.scale.set(R * 1.15, R * .75, R * 1.2); dome.position.set(a.C.x, a.C.y + R * .45, a.C.z); g.add(dome);
    g.add(mesh(new THREE.CylinderGeometry(R * 1.75, R * 1.8, R * .05, 32), M.paint(0x4f5134, .6, .3), a.C.x, a.C.y + R * .55, a.C.z));
    g.add(fullFaceMask(a, { canisters: 'none', lens: 'round', body: M.canvas(0x7b7357) }));
    f.gear('head', g);
    const box = mesh(new THREE.BoxGeometry(.16 * a.k, .14 * a.k, .07 * a.k), M.canvas(0x6e6748), f.rig.J.chest.x, f.rig.J.chest.y - .1 * a.k, a.F.z - .02); f.gear('chest', box);
    return { hide: ['clothes', 'shoes'] };
  },
  cold(f) {
    const mat = M.rubber(0x59614f, .55);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .017, mat, 'K1'); f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], .02, mat, 'K2', { neck: .03 }); f.gear('head', hood(f.a, mat));
    f.shell(['body'], ['hand'], .007, M.rubber(0x3d4436), 'K3'); f.boots(M.rubber(0x2c3028), 'K');
    f.gear('head', fullFaceMask(f.a, { canisters: 'chin', lens: 'round', body: M.rubber(0x4b5145, .5) }));
    return { hide: ['clothes', 'shoes', 'hair'] };
  },
  cher(f) {
    const mat = M.cotton(0xecebe4);
    f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .012, mat, 'R1'); f.shell(['body'], ['upper', 'fore', 'body'], .015, mat, 'R2');
    f.shell(['body'], ['hand'], .006, M.cotton(0xe0ddd2), 'R3'); f.boots(M.rubber(0x252525), 'R');
    const a = f.a, R = a.R, g = new THREE.Group();
    const cap = mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * .5), mat); cap.scale.set(R * 1.1, R * .9, R * 1.12); cap.position.set(a.C.x, a.C.y + R * .1, a.C.z - R * .05); g.add(cap);
    const resp = mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), M.cotton(0xf4f3ee)); resp.rotation.x = Math.PI / 2; resp.scale.set(R * .48, R * .36, R * .5); resp.position.set(a.C.x, a.F.y - R * .38, a.C.z + R * .78); g.add(resp);
    f.gear('head', g); return { hide: ['clothes', 'shoes'] };
  },
};

export class Figure {
  constructor(kind) {
    this.kind = kind;
    if (!PARTS[kind]) PARTS[kind] = collectParts(person(kind));
    this.rig = new Rig(PARTS[kind], JOINTS[kind]);
    this.a = anchors(kind, this.rig);
    this.root = new THREE.Group(); this.root.add(this.rig.root);
    this.outfits = {}; this.suit = null; this._cur = null;
    this.speed = 0; this.heading = 0;
  }
  partsOf(cat) { return Object.values(this.rig.parts).filter(p => p.cat === cat).map(p => p.name); }
  shell(cats, regions, off, mat, key, offsets = {}, smooth = 0) {
    const names = cats.flatMap(c => this.partsOf(c));
    const ms = this.rig.shell(names, regions, off, mat, { offsets, smooth, key: key && this.kind + key });
    this._cur.push(...ms); return ms;
  }
  boots(mat, key, off = .018) { this.shell(['clothes'], ['shin', 'foot'], off, mat, 'boot' + key + off); this.shell(['shoes'], 'all', off * .55, mat, 'shoe' + key + off); }
  gear(bone, obj) { obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.rig.attach(bone, obj); this._cur.push(obj); return obj; }
  dress(id, opt) {
    if (id !== 'street' && id !== 'infected' && !DRESS[id]) id = 'red';
    if (this.suit === id) return;
    if (this.suit && this.outfits[this.suit]) for (const o of this.outfits[this.suit].objs) o.visible = false;
    if (!this.outfits[id]) {
      this._cur = [];
      const info = id === 'street' ? { hide: [] } : id === 'infected' ? this.infectedLook() : DRESS[id](this, opt);
      this.outfits[id] = { objs: this._cur, hide: new Set(info.hide) };
    }
    const of = this.outfits[id];
    for (const o of of.objs) o.visible = true;
    for (const p of Object.values(this.rig.parts)) this.rig.meshes[p.name].visible = !of.hide.has(p.cat);
    this.suit = id;
  }
  // kid-safe infected: greyish-green tired skin, dusty clothes. No wounds or gore.
  infectedLook() {
    for (const p of Object.values(this.rig.parts)) {
      const m = this.rig.meshes[p.name], src = m.material; if (!src || p.cat === 'eyes') continue;
      const c = src.clone(); m.material = c;
      if (p.cat === 'body') { c.color = new THREE.Color(0x9cab8f); c.roughness = .75; }
      else if (p.cat === 'clothes' || p.cat === 'shoes') { c.color = new THREE.Color(0x857b6a); c.roughness = 1; }
      else if (p.cat === 'hair') c.color = new THREE.Color(0x8a8378);
    }
    return { hide: [] };
  }
  update(dt, speed, opts) { this.rig.update(dt, speed, opts); }
  sit(dt, opts) { this.rig.sit(dt, opts); }
}
export { DRESS };


// ---------- Anthrax Island sealed field suits (Rebuild Pass 2) ----------
// Naturally seated draped hood + shoulder mantle, clear curved polycarbonate visor,
// snug taped cuffs, sculpted gloves & lugged field boots, and readable faces inside.
function clearHood(a, mat, trim = 0x222528) {
  const g = new THREE.Group(), R = a.R, C = a.C.clone().add(V3(0, R * .03, -R * .08));
  const sc = [R * 1.15, R * 1.24, R * 1.22];
  // Outer hood shell with wide curved face opening + crystal-clear visor
  windowSphere(g, C, sc, .82, .56, 2.04, Math.PI * .84, mat, M.visor(.14));
  // Thin molded rubber gasket seated flush around the face-shield opening
  const rim = mesh(new THREE.TorusGeometry(R * .74, R * .042, 10, 36), M.rubber(trim, .5));
  rim.scale.set(1.02, 1.06, .75);
  rim.position.set(C.x, C.y - R * .03, C.z + R * .98);
  g.add(rim);
  // Snug rounded hood-to-shoulder collar (seats smoothly onto shoulders without stiff flaring)
  const mantle = mesh(new THREE.CylinderGeometry(R * .94, R * 1.20, R * .36, 24, 1, true), mat);
  mantle.scale.set(1.10, 1.0, .94);
  mantle.position.set(C.x, C.y - R * 1.12, C.z - R * .02);
  g.add(mantle);
  // Subtle dark neck-seam trim ring at base of hood
  const seam = mesh(new THREE.TorusGeometry(R * 1.02, R * .036, 8, 28), M.rubber(trim, .55));
  seam.rotation.x = Math.PI / 2;
  seam.scale.set(1.12, .92, 1);
  seam.position.set(C.x, C.y - R * 1.02, C.z + R * .02);
  g.add(seam);
  return g;
}

function backpackTank(a, J, col = 0xb9bcc0) {
  const g = new THREE.Group(), k = a.k, x = J.chest.x, y = J.chest.y - .02 * k, z = a.backZ - .085 * k;
  g.add(mesh(new THREE.BoxGeometry(.18 * k, .38 * k, .025 * k), M.rubber(0x1b1d20, .65), x, y, a.backZ - .02 * k));
  g.add(mesh(new THREE.CapsuleGeometry(.072 * k, .32 * k, 8, 20), M.metal(col, .36), x, y, z));
  g.add(mesh(new THREE.CylinderGeometry(.026 * k, .026 * k, .05 * k, 12), M.metal(0x6e7276, .35), x, y - .23 * k, z));
  const st1 = mesh(new THREE.TorusGeometry(.074 * k, .01 * k, 6, 18), M.rubber(0x1a1c1e, .7), x, y + .08 * k, z); st1.rotation.x = Math.PI / 2; g.add(st1);
  const st2 = mesh(new THREE.TorusGeometry(.074 * k, .01 * k, 6, 18), M.rubber(0x1a1c1e, .7), x, y - .08 * k, z); st2.rotation.x = Math.PI / 2; g.add(st2);
  return g;
}

function tankHose(a, J) {
  const g = new THREE.Group(), k = a.k;
  const p0 = V3(J.chest.x + .05 * k, J.chest.y + .18 * k, a.backZ - .09 * k);
  const p1 = V3(J.chest.x + .14 * k, a.C.y - a.R * 1.25, a.C.z - a.R * .85);
  const p2 = V3(a.C.x + a.R * .65, a.C.y - a.R * 1.12, a.C.z - a.R * .15);
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p1, p2]), 20, .012 * k, 8), M.rubber(0x151515, .55)));
  return g;
}

// Snug chemical-tape cuffs at wrists and boot tops
function suitTape(f) {
  const J = f.rig.J, k = f.a.k;
  const tape = M.paint(0xd6cea8, .55), edge = M.paint(0x7c7456, .65);
  const cuff = (bone, x, y, z, r, h, dir) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(r, r * 1.03, h, 16, 1, true), tape));
    for (const s of [-.46, .46]) {
      const tr = mesh(new THREE.TorusGeometry(r * 1.01, .003 * k, 6, 16), edge, 0, h * s, 0);
      tr.rotation.x = Math.PI / 2; g.add(tr);
    }
    g.position.set(x, y, z);
    if (dir) g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    f.gear(bone, g);
  };
  for (const s of ['L', 'R']) {
    const el = J['el' + s], wr = J['wr' + s];
    const dir = new THREE.Vector3(wr.x - el.x, wr.y - el.y, wr.z - el.z);
    cuff('wr' + s, wr.x - dir.x * .06, wr.y - dir.y * .06, wr.z - dir.z * .06, .042 * k, .034 * k, dir);
    const kn = J['kn' + s], an = J['an' + s];
    const ldir = new THREE.Vector3(an.x - kn.x, an.y - kn.y, an.z - kn.z);
    cuff('kn' + s, an.x - ldir.x * .30, an.y - ldir.y * .30, an.z - ldir.z * .30, .065 * k, .036 * k, ldir);
  }
}

function chestPatch(f, col) {
  const J = f.rig.J, k = f.a.k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.07 * k, .042 * k, .012 * k), M.paint(col, .65), J.chest.x + .072 * k, J.chest.y - .015 * k, J.chest.z + .125 * k));
}

function armStripe(f, col) {
  const J = f.rig.J, k = f.a.k;
  for (const s of ['L', 'R']) {
    const sh = J['sh' + s], el = J['el' + s];
    const ux = (sh.x + el.x) * .5, uy = (sh.y + el.y) * .5, uz = (sh.z + el.z) * .5;
    const band = mesh(new THREE.CylinderGeometry(.055 * k, .052 * k, .055 * k, 16, 1, true), M.paint(col, .55), ux, uy, uz);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(el.x - sh.x, el.y - sh.y, el.z - sh.z).normalize());
    f.gear('sh' + s, band);
  }
}

// Field-suit detailing: storm-flap zipper, belt, chest pocket, reflective stripes, sculpted gloves & lugged field boots
function fieldDetails(f, col) {
  const J = f.rig.J, k = f.a.k, boy = f.kind === 'eli';
  const dark = M.rubber(0x1b1c1e, .62);
  const bootM = M.rubber(0x212326, .66);
  const soleM = M.rubber(0x101113, .90);
  const gloveM = M.rubber(0x1f2226, .58);
  const refl = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, roughness: .38, metalness: .22, emissive: 0x2c3034, emissiveIntensity: .18 });
  const seam = M.paint(new THREE.Color(col).multiplyScalar(.72).getHex(), .75);
  const cx = J.chest.x, pelvisY = J.pelvis.y;

  // Waist belt with metallic buckle
  const bw = (boy ? .142 : .162) * k;
  const belt = mesh(new THREE.CylinderGeometry(bw, bw * 1.02, .042 * k, 24, 1, true), dark, J.pelvis.x, pelvisY + .065 * k, J.pelvis.z);
  belt.scale.z = .78; f.gear('pelvis', belt);
  const buckle = mesh(new THREE.BoxGeometry(.044 * k, .034 * k, .012 * k), M.metal(0x888c90, .38), J.pelvis.x, pelvisY + .065 * k, J.pelvis.z + bw * .80);
  f.gear('pelvis', buckle);

  // Chest pocket with flap + storm-flap front zipper
  const front = J.chest.z + (boy ? .098 : .122) * k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.068 * k, .076 * k, .016 * k), seam, cx - .068 * k, J.chest.y - .025 * k, front));
  f.gear('chest', mesh(new THREE.BoxGeometry(.072 * k, .020 * k, .018 * k), dark, cx - .068 * k, J.chest.y + .014 * k, front + .002 * k));
  const zipTop = J.neck.y - .02 * k, zipBot = pelvisY + .09 * k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.016 * k, zipTop - zipBot, .009 * k), seam, cx, (zipTop + zipBot) / 2, front + .003 * k));
  f.gear('chest', mesh(new THREE.BoxGeometry(.007 * k, zipTop - zipBot, .011 * k), dark, cx, (zipTop + zipBot) / 2, front + .005 * k));

  // Shoulder straps over the chest
  for (const sx of [-1, 1]) {
    const st = mesh(new THREE.BoxGeometry(.032 * k, .25 * k, .014 * k), dark, cx + sx * .072 * k, J.chest.y + .02 * k, front - .004 * k);
    st.rotation.z = sx * .07; f.gear('chest', st);
  }

  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? 1 : -1;
    // Upper arm reflective safety band
    const sh = J['sh' + s], el = J['el' + s];
    const ux = sh.x + (el.x - sh.x) * .56, uy = sh.y + (el.y - sh.y) * .56, uz = sh.z + (el.z - sh.z) * .56;
    const band = mesh(new THREE.CylinderGeometry(.054 * k, .052 * k, .03 * k, 16, 1, true), refl, ux, uy, uz);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(el.x - sh.x, el.y - sh.y, el.z - sh.z).normalize());
    f.gear('sh' + s, band);

    // Sculpted glove: gauntlet cuff, contoured palm & thumb
    const wr = J['wr' + s], tip = J['tip' + s];
    const hdir = new THREE.Vector3(tip.x - wr.x, tip.y - wr.y, tip.z - wr.z);
    const palm = mesh(new THREE.SphereGeometry(1, 12, 10), gloveM, wr.x + hdir.x * .42, wr.y + hdir.y * .42, wr.z + hdir.z * .42);
    palm.scale.set(.034 * k, .048 * k, .026 * k);
    f.gear('wr' + s, palm);
    const thumb = mesh(new THREE.CapsuleGeometry(.011 * k, .026 * k, 4, 8), gloveM, wr.x + hdir.x * .32 - sx * .018 * k, wr.y + hdir.y * .32, wr.z + .022 * k);
    thumb.rotation.set(.4, 0, -sx * .45);
    f.gear('wr' + s, thumb);

    // Lower leg reflective band + reinforced knee pad
    const kn = J['kn' + s], an = J['an' + s], toe = J['toe' + s];
    const lx = kn.x + (an.x - kn.x) * .45, ly = kn.y + (an.y - kn.y) * .45, lz = kn.z + (an.z - kn.z) * .45;
    const lb = mesh(new THREE.CylinderGeometry(.064 * k, .060 * k, .03 * k, 16, 1, true), refl, lx, ly, lz);
    lb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(an.x - kn.x, an.y - kn.y, an.z - kn.z).normalize());
    f.gear('kn' + s, lb);
    const kpad = mesh(new THREE.SphereGeometry(.048 * k, 12, 8), seam, kn.x, kn.y, kn.z + .034 * k);
    kpad.scale.set(1.0, 1.15, .65); f.gear('kn' + s, kpad);

    // Sculpted field boot: fitted ankle cuff, heel counter, rounded toe cap, thick lugged rubber sole
    const midZ = (an.z + toe.z) * .5 + .012 * k;
    const cuff = mesh(new THREE.CylinderGeometry(.061 * k, .056 * k, .14 * k, 16), bootM, an.x, an.y + .06 * k, an.z);
    f.gear('an' + s, cuff);
    const cuffRim = mesh(new THREE.TorusGeometry(.061 * k, .009 * k, 8, 18), dark, an.x, an.y + .125 * k, an.z);
    cuffRim.rotation.x = Math.PI / 2; f.gear('an' + s, cuffRim);
    const vamp = mesh(new THREE.SphereGeometry(1, 14, 10), bootM, an.x, .048 * k, midZ);
    vamp.scale.set(.056 * k, .044 * k, .118 * k); f.gear('an' + s, vamp);
    const toeCap = mesh(new THREE.SphereGeometry(1, 12, 8), soleM, an.x, .038 * k, toe.z + .018 * k);
    toeCap.scale.set(.052 * k, .034 * k, .052 * k); f.gear('an' + s, toeCap);
    const heel = mesh(new THREE.CylinderGeometry(.048 * k, .050 * k, .062 * k, 12), bootM, an.x, .045 * k, an.z - .022 * k);
    f.gear('an' + s, heel);
    const sole = mesh(new THREE.BoxGeometry(.108 * k, .024 * k, .235 * k), soleM, an.x, .012 * k, midZ + .006 * k);
    f.gear('an' + s, sole);
  }
}

// Distinct, expressive faces inside the clear hoods (hair strictly tucked inside brow so ZERO clipping out the back!)
const LOOKS = {
  charlie: { hair: 0x6e4b2a, style: 'boy',   brow: 0x56391e, beard: null },
  james:   { hair: 0x2a211c, style: 'short', brow: 0x241b16, beard: 0x2c221b },
  michael: { hair: 0x8e8e88, style: 'short', brow: 0x6e6e68, beard: 0x8a8a84 },
  nathan:  { hair: 0x1e1813, style: 'crop',  brow: 0x1a1410, beard: 0x231b15 },
  pip:     { hair: 0xb06d35, style: 'swept', brow: 0x8a5226, beard: null },
};

function faceLook(f, look) {
  // Gently brighten head skin & eyes so faces read clearly and warmly behind the clear visor
  for (const p of Object.values(f.rig.parts)) {
    if (p.cat !== 'body' && p.cat !== 'eyes') continue;
    const m = f.rig.meshes[p.name];
    if (!m || !m.material || m.material.userData._faceLit) continue;
    const mat = m.material.clone();
    mat.userData._faceLit = true;
    if (p.cat === 'body') {
      mat.roughness = Math.min(mat.roughness ?? .7, .64);
      mat.emissive = new THREE.Color(0x281c14);
      mat.emissiveIntensity = .18;
    } else if (p.cat === 'eyes') {
      mat.roughness = .15;
      mat.emissive = new THREE.Color(0x181818);
      mat.emissiveIntensity = .15;
    }
    m.material = mat;
  }
  if (!look) return;
  const a = f.a, R = a.R, C = a.C;
  // Subtle forehead hair fringe tucked strictly inside the front upper visor opening (never pokes through hood!)
  const hairM = new THREE.MeshStandardMaterial({ color: look.hair, roughness: .92 });
  const fringe = mesh(new THREE.SphereGeometry(1, 16, 10), hairM);
  fringe.scale.set(R * .62, R * .22, R * .34);
  fringe.position.set(C.x, C.y + R * .54, C.z + R * .48);
  if (look.style === 'swept') fringe.rotation.z = .14;
  f.gear('head', fringe);

  // Sculpted lower-jaw beard for bearded adult crew (tucked neatly along chin/jawline, never blocking mouth/eyes)
  if (look.beard) {
    const bm = new THREE.MeshStandardMaterial({ color: look.beard, roughness: .96 });
    const beard = mesh(new THREE.SphereGeometry(1, 16, 10), bm);
    beard.scale.set(R * .54, R * .34, R * .44);
    beard.position.set(C.x, a.F.y - R * .48, C.z + R * .36);
    f.gear('head', beard);
  }
}

function sealedSuit(f, col, { tank = false, stripe = null, patch = null, rough = .68 } = {}) {
  const boy = f.kind === 'eli';
  const mat = M.coated(col, rough, .9); // 512px procedural fabric wrinkles, seams & matte-rubbery field finish
  f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], boy ? .020 : .018, mat, 'S1v3' + col, { fore: .017 }, 5);
  f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], boy ? .024 : .021, mat, 'S2v3' + col, { fore: .019, neck: .032 });
  f.shell(['body'], ['hand'], .009, M.rubber(0x1f2226, .58), 'S3v3');
  f.boots(M.rubber(0x212326, .66), 'Sdark3', boy ? .019 : .017);
  f.gear('head', clearHood(f.a, mat));
  if (tank) { f.gear('chest', backpackTank(f.a, f.rig.J)); f.gear('chest', tankHose(f.a, f.rig.J)); }
  suitTape(f);
  if (stripe) armStripe(f, stripe);
  if (patch) chestPatch(f, patch);
  fieldDetails(f, col);
  faceLook(f, f.look);
  return { hide: ['clothes', 'shoes', 'hair'] };
}

export const ISLAND_SUITS = {
  yellow: { col: 0xf2b90c, name: 'Yellow sealed suit', level: 'A' },
  blue:   { col: 0x2f86d6, name: 'Blue sealed suit',   level: 'B' },
  white:  { col: 0xe9e7df, name: 'White suit',         level: 'C' },
  olive:  { col: 0x5f6b34, name: 'Olive sealed suit',  level: 'A' },
  orange: { col: 0xe85a1b, name: 'Orange sealed suit', level: 'B' },
};
DRESS.yellow = (f) => sealedSuit(f, ISLAND_SUITS.yellow.col, { tank: true });
DRESS.blue   = (f) => sealedSuit(f, ISLAND_SUITS.blue.col,   { tank: true });
DRESS.white  = (f) => sealedSuit(f, ISLAND_SUITS.white.col,  { tank: true, stripe: 0xe0641c, patch: 0xe0641c });
DRESS.olive  = (f) => sealedSuit(f, ISLAND_SUITS.olive.col,  { tank: true, rough: .74 });
DRESS.orange = (f) => sealedSuit(f, ISLAND_SUITS.orange.col, { tank: true, stripe: 0x22303c, patch: 0x22303c });

// ---------- Crew friends: slim white Tyvek coverall + Soviet GP-5 (ShM-62) helmet-mask ----------
// Form-fitting pale grey-olive rubber hood that covers the whole head (no hair/beard visible), twin round
// chrome-bezel eyepieces, ribbed snout with the grey exhale-valve housing, and the olive-drab filter canister
// screwed into the bottom of the snout under the chin.
let _gp5g = null;
function gp5Glass() { return _gp5g || (_gp5g = new THREE.MeshBasicMaterial({ color: 0x1a2226 })); }
function gp5Mask(a) {
  const g = new THREE.Group(), R = a.R, C = a.C;
  const rub = M.rubber(0x8c9084, .52);
  const rubDk = M.rubber(0x767b6f, .56);
  const chrome = M.metal(0xa4a8ab, .32);
  const steel = M.metal(0x8d918c, .42);
  const olive = M.paint(0x4b563c, .48, .35);
  const oliveDk = M.paint(0x3b452f, .52, .3);
  const cx = C.x, cy = C.y + R * .02, cz = C.z - R * .08;
  const sx = R * 1.15, sy = R * 1.24, sz = R * 1.24; // large enough that the skull/ears never poke through the back
  // helmet-mask shell hugging the skull
  const helm = mesh(new THREE.SphereGeometry(1, 40, 30), rub, cx, cy, cz); helm.scale.set(sx, sy, sz); g.add(helm);
  // neck skirt flaring slightly down to the collar
  const neck = mesh(new THREE.CylinderGeometry(R * .80, R * .98, R * .78, 32, 1, true), rub, cx, C.y - R * 1.02, cz + R * .02); g.add(neck);
  const hem = mesh(new THREE.TorusGeometry(R * .98, R * .035, 8, 32), rubDk, cx, C.y - R * 1.40, cz + R * .02); hem.rotation.x = Math.PI / 2; g.add(hem);
  // molded seam running over the crown and down the back (ShM-62 mould line)
  const seamPts = [];
  for (let i = 0; i <= 24; i++) { const t = -Math.PI * .08 + (Math.PI * 1.02) * i / 24; seamPts.push(V3(cx, cy + Math.cos(t) * sy * 1.005, cz - Math.sin(t) * sz * 1.005)); }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 32, R * .018, 6), rubDk));
  // subtle brow ridge above the eyepieces
  const brow = mesh(new THREE.TorusGeometry(R * .62, R * .035, 8, 28, Math.PI * .9), rubDk, cx, cy + R * .40, cz + sz * .70); brow.rotation.z = Math.PI * .05; brow.scale.set(1.1, .55, 1); g.add(brow);

  // point on the helmet surface along a direction from its centre
  const surf = (dx, dy, dz, k = 1) => { const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; return V3(cx + dx * sx * k, cy + dy * sy * k, cz + dz * sz * k); };
  const eyeY = a.F.y + R * .20;
  for (const s of [-1, 1]) {
    const p = surf(s * R * .40, eyeY - cy, R * 1.0, .985);
    const n = V3((p.x - cx) / (sx * sx), (p.y - cy) / (sy * sy), (p.z - cz) / (sz * sz)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), n);
    const put = (o, d) => { o.quaternion.copy(q); o.position.copy(p).addScaledVector(n, d); g.add(o); return o; };
    // recessed rubber socket, chrome bezel ring, dark reflective glass, thin inner retaining ring
    put(mesh(new THREE.CylinderGeometry(R * .30, R * .33, R * .10, 28), rubDk), -R * .03).rotateX(Math.PI / 2);
    put(mesh(new THREE.TorusGeometry(R * .265, R * .045, 10, 32), chrome), R * .025);
    put(mesh(new THREE.CircleGeometry(R * .25, 32), gp5Glass()), R * .012);
    put(mesh(new THREE.TorusGeometry(R * .225, R * .012, 6, 28), steel), R * .02);
  }

  // snout: ribbed rubber nose/mouth piece flowing into the grey metal valve housing
  const fy = a.F.y, nz = cz + sz;
  const snout = mesh(new THREE.SphereGeometry(1, 24, 16), rub, cx, fy - R * .36, nz - R * .30); snout.scale.set(R * .46, R * .40, R * .52); g.add(snout);
  for (let i = 0; i < 3; i++) { const rb = mesh(new THREE.TorusGeometry(R * (.30 - i * .02), R * .018, 6, 24), rubDk, cx, fy - R * .30 - i * R * .07, nz + R * (.02 + i * .05)); rb.rotation.x = .35; rb.scale.y = .8; g.add(rb); }
  const house = mesh(new THREE.CylinderGeometry(R * .27, R * .29, R * .34, 28), steel, cx, fy - R * .58, nz + R * .20); house.rotation.x = Math.PI / 2 - .25; g.add(house);
  const houseRim = mesh(new THREE.TorusGeometry(R * .28, R * .03, 8, 28), chrome, cx, fy - R * .62, nz + R * .36); houseRim.rotation.x = -.25; g.add(houseRim);
  const cap = mesh(new THREE.CylinderGeometry(R * .25, R * .25, R * .05, 28), M.paint(0xa7aaa4, .45, .3), cx, fy - R * .63, nz + R * .39); cap.rotation.x = Math.PI / 2 - .25; g.add(cap);
  for (let i = -2; i <= 2; i++) { const sl = mesh(new THREE.BoxGeometry(R * .36, R * .018, R * .012), M.paint(0x4a4d49, .6, .2), cx, fy - R * .63 + i * R * .075, nz + R * .42); sl.rotation.x = -.25; g.add(sl); }
  // threaded connector + olive filter canister hanging straight down under the chin
  const conn = mesh(new THREE.CylinderGeometry(R * .17, R * .17, R * .22, 20), steel, cx, fy - R * .80, nz + R * .16); g.add(conn);
  const canY = fy - R * 1.12, canZ = nz + R * .16;
  const can = mesh(new THREE.CylinderGeometry(R * .40, R * .40, R * .50, 32), olive, cx, canY, canZ); g.add(can);
  const canTop = mesh(new THREE.CylinderGeometry(R * .30, R * .40, R * .08, 32), olive, cx, canY + R * .28, canZ); g.add(canTop);
  const canBot = mesh(new THREE.CylinderGeometry(R * .40, R * .37, R * .05, 32), oliveDk, cx, canY - R * .27, canZ); g.add(canBot);
  for (const yy of [-.12, .02, .16]) { const rb = mesh(new THREE.TorusGeometry(R * .405, R * .018, 6, 32), oliveDk, cx, canY + R * yy, canZ); rb.rotation.x = Math.PI / 2; g.add(rb); }
  const intake = mesh(new THREE.CylinderGeometry(R * .13, R * .13, R * .02, 20), M.paint(0x14160f, .8), cx, canY - R * .30, canZ); g.add(intake);
  return g;
}

function tyvekGp5(f, badge = null, mask = true) {
  const mat = M.tyvek(0xeeefe9);
  f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], .009, mat, 'GP1', { fore: .008 }, 3);
  f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], .011, mat, 'GP2', { fore: .009, neck: .014 }, 3);
  f.shell(['body'], ['hand'], .006, M.rubber(0x23262a, .6), 'GP3');
  f.boots(M.rubber(0x1d1f22, .7), 'GP', .012);
  if (mask) f.gear('head', gp5Mask(f.a));
  const J = f.rig.J, k = f.a.k;
  const elastic = M.cotton(0xdcdcd4);
  // simple elastic wrist & ankle cuffs
  for (const s of ['L', 'R']) {
    const el = J['el' + s], wr = J['wr' + s];
    const d = V3(wr.x - el.x, wr.y - el.y, wr.z - el.z);
    const c = mesh(new THREE.CylinderGeometry(.040 * k, .041 * k, .030 * k, 16, 1, true), elastic, wr.x - d.x * .10, wr.y - d.y * .10, wr.z - d.z * .10);
    c.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); f.gear('wr' + s, c);
    const kn = J['kn' + s], an = J['an' + s];
    const ld = V3(an.x - kn.x, an.y - kn.y, an.z - kn.z);
    const ac = mesh(new THREE.CylinderGeometry(.058 * k, .060 * k, .032 * k, 16, 1, true), elastic, an.x - ld.x * .22, an.y - ld.y * .22, an.z - ld.z * .22);
    ac.quaternion.setFromUnitVectors(V3(0, 1, 0), ld.clone().normalize()); f.gear('kn' + s, ac);
  }
  // clean front zipper seam from collar to crotch
  const front = J.chest.z + .098 * k + .012;
  const zipTop = J.neck.y - .005 * k, zipBot = J.pelvis.y - .10 * k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.012 * k, zipTop - zipBot, .006 * k), M.paint(0xc9c9c1, .8), J.chest.x, (zipTop + zipBot) / 2, front));
  f.gear('chest', mesh(new THREE.BoxGeometry(.004 * k, zipTop - zipBot, .007 * k), M.paint(0x9a9a92, .7), J.chest.x, (zipTop + zipBot) / 2, front + .001 * k));
  f.gear('chest', mesh(new THREE.BoxGeometry(.014 * k, .022 * k, .008 * k), M.metal(0xa0a3a6, .4), J.chest.x, zipTop - .03 * k, front + .003 * k));
  // tiny coloured chest ID patch so each friend stays distinguishable (very subtle)
  if (badge) f.gear('chest', mesh(new THREE.BoxGeometry(.040 * k, .026 * k, .006 * k), M.paint(badge, .8), J.chest.x + .060 * k, J.chest.y + .02 * k, front + .002 * k));
  // plain white coverall (no mask): Charlie's own hair and face stay visible
  return { hide: mask ? ['clothes', 'shoes', 'hair'] : ['clothes', 'shoes'] };
}
DRESS.gp5 = (f) => tyvekGp5(f, null);
DRESS.gp5_james = (f) => tyvekGp5(f, 0x5f6b34);
DRESS.gp5_michael = (f) => tyvekGp5(f, 0x6d7f8c);
DRESS.gp5_nathan = (f) => tyvekGp5(f, 0xb5652f);
DRESS.gp5_pip = (f) => tyvekGp5(f, 0x2f6fa8);

// ---------- Charlie's suit choices (picker at start + shirt button in play) ----------
DRESS.red   = (f) => sealedSuit(f, 0xb3232a, { tank: true });          // rich red puffy sealed suit
DRESS.green = (f) => sealedSuit(f, 0x1f4a2c, { tank: true, rough: .72 }); // dark green puffy sealed suit
DRESS.plain = (f) => tyvekGp5(f, null, false);                         // slim white coverall, bare head
