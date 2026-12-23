// Landmarks and props for Anthrax Island, modelled after the approved concept pictures:
// dock, tent camp (yellow tent, fire ring, s'mores rock), ruins with sheep skulls, Charlie pad, bunker doorway + stairs, facility blocks.
import * as THREE from 'three';
import { tx, model } from './assets.js';
import { heightAt, inland, fbm, SITES, solids, pathDist } from './island.js';

let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; };
const put = (o, x, y, z) => { o.position.set(x, y, z); return o; };

function texMat(set, hex = 0xffffff, rep = 1, rough = .95) {
  const m = new THREE.MeshStandardMaterial({ map: tx(set, 'c', rep), normalMap: tx(set, 'n', rep), roughnessMap: tx(set, 'arm', rep), color: hex, roughness: rough });
  return m;
}
export const MAT = {};
function mats() {
  MAT.concrete = texMat('concrete_wall_006', 0xb9b6ad, 1);
  MAT.concreteOld = texMat('cracked_concrete_wall', 0xa9a69d, 1);
  MAT.stone = texMat('mossy_rock', 0xb8b8ae, 1.2);
  MAT.rock = texMat('rocky_terrain_02', 0xffffff, 1);
  MAT.wood = new THREE.MeshStandardMaterial({ map: tx('canvas', 'c', 2), color: 0x7a6244, roughness: .9 });
  MAT.plank = new THREE.MeshStandardMaterial({ color: 0x6b563c, roughness: .85, map: tx('canvas', 'c', 1) });
  MAT.rust = texMat('green_metal_rust', 0x8a6a55, 1);
  MAT.tent = new THREE.MeshPhysicalMaterial({ color: 0xd9a520, roughness: .62, sheen: .5, sheenColor: new THREE.Color(0xffe39a), side: THREE.DoubleSide, map: tx('canvas', 'c', 3), normalMap: tx('canvas', 'n', 3) });
  MAT.dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0a, roughness: 1 });
  MAT.bone = new THREE.MeshStandardMaterial({ color: 0xd8d0bd, roughness: .8 });
  MAT.horn = new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: .7 });
}

// canvas-drawn picture signs (pictograms, readable without words)
function signTexture(draw, w = 256, h = 256, bg = '#d8d4c8') {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { x.fillStyle = 'rgba(60,50,40,' + (Math.random() * .08) + ')'; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  draw(x, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function arrow(x, cx, cy, dir, col, s = 1) { // dir: 'u','d','l','r'
  x.save(); x.translate(cx, cy); x.rotate({ u: 0, r: Math.PI / 2, d: Math.PI, l: -Math.PI / 2 }[dir]); x.scale(s, s);
  x.fillStyle = col; x.beginPath(); x.moveTo(0, -48); x.lineTo(34, -6); x.lineTo(14, -6); x.lineTo(14, 44); x.lineTo(-14, 44); x.lineTo(-14, -6); x.lineTo(-34, -6); x.closePath(); x.fill();
  x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.35)'; x.stroke(); x.restore();
}
function hazardSymbol(x, cx, cy, s = 1) { // generic "danger" trefoil-like symbol (pictogram)
  x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = '#1d1d1d';
  x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill();
  for (let k = 0; k < 3; k++) { x.save(); x.rotate(k * Math.PI * 2 / 3); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 44, -Math.PI / 2 - .5, -Math.PI / 2 + .5); x.closePath(); x.fill(); x.restore(); }
  x.restore();
}
function signBoard(tex, w, h, postH = 2.2) {
  const g = new THREE.Group();
  const b = box(w, h, .06, new THREE.MeshStandardMaterial({ map: tex, roughness: .8 })); b.position.y = postH + h / 2 - .2; g.add(b);
  const frame = box(w + .1, h + .1, .04, MAT.rust); frame.position.set(0, b.position.y, -.02); g.add(frame);
  for (const sx of [-1, 1]) { const p = box(.09, postH + h * .6, .09, MAT.rust); p.position.set(sx * (w / 2 - .1), (postH + h * .6) / 2, -.06); g.add(p); }
  return g;
}

// ---------- sheep skull (dry bone prop, kid-safe) ----------
export function sheepSkull(scale = 1) {
  const g = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.16, 18, 12), MAT.bone); skull.scale.set(1, .85, 1.45); skull.position.y = .13; g.add(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), MAT.bone); snout.scale.set(.8, .7, 1.6); snout.position.set(0, .08, .24); g.add(snout);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), MAT.dark); eye.position.set(sx * .1, .16, .1); g.add(eye);
    // curled ram horn: torus arc
    const horn = new THREE.Mesh(new THREE.TorusGeometry(.15, .045, 8, 22, Math.PI * 1.55), MAT.horn);
    horn.position.set(sx * .17, .17, -.02); horn.rotation.set(0, sx * Math.PI / 2, sx * .6); horn.scale.set(1, 1, .8); g.add(horn);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.025, 8, 6), MAT.dark); nose.position.set(0, .07, .39); g.add(nose);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.scale.setScalar(scale); return g;
}
function ribs(scale = 1) {
  const g = new THREE.Group();
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .7, 8), MAT.bone); spine.rotation.x = Math.PI / 2; spine.position.y = .2; g.add(spine);
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(.17 - i * .008, .014, 6, 14, Math.PI * .62), MAT.bone);
    r.position.set(0, .2, -.28 + i * .11); r.rotation.set(0, sx > 0 ? 0 : Math.PI, Math.PI * .0); r.rotation.y = sx > 0 ? -.0 : Math.PI;
    g.add(r);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(scale); return g;
}

// ---------- rocks ----------
function scatterRocks(scene) {
  const src = { moss: model('rock_moss_set_01'), r7: model('rock_07'), b: model('boulder_01') };
  const size = {};
  for (const [k, o] of Object.entries(src)) { const bb = new THREE.Box3().setFromObject(o); size[k] = bb.getSize(new THREE.Vector3()); o.userData.minY = bb.min.y; }
  let placed = 0;
  for (let i = 0; i < 900 && placed < 260; i++) {
    const x = (rnd() - .5) * 280, z = (rnd() - .5) * 215, d = inland(x, z);
    if (d < -.12 || d > .2 && rnd() > .45) continue;          // mostly along the shore, some inland
    const h = heightAt(x, z); if (h < -1.2) continue;
    if (pathDist(x, z) < 2.5) continue;
    if (Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r * .8)) continue;
    const k = rnd() < .45 ? 'moss' : rnd() < .6 ? 'r7' : 'b';
    const o = src[k].clone(true); const s = (k === 'moss' ? .25 : .8) * (.6 + rnd() * 1.3);
    o.scale.setScalar(s); o.rotation.y = rnd() * 6.28;
    o.position.set(x, h - .15 - Math.max(0, src[k].userData.minY) * s * .3, z);
    scene.add(o); placed++;
    const rad = Math.max(size[k].x, size[k].z) * s * .38; if (rad > .7 && h > .3) solids.push({ x, z, r: rad });
  }
  return placed;
}

// ---------- dock ----------
function buildDock(scene) {
  const g = new THREE.Group(); const S = SITES.dock;
  const shore = S.z - 4; let z0 = shore;
  // find shoreline z where height ~ .4
  for (let z = S.z - 20; z < S.z + 30; z += .5) if (heightAt(S.x, z) < .4) { z0 = z; break; }
  const len = 22, w = 3.2, deckY = 1.25;
  for (let i = 0; i < len / .32; i++) { const p = box(w, .08, .28, MAT.plank); p.position.set(0, deckY, z0 - 3 + i * .32); g.add(p); }
  for (const sx of [-1, 1]) {
    const beam = box(.18, .22, len + 3, MAT.wood); beam.position.set(sx * (w / 2 - .15), deckY - .15, z0 - 3 + (len) / 2); g.add(beam);
    for (let i = 0; i < 7; i++) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, 4, 10), MAT.wood); post.position.set(sx * (w / 2 - .1), deckY - 2, z0 - 2.5 + i * 3.6); post.castShadow = true; g.add(post); }
  }
  // v0.2: old white placeholder dinghy removed; the motorized expedition raft (vehicles.js) is moored here
  g.position.set(S.x, 0, 0); scene.add(g);
  return { z0, deckY, end: z0 + len - 4 };
}

// ---------- tent camp ----------
function tent(w = 4.2, d = 3.4, h = 2.5) {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(0, h); shape.lineTo(w / 2, 0); shape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), MAT.tent); roof.position.z = -d / 2; roof.castShadow = roof.receiveShadow = true; g.add(roof);
  // dark doorway opening on the front
  const door = new THREE.Shape(); door.moveTo(-w * .26, 0); door.lineTo(0, h * .78); door.lineTo(w * .26, 0); door.closePath();
  const dm = new THREE.Mesh(new THREE.ShapeGeometry(door), new THREE.MeshStandardMaterial({ color: 0x2a2416, roughness: 1 })); dm.position.z = d / 2 + .01; g.add(dm);
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(w * .26, h * .7), MAT.tent); flap.position.set(-w * .3, h * .34, d / 2 + .05); flap.rotation.y = -.5; g.add(flap);
  // poles and guy lines
  for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, h + .2, 8), MAT.rust); p.position.set(0, h / 2, sz * (d / 2 + .05)); g.add(p); }
  const rope = new THREE.LineBasicMaterial({ color: 0xd8d2c0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pts = [new THREE.Vector3(sx * w * .12, h * .8, sz * d / 2), new THREE.Vector3(sx * (w / 2 + 1.6), 0, sz * (d / 2 + 1.2))];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), rope));
    const peg = box(.06, .3, .06, MAT.wood); peg.position.set(sx * (w / 2 + 1.6), .1, sz * (d / 2 + 1.2)); g.add(peg);
  }
  return g;
}
function buildCamp(scene, anim) {
  const S = SITES.camp, g = new THREE.Group(), gy = heightAt(S.x, S.z);
  g.position.set(S.x, gy, S.z); scene.add(g);
  const spots = [[-4.5, -3.5, .5], [3.8, -4.5, -.4], [-1, -8, .1], [7.5, 0, -1.1]];
  for (const [x, z, r] of spots) { const t = tent(); t.position.set(x, heightAt(S.x + x, S.z + z) - gy, z); t.rotation.y = r; g.add(t); solids.push({ x: S.x + x, z: S.z + z, r: 2.4 }); }
  // fire ring
  const pit = model('stone_fire_pit'); const pb = new THREE.Box3().setFromObject(pit); const ps = 1.6 / Math.max(.01, pb.max.x - pb.min.x);
  pit.scale.setScalar(ps * 1.0); pit.position.set(0, -pb.min.y * ps, 0); g.add(pit);
  for (let i = 0; i < 5; i++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0x2e2118, roughness: 1 })); log.position.set(Math.cos(i * 1.3) * .15, .12 + i * .04, Math.sin(i * 1.3) * .15); log.rotation.set(Math.PI / 2 - .3, i * 1.1, 0); log.castShadow = true; g.add(log); }
  // flames: additive cones that flicker
  const flames = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(.12 + Math.random() * .1, .55 + Math.random() * .4, 7), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb13b : 0xff6a1a, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
    f.position.set((Math.random() - .5) * .35, .45, (Math.random() - .5) * .35); flames.add(f);
  }
  g.add(flames);
  const fl = new THREE.PointLight(0xff8a3a, 6, 12, 1.6); fl.position.set(0, .8, 0); g.add(fl);
  anim.push(t => { flames.children.forEach((f, i) => { f.scale.y = .8 + .35 * Math.sin(t * 11 + i * 2.1) + .15 * Math.sin(t * 23 + i); f.rotation.z = .08 * Math.sin(t * 7 + i); }); fl.intensity = 5 + 2 * Math.sin(t * 13) + Math.sin(t * 29); });
  // flat rock with s'mores fixings
  const rock = model('boulder_01').clone(true); rock.scale.set(1.3, .45, 1.1); rock.position.set(2.6, -.25, 1.8); g.add(rock);
  const ry = .55;
  for (let i = 0; i < 3; i++) { const c = box(.32, .05, .32, new THREE.MeshStandardMaterial({ color: 0xd9b06a, roughness: .9 })); c.position.set(2.2 + (i % 2) * .34, ry + .03 + Math.floor(i / 2) * .05, 1.6 + Math.floor(i / 2) * .3); g.add(c); }
  const choc = box(.3, .04, .3, new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: .5 })); choc.position.set(2.75, ry + .03, 2.0); g.add(choc);
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .08, 14), new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: .9 })); m.position.set(2.1 + (i % 3) * .17, ry + .05, 2.2 + Math.floor(i / 3) * .17); g.add(m); }
  // backpacks and bedrolls on a rock
  const cols = [0xd9a520, 0x2f86d6, 0x5f6b34, 0xe9e7df];
  const rock2 = model('rock_07').clone(true); rock2.scale.setScalar(1.6); rock2.position.set(-2.8, -.3, 3.8); g.add(rock2);
  cols.forEach((c, i) => {
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(.32, .55, 6, 12), new THREE.MeshStandardMaterial({ color: i === 3 ? 0x4a5230 : c, roughness: .85 })); bag.position.set(-3.6 + i * .5, .75, 2.9 - (i % 2) * .3); bag.rotation.z = (i - 1.5) * .12; bag.castShadow = true; g.add(bag);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .9, 14), new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); roll.rotation.z = Math.PI / 2; roll.position.set(-3.6 + i * .5, 1.25, 2.9 - (i % 2) * .3); g.add(roll);
  });
  // lantern
  const lan = new THREE.Group(); const lb = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .3, 12), new THREE.MeshStandardMaterial({ color: 0xffc25a, emissive: 0xffa030, emissiveIntensity: 1.6, roughness: .3 }));
  lan.add(lb); const lt = new THREE.Mesh(new THREE.CylinderGeometry(.15, .12, .08, 12), MAT.rust); lt.position.y = .19; lan.add(lt);
  lan.position.set(1.9, .75, 2.9); g.add(lan);
  g.userData.fire = { light: fl, flames, group: g };
  return g;
}

// ---------- ruins with sheep skulls ----------
function stoneWall(len, hgt, thick = .55) {
  const g = new THREE.Group();
  const rows = Math.max(1, Math.round(hgt / .28)); let x0 = -len / 2;
  for (let r = 0; r < rows; r++) {
    let x = x0 + (r % 2) * .2;
    while (x < len / 2) {
      const w = .35 + rnd() * .4; if (x + w > len / 2 + .1) break;
      const top = r === rows - 1 && rnd() < .35; if (!top) {
        const s = box(w, .26, thick * (.85 + rnd() * .3), MAT.stone); s.position.set(x + w / 2, r * .28 + .13, (rnd() - .5) * .06); s.rotation.set((rnd() - .5) * .08, (rnd() - .5) * .1, (rnd() - .5) * .06); g.add(s);
      }
      x += w + .02;
    }
  }
  return g;
}
function buildRuins(scene) {
  const S = SITES.ruins, g = new THREE.Group(); g.position.set(S.x, 0, S.z); scene.add(g);
  const Y = (x, z) => heightAt(S.x + x, S.z + z);
  const walls = [
    [-6, -4, 0, 6, 3.6], [-3, -7, Math.PI / 2, 6, 3.2], [5, -5, .1, 5, 1.6], [7, -1, Math.PI / 2, 6, 2.4],
    [-7, 3, Math.PI / 2, 5, 1.2], [1, 6, 0, 7, .9],
  ];
  for (const [x, z, r, len, h] of walls) { const w = stoneWall(len, h); w.position.set(x, Y(x, z) - .1, z); w.rotation.y = r; g.add(w); { const c = Math.cos(r), sn = Math.sin(r), hl = len / 2; solids.push({ x: S.x + x, z: S.z + z, r: .85, ax: S.x + x - c * hl, az: S.z + z + sn * hl, bx: S.x + x + c * hl, bz: S.z + z - sn * hl }); } }
  // gable wall with a doorway
  const gab = new THREE.Group();
  const l = stoneWall(1.6, 2.6); l.position.x = -1.5; gab.add(l); const rr = stoneWall(1.6, 2.6); rr.position.x = 1.5; gab.add(rr);
  const lint = box(1.7, .35, .6, MAT.stone); lint.position.y = 2.45; gab.add(lint);
  const top = stoneWall(4.6, 1.4); top.position.y = 2.6; gab.add(top);
  gab.position.set(-1, Y(-1, -6.5), -6.5); g.add(gab);
  // collapsed roof timbers
  for (let i = 0; i < 4; i++) { const t = box(.16, .16, 4.5, MAT.wood); t.position.set(3 + i * .7, Y(3, 1) + .3 + i * .1, 1 + i * .3); t.rotation.set(.25 + i * .1, .6 + i * .3, .1); g.add(t); }
  // sheep skulls and ribs (dry bones only)
  const bones = [[-3, 0, 1.1], [0, 2, .9], [3, 3, 1.2], [-1, 4.5, .8], [2, -1, 1], [-4.5, 1.5, 1], [5, 1, .9]];
  bones.forEach(([x, z, s], i) => { const b = sheepSkull(s * 1.6); b.position.set(x, Y(x, z), z); b.rotation.y = rnd() * 6.28; b.rotation.z = (rnd() - .5) * .3; g.add(b); if (i % 2 === 0) { const rb = ribs(1.5); rb.position.set(x + 1.2, Y(x + 1.2, z + .8), z + .8); rb.rotation.y = rnd() * 6; g.add(rb); } });
  for (let i = 0; i < 6; i++) { const rk = model(i % 2 ? 'rock_07' : 'rock_moss_set_01').clone(true); rk.scale.setScalar(i % 2 ? .9 : .3); rk.position.set(-9 + rnd() * 18, Y(0, 0) - .3, -9 + rnd() * 18); rk.rotation.y = rnd() * 6; g.add(rk); }
  return g;
}

// ---------- Charlie bomb site (training range with picture signs, no real bombs) ----------
function buildCharlie(scene) {
  const S = SITES.charlie, g = new THREE.Group(), gy = heightAt(S.x, S.z); g.position.set(S.x, gy, S.z); scene.add(g);
  const pad = box(22, .3, 18, texMat('cracked_concrete_wall', 0x9d9c96, 4)); pad.position.y = .05; g.add(pad);
  // painted markings: ring and faded shapes
  const mark = signTexture((x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(235,235,225,.75)'; x.lineWidth = 10; x.strokeRect(30, 30, w - 60, h - 60);
    x.fillStyle = 'rgba(40,40,38,.7)'; x.beginPath(); x.moveTo(w / 2, h * .3); x.lineTo(w * .68, h * .62); x.lineTo(w * .32, h * .62); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(150,70,40,.6)'; x.lineWidth = 14; x.beginPath(); x.arc(w / 2, h / 2, w * .36, 0, 7); x.stroke();
  }, 512, 512, 'rgba(0,0,0,0)');
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), new THREE.MeshStandardMaterial({ map: mark, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); pm.rotation.x = -Math.PI / 2; pm.position.y = .21; g.add(pm);
  // bunker-like observation hut
  const hut = box(6, 2.8, 3.5, MAT.concreteOld); hut.position.set(-7.5, 1.5, -6.5); g.add(hut); solids.push({ x: S.x - 7.5, z: S.z - 6.5, r: 3.6 });
  const roof = box(6.4, .25, 3.9, MAT.concrete); roof.position.set(-7.5, 3, -6.5); g.add(roof);
  for (const sx of [-1.6, 1.2]) { const win = box(1.4, .6, .1, MAT.dark); win.position.set(-7.5 + sx, 1.9, -4.72); g.add(win); }
  // arrow board
  const board = signTexture((x, w, h) => {
    const cells = [['u', '#3a3a3a', 0, 0], ['r', '#b8402f', 1, 0], ['u', '#b8402f', 2, 0], ['d', '#2f6b3a', 0, 1], ['u', '#2b4f8a', 1, 1]];
    x.strokeStyle = '#8a8a84'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
    for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(i * w / 3, 0); x.lineTo(i * w / 3, h); x.stroke(); }
    x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    hazardSymbol(x, w / 6, h / 4, .8);
    arrow(x, w / 2, h / 4, 'r', '#b8402f', .8); arrow(x, w * 5 / 6, h / 4, 'u', '#b8402f', .8);
    arrow(x, w / 6, h * .75, 'd', '#2f6b3a', .8); arrow(x, w / 2, h * .75, 'u', '#2b4f8a', .8);
    x.fillStyle = '#2f6b3a'; x.beginPath(); x.arc(w * 5 / 6, h * .75, 40, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 60px sans-serif'; x.textAlign = 'center'; x.fillText('✓', w * 5 / 6, h * .75 + 22);
  }, 384, 256);
  const bb = signBoard(board, 3.6, 2.4, 1.6); bb.position.set(2.5, .2, -6.8); g.add(bb); solids.push({ x: S.x + 2.5, z: S.z - 6.8, r: 1.2 });
  // pole signs
  const s1 = signTexture((x, w, h) => { x.strokeStyle = '#777'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8); hazardSymbol(x, w / 2, h / 2, 1.8); }, 256, 256);
  const p1 = signBoard(s1, 1.2, 1.2, 2.6); p1.position.set(-3.5, .2, -8); g.add(p1);
  const s2 = signTexture((x, w, h) => { x.strokeStyle = '#777'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8); arrow(x, w / 2, h / 2, 'u', '#222', 1.6); }, 256, 256);
  const p2 = signBoard(s2, 1, 1, 2.6); p2.position.set(-.8, .2, -8.2); g.add(p2);
  // crates and cases
  const cratePos = [[-9, 3, .3], [-6.5, 4.5, -.2], [7, -3, .5], [9, 2, -.4], [5.5, 6.5, .1], [-2, 7.5, .3]];
  cratePos.forEach(([x, z, r], i) => { const c = model(i % 2 ? 'old_military_crate' : 'wooden_crate_02').clone(true); const cb = new THREE.Box3().setFromObject(c); const s = 1.3 / Math.max(.1, cb.max.x - cb.min.x); c.scale.setScalar(s); c.position.set(x, .2 - cb.min.y * s, z); c.rotation.y = r; g.add(c); solids.push({ x: S.x + x, z: S.z + z, r: .9 }); });
  return g;
}

// ---------- bunker doorway + stairs down ----------
function buildBunker(scene, anim) {
  const S = SITES.bunker, g = new THREE.Group(); const gy = heightAt(S.x, S.z + 8); g.position.set(S.x, gy, S.z); scene.add(g);
  // concrete portal set into the hillside
  const frameL = box(1.4, 4.6, 3, MAT.concreteOld); frameL.position.set(-2.6, 2.3, 0); g.add(frameL);
  const frameR = box(1.4, 4.6, 3, MAT.concreteOld); frameR.position.set(2.6, 2.3, 0); g.add(frameR);
  const lint = box(6.6, 1.2, 3.2, MAT.concreteOld); lint.position.set(0, 4.6, 0); g.add(lint);
  // Open glowing lab portal at the bottom of the stairs so it clearly invites kids in!
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x7ef5ef, emissive: 0x38d8d0, emissiveIntensity: 1.8 });
  const back = box(3.9, 5.4, .3, portalMat); back.position.set(0, 1.5, -4.5); g.add(back);
  const tun = new THREE.MeshStandardMaterial({ color: 0x4b5254, roughness: .9 });
  const ceil = box(4.0, .3, 5.2, tun); ceil.position.set(0, 3.95, -2.6); g.add(ceil);
  for (const sx of [-1, 1]) { const tw = box(.25, 4.4, 5.2, tun); tw.position.set(sx * 1.85, 1.6, -2.6); g.add(tw); }
  const tunFloor = box(3.6, .2, 1.6, tun); tunFloor.position.set(0, -3.0, -4.4); g.add(tunFloor);
  // grassy mound over and behind the portal
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshStandardMaterial({ map: tx('island_grass', 'c', 3), normalMap: tx('island_grass', 'n', 3), roughness: 1, color: 0xffffff }));
  mound.scale.set(11, 6.2, 8); mound.position.set(0, .2, -9.6); // v0.2: pushed back so the doorway shows a dark stairwell, not mound grass mound.receiveShadow = mound.castShadow = true; g.add(mound);
  // stair well going down: steps + side walls
  const steps = 12;
  for (let i = 0; i < steps; i++) { const s = box(3.6, .25, .42, MAT.concrete); s.position.set(0, -.05 - i * .24, .9 - i * .42); g.add(s); }
  for (const sx of [-1, 1]) { const w = box(.3, 3.2, 6.2, MAT.concreteOld); w.position.set(sx * 1.95, 1.2 - 1.3, -1.6); w.rotation.x = 0; g.add(w); }
  // rusty railings
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 6.2, 8), MAT.rust); rail.rotation.x = Math.PI / 2 - .5; rail.position.set(sx * 1.75, 1.1, 3.2); g.add(rail);
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8), MAT.rust); p.position.set(sx * 1.75, .6 + i * .0 + .0, 1.2 + i * 1.4); p.position.y = .55 + (3 - i) * .0; g.add(p); }
  }
  // bright welcoming lights + glowing open-lab icon sign above doorway
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.1, .09, .18), new THREE.MeshStandardMaterial({ color: 0xeaffff, emissive: 0x9cf5f0, emissiveIntensity: 3.2 })); l.position.set(0, 3.65, -1.2 - i * 1.3); g.add(l); }
  const pl = new THREE.PointLight(0xa8f5ee, 16, 14, 1.4); pl.position.set(0, 2.6, -1.6); g.add(pl);
  const plOut = new THREE.PointLight(0xffe2a0, 10, 12, 1.5); plOut.position.set(0, 3.8, 2.2); g.add(plOut);
  const openSign = signTexture((x, w, h) => {
    x.fillStyle = '#0e2c3a'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#4ef0d8'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
    // flask icon
    x.fillStyle = '#4ef0d8'; x.beginPath(); x.moveTo(86, 30); x.lineTo(116, 30); x.lineTo(116, 56); x.lineTo(146, 106); x.lineTo(56, 106); x.lineTo(86, 56); x.closePath(); x.fill();
    x.fillStyle = '#ffd84a'; x.beginPath(); x.moveTo(68, 98); x.lineTo(134, 98); x.lineTo(122, 78); x.lineTo(80, 78); x.closePath(); x.fill();
    // down arrow
    x.fillStyle = '#ffd84a'; x.beginPath(); x.moveTo(192, 28); x.lineTo(212, 28); x.lineTo(212, 68); x.lineTo(232, 68); x.lineTo(202, 104); x.lineTo(172, 68); x.lineTo(192, 68); x.closePath(); x.fill();
  }, 256, 128);
  const osMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: openSign }));
  osMesh.position.set(0, 4.6, 1.65); g.add(osMesh);
  // moss on the concrete top
  solids.push({ x: S.x - 2.6, z: S.z, r: 1.4 }, { x: S.x + 2.6, z: S.z, r: 1.4 }, { x: S.x, z: S.z - 7.5, r: 7 });
  for (const sx of [-1, 1]) solids.push({ x: S.x + sx * 1.95, z: S.z + 3, r: .6 });
  return { group: g, stairTop: { x: S.x, z: S.z + 3.2 } };
}

// ---------- facility ruins (low concrete blocks) ----------
function buildFacility(scene) {
  const S = SITES.facility, g = new THREE.Group(); g.position.set(S.x, 0, S.z); scene.add(g);
  const blocks = [[-4, 0, 7, 2.6, 4, .1], [4.5, -2, 5, 2.2, 4.5, -.2], [1, 5, 4, 1.6, 3, .3]];
  for (const [x, z, w, h, d, r] of blocks) {
    const b = box(w, h, d, MAT.concreteOld); b.position.set(x, heightAt(S.x + x, S.z + z) + h / 2 - .2, z); b.rotation.y = r; g.add(b);
    solids.push({ x: S.x + x, z: S.z + z, r: Math.max(w, d) * .55 });
    for (let i = 0; i < 3; i++) { const win = box(.9, .6, .08, MAT.dark); win.position.set(x - w / 3 + i * w / 3, b.position.y + .3, z + d / 2 + .02); win.rotation.y = r; g.add(win); }
  }
  return g;
}

export function buildLandmarks(scene) {
  mats(); const anim = [];
  const dock = buildDock(scene);
  const camp = buildCamp(scene, anim); buildRuins(scene); buildCharlie(scene);
  const bunker = buildBunker(scene, anim); buildFacility(scene);
  const rocks = scatterRocks(scene);
  return { anim, dock, bunker, rocks, camp: { group: camp, fire: camp.userData.fire } };
}
