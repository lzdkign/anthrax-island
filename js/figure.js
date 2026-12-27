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

// ---------- Anthrax Island sealed suits (clear hood window, kids' faces visible, concept colours) ----------
function clearHood(a, mat, trim = 0x23262a) {
  const g = new THREE.Group(), R = a.R, C = a.C.clone().add(V3(0, R * .04, -R * .05));
  const sc = [R * 1.12, R * 1.3, R * 1.2];
  windowSphere(g, C, sc, .84, .52, 2.08, Math.PI * .8, mat, M.visor(.2));
  // black rubber seal around the window
  const rim = mesh(new THREE.TorusGeometry(R * .8, R * .075, 8, 36), M.rubber(trim, .45));
  rim.scale.set(1.0, 1.08, 1); rim.position.set(C.x, C.y - R * .02, C.z + R * 1.02); g.add(rim);
  // collar / neck seal
  const col = mesh(new THREE.CylinderGeometry(R * .98, R * 1.2, R * .42, 28, 1, true), M.rubber(trim, .5)); col.position.set(C.x, C.y - R * 1.22, C.z - R * .04); g.add(col);
  return g;
}
function backpackTank(a, J, col = 0xb9bcc0) {
  const g = new THREE.Group(), k = a.k, x = J.chest.x, y = J.chest.y - .02 * k, z = a.backZ - .09 * k;
  g.add(mesh(new THREE.CapsuleGeometry(.078 * k, .34 * k, 8, 20), M.metal(col, .38), x, y, z));
  g.add(mesh(new THREE.CylinderGeometry(.028 * k, .028 * k, .05 * k, 12), M.metal(0x777777, .3), x, y - .25 * k, z));
  for (const sx of [-1, 1]) { const s = mesh(new THREE.BoxGeometry(.035 * k, .34 * k, .02 * k), M.rubber(0x1b1b1b, .7), x + sx * .085 * k, J.chest.y - .0 * k, J.chest.z + .1 * k); g.add(s); }
  return g;
}
function tankHose(a, J) {
  const g = new THREE.Group(), k = a.k;
  const p0 = V3(J.chest.x + .05 * k, J.chest.y + .2 * k, a.backZ - .1 * k);
  const p1 = V3(J.chest.x + .15 * k, a.C.y - a.R * 1.3, a.C.z - a.R * .9);
  const p2 = V3(a.C.x + a.R * .7, a.C.y - a.R * 1.15, a.C.z - a.R * .2);
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p1, p2]), 24, .014 * k, 8), M.rubber(0x151515, .5)));
  return g;
}
function suitTape(f) {
  const J = f.rig.J, k = f.a.k, tape = M.paint(0xd8d2b8, .55);
  const band = (bone, x, y, z, r, h) => { f.gear(bone, mesh(new THREE.CylinderGeometry(r, r, h, 16, 1, true), tape, x, y, z)); };
  band('wrL', J.wrL.x, J.wrL.y + .03 * k, J.wrL.z, .05 * k, .035 * k);
  band('wrR', J.wrR.x, J.wrR.y + .03 * k, J.wrR.z, .05 * k, .035 * k);
  for (const s of ['L', 'R']) { const an = J['an' + s]; band('an' + s, an.x, an.y + .1 * k, an.z, .075 * k, .04 * k); }
}
function chestPatch(f, col) {
  const J = f.rig.J, k = f.a.k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.075 * k, .045 * k, .012 * k), M.paint(col, .6), J.chest.x + .075 * k, J.chest.y - .02 * k, J.chest.z + .135 * k));
}
function armStripe(f, col) {
  const J = f.rig.J, k = f.a.k;
  for (const [b, x] of [['shL', J.shL.x], ['elL', J.elL.x], ['shR', J.shR.x], ['elR', J.elR.x]]) {
    const y0 = b.startsWith('sh') ? (J[b].y + (b === 'shL' ? J.elL.y : J.elR.y)) / 2 : ((b === 'elL' ? J.elL.y : J.elR.y) + (b === 'elL' ? J.wrL.y : J.wrR.y)) / 2;
    const z = J[b].z;
    f.gear(b, mesh(new THREE.CylinderGeometry(.052 * k, .052 * k, .2 * k, 14, 1, true), M.paint(col, .5), J[b].x + (b.endsWith('L') ? .012 : -.012) * k, y0, z));
  }
}

// ---------- exterior pass: field-suit details (ripstop seams, belt, pockets, reflective bands, boots) ----------
function ripstopize(mat) {
  if (mat.userData.ripstop) return mat;
  const m = mat.clone(); m.userData.ripstop = true;
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', [
      '#include <map_fragment>',
      'vec2 rg = vMapUv * 26.0; vec2 rf = abs(fract(rg) - 0.5);',
      'float grid = smoothstep(0.44, 0.5, max(rf.x, rf.y));',
      'diffuseColor.rgb *= 1.0 - grid * 0.10;',
      'float crease = sin(vMapUv.y * 90.0 + sin(vMapUv.x * 40.0) * 2.0) * 0.5 + 0.5;',
      'diffuseColor.rgb *= 0.95 + crease * 0.07;',
    ].join('\n'));
  };
  m.customProgramCacheKey = () => 'ripstop';
  return m;
}
function fieldDetails(f, col) {
  const J = f.rig.J, k = f.a.k, boy = f.kind === 'eli';
  const dark = M.rubber(0x1a1b1d, .55), refl = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: .35, metalness: .25, emissive: 0x33383c, emissiveIntensity: .25 });
  const seam = M.paint(new THREE.Color(col).multiplyScalar(.72).getHex(), .7);
  const cx = J.chest.x, pelvisY = J.pelvis.y;
  // waist belt with buckle
  const bw = (boy ? .15 : .17) * k * 1.0;
  const belt = mesh(new THREE.CylinderGeometry(bw, bw * 1.02, .045 * k, 24, 1, true), dark, J.pelvis.x, pelvisY + .07 * k, J.pelvis.z); belt.scale.z = .78; f.gear('pelvis', belt);
  const buckle = mesh(new THREE.BoxGeometry(.045 * k, .035 * k, .012 * k), M.metal(0x8a8d90, .35), J.pelvis.x, pelvisY + .07 * k, J.pelvis.z + bw * .8); f.gear('pelvis', buckle);
  // chest pocket with flap + small badge
  const front = J.chest.z + (boy ? .105 : .13) * k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.07 * k, .08 * k, .018 * k), seam, cx - .07 * k, J.chest.y - .03 * k, front));
  f.gear('chest', mesh(new THREE.BoxGeometry(.074 * k, .022 * k, .02 * k), dark, cx - .07 * k, J.chest.y + .012 * k, front + .002 * k));
  // front zip line from collar to waist
  const zipTop = J.neck.y - .02 * k, zipBot = pelvisY + .1 * k;
  f.gear('chest', mesh(new THREE.BoxGeometry(.012 * k, zipTop - zipBot, .008 * k), dark, cx, (zipTop + zipBot) / 2, front + .004 * k));
  // reflective bands around upper arms and thighs
  for (const s of ['L', 'R']) {
    const sh = J['sh' + s], el = J['el' + s];
    const ux = sh.x + (el.x - sh.x) * .55, uy = sh.y + (el.y - sh.y) * .55, uz = sh.z + (el.z - sh.z) * .55;
    const band = mesh(new THREE.CylinderGeometry(.058 * k, .056 * k, .035 * k, 16, 1, true), refl, ux, uy, uz);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(el.x - sh.x, el.y - sh.y, el.z - sh.z).normalize());
    f.gear('sh' + s, band);
    const kn = J['kn' + s], an = J['an' + s];
    const lx = kn.x + (an.x - kn.x) * .45, ly = kn.y + (an.y - kn.y) * .45, lz = kn.z + (an.z - kn.z) * .45;
    const lb = mesh(new THREE.CylinderGeometry(.07 * k, .066 * k, .035 * k, 16, 1, true), refl, lx, ly, lz);
    lb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(an.x - kn.x, an.y - kn.y, an.z - kn.z).normalize());
    f.gear('kn' + s, lb);
    // boot: dark rubber foot with sole, over the suit boot colour
    const toe = J['toe' + s];
    const boot = mesh(new THREE.SphereGeometry(1, 16, 10), M.rubber(0x202123, .6), an.x, an.y - .025 * k, (an.z + toe.z) / 2 + .01 * k);
    boot.scale.set(.062 * k, .05 * k, .125 * k); f.gear('an' + s, boot);
    const sole = mesh(new THREE.BoxGeometry(.115 * k, .022 * k, .25 * k), M.rubber(0x0d0d0e, .9), an.x, .012 * k, (an.z + toe.z) / 2 + .015 * k); f.gear('an' + s, sole);
    // knee pad seam
    f.gear('kn' + s, mesh(new THREE.SphereGeometry(.052 * k, 12, 8), seam, kn.x, kn.y, kn.z + .035 * k));
  }
  // backpack shoulder straps over the chest
  for (const sx of [-1, 1]) {
    const st = mesh(new THREE.BoxGeometry(.035 * k, .26 * k, .014 * k), dark, cx + sx * .075 * k, J.chest.y + .02 * k, front - .004 * k);
    st.rotation.z = sx * .08; f.gear('chest', st);
  }
}
// distinct faces: hair / beard caps visible inside the clear hood
const LOOKS = {
  charlie: { hair: 0x6b4a2a, style: 'short' },
  james:   { hair: 0x2a211c, style: 'short', beard: 0x2e241d },
  michael: { hair: 0x8a8a86, style: 'short', beard: 0x8f8f8a },
  nathan:  { hair: 0x1d1712, style: 'crop', beard: 0x241c16 },
  pip:     { hair: 0xb5763a, style: 'swept', beard: null },
};
function faceLook(f, look) {
  if (!look) return;
  const a = f.a, R = a.R, C = a.C;
  const hairM = new THREE.MeshStandardMaterial({ color: look.hair, roughness: .95 });
  const hair = mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, look.style === 'crop' ? Math.PI * .40 : Math.PI * .47), hairM);
  hair.scale.set(R * 1.07, R * 1.08, R * 1.07); hair.position.set(C.x, C.y + R * .06, C.z - R * .04);
  if (look.style === 'swept') hair.rotation.x = -.12;
  f.gear('head', hair);
  if (look.beard) {
    const bm = new THREE.MeshStandardMaterial({ color: look.beard, roughness: 1 });
    const b = mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI * .55, Math.PI * .42), bm);
    b.scale.set(R * .93, R * .98, R * .95); b.position.set(C.x, C.y - R * .04, C.z + R * .03); f.gear('head', b);
  }
}
function sealedSuit(f, col, { tank = false, stripe = null, patch = null, rough = .3 } = {}) {
  const boy = f.kind === 'eli';
  const mat = ripstopize(M.coated(col, rough + .08, .85)); // exterior pass: matte ripstop fabric, not glossy plastic
  f.shell(['clothes'], ['body', 'upper', 'fore', 'leg'], boy ? .04 : .034, mat, 'S1' + col, { fore: .034 }, 8);
  f.shell(['body'], ['upper', 'fore', 'leg', 'body', 'neck'], boy ? .044 : .038, mat, 'S2' + col, { fore: .036, neck: .05 });
  f.shell(['body'], ['hand'], .013, M.rubber(0x1d1d1f, .5), 'S3');
  f.boots(M.rubber(0x232426, .62), 'Sdark', boy ? .05 : .044); // exterior pass: dark rubber field boots instead of suit-coloured galoshes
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
  blue: { col: 0x2f86d6, name: 'Blue sealed suit', level: 'B' },
  white: { col: 0xe9e7df, name: 'White suit', level: 'C' },
  olive: { col: 0x5f6b34, name: 'Olive sealed suit', level: 'A' },
  orange: { col: 0xe85a1b, name: 'Orange sealed suit', level: 'B' },
};
DRESS.yellow = (f) => sealedSuit(f, ISLAND_SUITS.yellow.col, { tank: true });
DRESS.blue = (f) => sealedSuit(f, ISLAND_SUITS.blue.col, { tank: true });
DRESS.white = (f) => sealedSuit(f, ISLAND_SUITS.white.col, { tank: true, stripe: 0xe0641c, patch: 0xe0641c });
DRESS.olive = (f) => sealedSuit(f, ISLAND_SUITS.olive.col, { tank: true, rough: .55 });
DRESS.orange = (f) => sealedSuit(f, ISLAND_SUITS.orange.col, { tank: true, stripe: 0x22303c, patch: 0x22303c });

