// v0.2 vehicles: 4-seat expedition UTV (ATV) + inflatable expedition raft (RIB), built from primitives.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { tx } from './assets.js';

const std = o => new THREE.MeshStandardMaterial(o);
const box = (w, h, d, m, r = .03) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)), m); b.castShadow = b.receiveShadow = true; return b; };
const cyl = (r1, r2, h, m, seg = 12) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); c.castShadow = true; return c; };
function tube(a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const d = B.clone().sub(A);
  const c = cyl(r, r, d.length(), m, 10); c.position.copy(A).add(B).multiplyScalar(.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return c;
}

function knobbyWheel(R = .42, W = .3) {
  const g = new THREE.Group();
  const rubber = std({ color: 0x1b1b1c, roughness: .88, normalMap: tx('rubber', 'n', 3), normalScale: new THREE.Vector2(.8, .8) });
  const tire = new THREE.Mesh(new THREE.TorusGeometry(R - .11, .13, 12, 28), rubber); tire.rotation.y = Math.PI / 2; tire.castShadow = true; g.add(tire);
  const tread = cyl(R - .02, R - .02, W * .8, rubber, 24); tread.rotation.z = Math.PI / 2; g.add(tread);
  for (let i = 0; i < 18; i++) for (const sx of [-1, 1]) {
    const a = i / 18 * Math.PI * 2 + (sx > 0 ? .17 : 0);
    const k = box(.1, .07, .09, rubber, .015); k.position.set(sx * W * .26, Math.cos(a) * (R - .005), Math.sin(a) * (R - .005)); k.rotation.x = -a; g.add(k);
  }
  const rimM = std({ color: 0x3a3d3f, roughness: .45, metalness: .7 });
  const rim = cyl(R - .2, R - .2, W * .7, rimM, 20); rim.rotation.z = Math.PI / 2; g.add(rim);
  const hub = cyl(.08, .08, W * .8, std({ color: 0xc9a227, roughness: .35, metalness: .8 }), 12); hub.rotation.z = Math.PI / 2; g.add(hub);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const sp = box(.03, (R - .2) * 1.7, .05, rimM, .01); sp.position.set(W * .36, Math.cos(a) * (R - .2) * .45, Math.sin(a) * (R - .2) * .45); sp.rotation.x = -a; g.add(sp); }
  return g;
}

function bucketSeat(m, dark) {
  const g = new THREE.Group();
  const c = box(.52, .12, .5, m, .05); c.position.y = 0; g.add(c);
  const b = box(.52, .62, .12, m, .05); b.position.set(0, .34, -.26); b.rotation.x = -.12; g.add(b);
  const h = box(.26, .18, .1, dark, .04); h.position.set(0, .7, -.31); g.add(h);
  for (const sx of [-1, 1]) { const s = box(.08, .2, .46, dark, .03); s.position.set(sx * .27, .1, 0); g.add(s); }
  return g;
}

// ---------- 4-seat UTV ----------  forward = +Z, +X = left
export function buildATV() {
  const g = new THREE.Group();
  const olive = std({ color: 0x4b5530, roughness: .48, metalness: .25 });
  const oliveD = std({ color: 0x343c22, roughness: .6, metalness: .2 });
  const yellow = std({ color: 0xd9a514, roughness: .42, metalness: .2 });
  const black = std({ color: 0x161718, roughness: .7 });
  const dark = std({ color: 0x26282a, roughness: .55, metalness: .3 });
  const steel = std({ color: 0x2b2d2f, roughness: .4, metalness: .75 });
  const seatM = std({ color: 0x2a2b2c, roughness: .8 });

  const chassis = box(1.7, .34, 3.3, dark, .06); chassis.position.y = .62; g.add(chassis);
  const floor = box(1.56, .05, 3.0, black, .02); floor.position.y = .8; g.add(floor);
  // hood with yellow stripe
  const hood = box(1.56, .3, .95, olive, .08); hood.position.set(0, .98, 1.2); hood.rotation.x = .06; g.add(hood);
  const stripe = box(.34, .02, .96, yellow, .005); stripe.position.set(0, 1.14, 1.2); stripe.rotation.x = .06; g.add(stripe);
  const grille = box(1.2, .26, .06, black, .01); grille.position.set(0, .86, 1.7); g.add(grille);
  for (const sx of [-1, 1]) {
    const hl = cyl(.1, .1, .06, std({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 1.2, roughness: .2 }), 16); hl.rotation.x = Math.PI / 2; hl.position.set(sx * .55, .98, 1.69); g.add(hl);
    const ring = cyl(.13, .13, .05, dark, 16); ring.rotation.x = Math.PI / 2; ring.position.set(sx * .55, .98, 1.67); g.add(ring);
    // fenders
    for (const z of [1.18, -1.18]) { const f = new THREE.Mesh(new THREE.TorusGeometry(.56, .07, 8, 18, Math.PI), oliveD); f.rotation.y = Math.PI / 2; f.position.set(sx * .92, .5, z); f.castShadow = true; g.add(f); }
    const skirt = box(.08, .34, 1.5, olive, .03); skirt.position.set(sx * .86, .95, 0); g.add(skirt);
    const panel = box(.1, .07, .92, olive, .03); panel.position.set(sx * .8, 1.1, 1.16); panel.rotation.x = .06; panel.rotation.z = sx * .18; g.add(panel);
  }
  const bumper = tube([-.85, .62, 1.78], [.85, .62, 1.78], .045, steel); g.add(bumper);
  for (const sx of [-1, 1]) g.add(tube([sx * .8, .62, 1.78], [sx * .7, .95, 1.66], .04, steel));
  // rear bed / cargo (lowered slightly for 5th safari jump seat)
  const bed = box(1.6, .30, .86, olive, .05); bed.position.set(0, .91, -1.34); g.add(bed);
  const bedTop = box(1.5, .04, .78, oliveD, .01); bedTop.position.set(0, 1.06, -1.34); g.add(bedTop);
  for (const sx of [-1, 1]) { const tl = box(.18, .1, .04, std({ color: 0x8a1410, emissive: 0x5a0806, emissiveIntensity: .6 }), .01); tl.position.set(sx * .62, 1.08, -1.7); g.add(tl); }
  const rbump = tube([-.8, .6, -1.75], [.8, .6, -1.75], .04, steel); g.add(rbump);
  // dash + steering wheel (front left = +X)
  const dash = box(1.5, .3, .3, black, .04); dash.position.set(0, 1.18, .78); g.add(dash);
  const gauge = box(.3, .12, .02, std({ color: 0x1c3a2a, emissive: 0x2f7a52, emissiveIntensity: .5 }), .005); gauge.position.set(.38, 1.3, .62); gauge.rotation.x = -.5; g.add(gauge);
  const sw = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 24), black); sw.add(rim);
  for (let i = 0; i < 3; i++) { const s = box(.02, .16, .02, black, .005); const a = i / 3 * Math.PI * 2 + Math.PI / 2; s.position.set(Math.cos(a) * .08, Math.sin(a) * .08, 0); s.rotation.z = a - Math.PI / 2; sw.add(s); }
  sw.position.set(.38, 1.3, .55); sw.rotation.x = -.5; g.add(sw);
  // 5 seats: Charlie (driver) + Pip front, James & Michael middle, Nathan rear safari seat
  const seats = { driver: [.38, .86, .12], pip: [-.38, .86, .12], james: [.42, .86, -.66], michael: [-.42, .86, -.66], nathan: [0, 1.08, -1.34] };
  for (const [k, p] of Object.entries(seats)) { const s = bucketSeat(seatM, black); s.position.set(...p); g.add(s); }
  // roll cage
  const R = .045;
  for (const sx of [-1, 1]) {
    g.add(tube([sx * .8, 1.1, .72], [sx * .8, 2.12, .5], R, steel));
    g.add(tube([sx * .8, 2.12, .5], [sx * .8, 2.18, -1.52], R, steel));
    g.add(tube([sx * .8, 2.18, -1.52], [sx * .82, 1.15, -1.72], R, steel));
    g.add(tube([sx * .8, 1.2, -.2], [sx * .84, .9, -.25], .03, steel));
  }
  g.add(tube([-.8, 2.12, .5], [.8, 2.12, .5], R, steel));
  g.add(tube([-.8, 2.18, -1.52], [.8, 2.18, -1.52], R, steel));
  g.add(tube([-.8, 2.13, -.3], [.8, 2.13, -.3], .035, steel));
  // roof rack with crates
  for (const sx of [-1, 1]) g.add(tube([sx * .84, 2.2, .55], [sx * .84, 2.2, -1.15], .025, steel));
  for (let i = 0; i < 5; i++) g.add(tube([-.84, 2.2, .5 - i * .4], [.84, 2.2, .5 - i * .4], .02, steel));
  const crate1 = box(.62, .34, .5, std({ color: 0x6b5a34, roughness: .85, map: tx('canvas', 'c', 2) }), .02); crate1.position.set(.3, 2.39, -.25); g.add(crate1);
  const crate2 = box(.5, .28, .42, std({ color: 0x3f4a2c, roughness: .8 }), .02); crate2.position.set(-.36, 2.36, -.55); g.add(crate2);
  const can = box(.3, .42, .16, yellow, .02); can.position.set(-.36, 2.43, .1); g.add(can);
  const strap = box(.66, .03, .04, black, .005); strap.position.set(.3, 2.57, -.25); g.add(strap);
  // side mirrors
  for (const sx of [-1, 1]) { g.add(tube([sx * .8, 1.3, .62], [sx * 1.02, 1.42, .62], .02, steel)); const m = box(.04, .14, .2, black, .02); m.position.set(sx * 1.04, 1.44, .62); g.add(m); }
  // wheels
  const wheels = [];
  for (const [sx, z, front] of [[1, 1.18, true], [-1, 1.18, true], [1, -1.18, false], [-1, -1.18, false]]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * .92, .42, z);
    const spin = knobbyWheel(); pivot.add(spin); g.add(pivot); wheels.push({ pivot, spin, front });
    // suspension arm hint
    g.add(tube([sx * .5, .55, z], [sx * .9, .42, z], .035, steel));
  }
  g.userData = { wheels, seats, steer: sw };
  return g;
}

// ---------- inflatable expedition raft (RIB) ---------- forward = +Z, +X = left
export function buildRaft() {
  const g = new THREE.Group();
  const tubeM = new THREE.MeshPhysicalMaterial({ color: 0x232628, roughness: .42, clearcoat: .5, clearcoatRoughness: .35, normalMap: tx('rubber', 'n', 2), normalScale: new THREE.Vector2(.4, .4) });
  const yellow = std({ color: 0xe2b521, roughness: .5 });
  const floorM = std({ color: 0x3b3a33, roughness: .85, map: tx('rubber', 'c', 2) });
  const grey = std({ color: 0x8d9092, roughness: .5, metalness: .4 });
  const black = std({ color: 0x151617, roughness: .6 });
  const TR = .34, HX = .92, HZ = 1.55;
  // side tubes
  for (const sx of [-1, 1]) {
    const t = cyl(TR, TR * .92, HZ * 2 - .2, tubeM, 20); t.rotation.x = Math.PI / 2; t.position.set(sx * HX, .2, -.15); g.add(t);
    const band = cyl(TR + .012, TR + .012, .1, yellow, 20); band.rotation.x = Math.PI / 2; band.position.set(sx * HX, .2, .55); g.add(band);
    const band2 = band.clone(); band2.position.z = -.9; g.add(band2);
    // rope handles
    for (let i = 0; i < 3; i++) { const h = new THREE.Mesh(new THREE.TorusGeometry(.09, .018, 6, 12, Math.PI), yellow); h.position.set(sx * (HX + TR * .8), .3, .9 - i * .8); h.rotation.y = Math.PI / 2; g.add(h); }
  }
  // bow: cone + rounded nose tubes
  for (const sx of [-1, 1]) { g.add(tube([sx * HX, .2, HZ - .25], [0, .42, HZ + .85], TR * .92, tubeM)); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(TR * .95, 16, 12), tubeM); nose.position.set(0, .42, HZ + .85); g.add(nose);
  // stern transom
  const stern = box(HX * 2 + .1, .62, .14, std({ color: 0x4a4034, roughness: .7 }), .02); stern.position.set(0, .2, -HZ - .05); g.add(stern);
  for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(TR * .95, 14, 10), tubeM); cap.position.set(sx * HX, .2, -HZ + .1); g.add(cap); }
  const floor = box(HX * 2 - .2, .08, HZ * 2 + .2, floorM, .02); floor.position.set(0, .0, -.05); g.add(floor);
  const bowdeck = box(1.2, .06, .8, floorM, .02); bowdeck.position.set(0, .3, HZ + .1); g.add(bowdeck);
  // bow rope coil
  const coil = new THREE.Mesh(new THREE.TorusGeometry(.16, .035, 8, 20), std({ color: 0xcbb98a, roughness: .95 })); coil.rotation.x = Math.PI / 2; coil.position.set(.15, .35, HZ + .15); g.add(coil);
  // benches
  const benchM = std({ color: 0x5a5142, roughness: .75 });
  for (const z of [.55, -.65]) { const b = box(HX * 2 - .1, .1, .36, benchM, .03); b.position.set(0, .36, z); g.add(b);
    for (const sx of [-1, 1]) { const leg = box(.08, .32, .3, grey, .01); leg.position.set(sx * .7, .18, z); g.add(leg); } }
  // console + wheel
  const con = box(.5, .62, .36, std({ color: 0x55595b, roughness: .5 }), .03); con.position.set(.3, .34, -.05); g.add(con);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(.15, .022, 8, 20), black); wheel.position.set(.3, .7, -.2); wheel.rotation.x = -.3; g.add(wheel);
  // outboard motor
  const mot = new THREE.Group();
  const cow = box(.42, .46, .62, std({ color: 0x2d3134, roughness: .35, metalness: .3 }), .08); cow.position.y = .42; mot.add(cow);
  const cst = box(.44, .06, .5, yellow, .01); cst.position.y = .5; mot.add(cst);
  const leg = box(.16, .62, .22, std({ color: 0x242729, roughness: .4 }), .03); leg.position.y = -.05; mot.add(leg);
  const gb = cyl(.08, .06, .5, std({ color: 0x242729, roughness: .4 }), 12); gb.rotation.x = Math.PI / 2; gb.position.set(0, -.36, -.05); mot.add(gb);
  const prop = new THREE.Group(); for (let i = 0; i < 3; i++) { const bl = box(.04, .2, .07, grey, .01); const a = i / 3 * Math.PI * 2; bl.position.set(Math.cos(a) * .1, Math.sin(a) * .1, 0); bl.rotation.z = a; prop.add(bl); }
  prop.position.set(0, -.36, -.32); mot.add(prop);
  mot.position.set(0, .25, -HZ - .35); g.add(mot);
  // 5th bow lookout seat cushion
  const bowSeat = box(.76, .08, .44, std({ color: 0x3b3a33, roughness: .75 }), .03); bowSeat.position.set(0, .42, 1.18); g.add(bowSeat);
  g.userData = { seats: { driver: [.42, .41, -.70], pip: [-.42, .41, -.70], james: [.42, .41, .35], michael: [-.42, .41, .35], nathan: [0, .46, 1.18] }, prop, motor: mot };
  return g;
}

// soft particle puff texture
export function puffTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const grd = x.createRadialGradient(32, 32, 2, 32, 32, 31); grd.addColorStop(0, inner); grd.addColorStop(1, outer);
  x.fillStyle = grd; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
export class Particles {
  constructor(scene, n, { color = 0xffffff, size = 1, opacity = .6, additive = false } = {}) {
    this.n = n; this.pos = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.vel = [];
    for (let i = 0; i < n; i++) { this.pos[i * 3 + 1] = -100; this.vel.push(new THREE.Vector3()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({ color, size, map: puffTexture(), transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts); this.i = 0; this.grow = 0;
  }
  emit(p, v, life) { const i = this.i; this.i = (i + 1) % this.n; this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z; this.vel[i].copy(v); this.life[i] = this.max[i] = life; }
  update(dt, onGround) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { if (this.pos[i * 3 + 1] !== -100) { this.pos[i * 3 + 1] = -100; } continue; }
      this.life[i] -= dt; const v = this.vel[i];
      this.pos[i * 3] += v.x * dt; this.pos[i * 3 + 1] += v.y * dt; this.pos[i * 3 + 2] += v.z * dt;
      v.multiplyScalar(Math.exp(-dt * 1.5)); if (onGround) v.y += dt * .3;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -100;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
}

// simple procedural engine / motor sound
export class EngineSound {
  constructor(kind) { this.kind = kind; this.ctx = null; this.level = 0; }
  ensure() {
    if (this.ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    const g = this.gain = ctx.createGain(); g.gain.value = 0;
    const f = this.filt = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = this.kind === 'atv' ? 420 : 700;
    this.osc = ctx.createOscillator(); this.osc.type = this.kind === 'atv' ? 'sawtooth' : 'triangle';
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'square';
    const g2 = ctx.createGain(); g2.gain.value = .35;
    this.osc.connect(f); this.osc2.connect(g2).connect(f); f.connect(g).connect(ctx.destination);
    // noise for exhaust / water
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = this.kind === 'atv' ? 180 : 1400; nf.Q.value = .7;
    this.ng = ctx.createGain(); this.ng.gain.value = this.kind === 'atv' ? .5 : .9; n.connect(nf).connect(this.ng).connect(g);
    this.osc.start(); this.osc2.start(); n.start();
  }
  set(on, speed, maxSpeed, throttle) {
    if (!this.ctx) { if (on) this.ensure(); else return; }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { });
    const k = Math.min(1, Math.abs(speed) / maxSpeed);
    const base = this.kind === 'atv' ? 38 : 55;
    const hz = base + k * (this.kind === 'atv' ? 70 : 60) + Math.abs(throttle) * 8;
    const now = this.ctx.currentTime;
    this.osc.frequency.setTargetAtTime(hz, now, .08); this.osc2.frequency.setTargetAtTime(hz * 2.01, now, .08);
    const want = on ? (this.kind === 'atv' ? .05 : .045) + k * .05 + Math.abs(throttle) * .02 : 0;
    this.gain.gain.setTargetAtTime(want, now, .15);
  }
}
