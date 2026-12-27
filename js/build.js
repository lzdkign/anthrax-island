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
  MAT.tent = new THREE.MeshPhysicalMaterial({ color: 0xb89a62, roughness: .62, sheen: .5, sheenColor: new THREE.Color(0xffe39a), side: THREE.DoubleSide, map: tx('canvas', 'c', 3), normalMap: tx('canvas', 'n', 3) });
  MAT.dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0a, roughness: 1 });
  MAT.bone = new THREE.MeshStandardMaterial({ color: 0xd8d0bd, roughness: .8 });
  // Varied dry-stone ruin blocks (grey, buff-grey, dark slate, mossy-grey)
  MAT.ruinStones = [
    texMat('rocky_terrain_02', 0x8e9192, 1.1, .96),
    texMat('rocky_terrain_02', 0x767a7d, 1.3, .98),
    texMat('rocky_terrain_02', 0x9c988d, 1.0, .95),
    texMat('mossy_rock', 0x848a7c, 1.2, .97),
  ];
  MAT.mossClump = new THREE.MeshStandardMaterial({ color: 0x4b5c34, roughness: 1 });
  MAT.coastalBoulder = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#6c7073'; x.fillRect(0, 0, 256, 256);
    let s = 31; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 420; i++) { x.fillStyle = r() < .5 ? 'rgba(34,37,40,.35)' : 'rgba(142,146,148,.25)'; x.fillRect(r() * 256, r() * 256, 10 + r() * 34, 2 + r() * 5); }
    for (let i = 0; i < 120; i++) { x.fillStyle = r() < .65 ? 'rgba(146,154,132,.32)' : 'rgba(166,156,118,.26)'; x.beginPath(); x.ellipse(r() * 256, r() * 256, 4 + r() * 14, 3 + r() * 9, r() * 3, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    return new THREE.MeshStandardMaterial({ map: t, normalMap: tx('rocky_terrain_02', 'n', 2), roughness: .94, color: 0xffffff });
  })();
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
    if (Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r * .95)) continue;
    if (Math.hypot(x - SITES.bunker.x, z - SITES.bunker.z) < 16) continue;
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
// exterior pass: weathered timber jetty — varied grey-brown planks with gaps, nail heads, bolted stringers,
// barnacled pilings with tide/algae bands, rope handrail on the seaward half, mooring cleats, tyre fenders.
function dockWoodTex() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#8a7d6a'; x.fillRect(0, 0, 256, 256);
  let sd = 7; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  for (let i = 0; i < 260; i++) { const y = r() * 256; x.strokeStyle = 'rgba(' + (r() < .5 ? '40,32,24,' : '200,190,170,') + (.08 + r() * .18) + ')'; x.lineWidth = .6 + r() * 2.2; x.beginPath(); x.moveTo(0, y); for (let px = 0; px <= 256; px += 16) x.lineTo(px, y + Math.sin(px * .04 + i) * 2.5); x.stroke(); }
  for (let i = 0; i < 9; i++) { const kx = r() * 256, ky = r() * 256; for (let k = 1; k < 5; k++) { x.strokeStyle = 'rgba(45,35,25,.35)'; x.lineWidth = 1; x.beginPath(); x.ellipse(kx, ky, k * 3, k * 1.6, 0, 0, 7); x.stroke(); } }
  for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(30,26,20,' + (.2 + r() * .3) + ')'; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 6 + r() * 30); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function buildDock(scene) {
  const g = new THREE.Group(); const S = SITES.dock;
  const shore = S.z - 4; let z0 = shore;
  for (let z = S.z - 20; z < S.z + 30; z += .5) if (heightAt(S.x, z) < .4) { z0 = z; break; }
  const len = 22, w = 3.2, deckY = 1.25;
  const woodTex = dockWoodTex();
  const plankTints = [0xa39a88, 0x8f8472, 0xb0a48c, 0x7d7466, 0x9c8a70, 0x877c6c, 0xa89880];
  const plankMats = plankTints.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .92, map: woodTex }));
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x6e6252, roughness: .95, map: woodTex });
  const pileMat = new THREE.MeshStandardMaterial({ color: 0x5e5446, roughness: .95, map: woodTex });
  const nailMat = new THREE.MeshStandardMaterial({ color: 0x3a332c, roughness: .6, metalness: .6 });
  const n = Math.floor(len / .32);
  for (let i = 0; i < n; i++) {
    const p = box(w - (i % 9 === 4 ? .04 : 0), .08, .27, plankMats[(i * 3 + (i >> 2)) % plankMats.length]);
    p.position.set(((i * 7) % 5 - 2) * .006, deckY + ((i * 5) % 3 - 1) * .006, z0 - 3 + i * .32 + .14);
    p.rotation.y = ((i * 11) % 7 - 3) * .0025; g.add(p);
    if (i % 2 === 0) for (const sx of [-1, 1]) { const nl = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .006, 8), nailMat); nl.position.set(sx * (w / 2 - .15), p.position.y + .042, p.position.z); g.add(nl); }
  }
  // edge fascia boards
  for (const sx of [-1, 1]) { const fa = box(.06, .2, len + .1, beamMat); fa.position.set(sx * (w / 2 + .02), deckY - .06, z0 - 3 + len / 2); g.add(fa); }
  const algaeMat = new THREE.MeshStandardMaterial({ color: 0x2f3d24, roughness: 1 });
  const barnMat = new THREE.MeshStandardMaterial({ color: 0xcfc9ba, roughness: .85 });
  const tideMat = new THREE.MeshStandardMaterial({ color: 0x3b3326, roughness: .8 });
  for (const sx of [-1, 1]) {
    const beam = box(.18, .22, len + 3, beamMat); beam.position.set(sx * (w / 2 - .15), deckY - .15, z0 - 3 + (len) / 2); g.add(beam);
    for (let i = 0; i < 7; i++) {
      const pz = z0 - 2.5 + i * 3.6;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, 4.4, 12), pileMat); post.position.set(sx * (w / 2 - .1), deckY - 2.2, pz); post.rotation.z = sx * ((i % 3) - 1) * .012; post.castShadow = true; g.add(post);
      // tide stain band and green algae at the waterline, barnacles just below
      const tide = new THREE.Mesh(new THREE.CylinderGeometry(.166, .17, .55, 12, 1, true), tideMat); tide.position.set(post.position.x, .28, pz); g.add(tide);
      const alg = new THREE.Mesh(new THREE.CylinderGeometry(.172, .176, .28, 12, 1, true), algaeMat); alg.position.set(post.position.x, -.02, pz); g.add(alg);
      for (let k = 0; k < 7; k++) { const a = k * 2.4 + i; const bn = new THREE.Mesh(new THREE.ConeGeometry(.035, .04, 6), barnMat); bn.position.set(post.position.x + Math.cos(a) * .16, -.12 - (k % 3) * .09, pz + Math.sin(a) * .16); bn.lookAt(post.position.x + Math.cos(a) * 2, bn.position.y, pz + Math.sin(a) * 2); bn.rotateX(Math.PI / 2); g.add(bn); }
      // diagonal brace to the stringer
      if (i > 0 && i < 6) { const br = box(.08, .08, 1.5, beamMat); br.position.set(sx * (w / 2 - .12), deckY - .75, pz + .5); br.rotation.x = sx * .0 + .75; g.add(br); }
      // bolt heads on the pile tops
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .03, 6), nailMat); bolt.rotation.z = Math.PI / 2; bolt.position.set(sx * (w / 2 + .06), deckY - .16, pz); g.add(bolt);
    }
  }
  // rope handrail along the seaward part of one side, sagging between posts
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb9a77e, roughness: 1 });
  {
    const sx = -1, pts = [];
    for (let i = 2; i < 7; i++) {
      const pz = z0 - 2.5 + i * 3.6; const rp = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, 1.0, 8), pileMat); rp.position.set(sx * (w / 2 - .1), deckY + .5, pz); g.add(rp);
      pts.push(new THREE.Vector3(sx * (w / 2 - .1), deckY + .95, pz));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1], M = A.clone().lerp(B, .5); M.y -= .14;
      const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, M, B), 12, .022, 6), ropeMat); c.castShadow = true; g.add(c);
    }
  }
  // mooring cleats + coiled rope near the boat berth
  const cleatMat = new THREE.MeshStandardMaterial({ color: 0x3b3d3e, roughness: .5, metalness: .7 });
  for (const [cx, cz] of [[w / 2 - .25, z0 + 9], [w / 2 - .25, z0 + 14.5], [-w / 2 + .25, z0 + 12]]) {
    const base = box(.26, .04, .08, cleatMat); base.position.set(cx, deckY + .06, cz); g.add(base);
    const horn = box(.34, .05, .06, cleatMat); horn.position.set(cx, deckY + .13, cz); g.add(horn);
    const stem = box(.06, .07, .06, cleatMat); stem.position.set(cx, deckY + .09, cz); g.add(stem);
  }
  const coil = new THREE.Mesh(new THREE.TorusGeometry(.2, .04, 8, 22), ropeMat); coil.rotation.x = Math.PI / 2; coil.position.set(w / 2 - .55, deckY + .08, z0 + 9.4); g.add(coil);
  const coil2 = new THREE.Mesh(new THREE.TorusGeometry(.14, .04, 8, 22), ropeMat); coil2.rotation.x = Math.PI / 2; coil2.position.set(w / 2 - .55, deckY + .15, z0 + 9.4); g.add(coil2);
  // old tyre fenders hung on the berth side
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1d, roughness: .9 });
  for (const fz of [z0 + 10.5, z0 + 13.2]) {
    const ty = new THREE.Mesh(new THREE.TorusGeometry(.26, .09, 10, 20), tyreMat); ty.position.set(w / 2 + .12, .55, fz); ty.rotation.y = Math.PI / 2; ty.castShadow = true; g.add(ty);
    const rp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(w / 2 + .12, .88, fz), new THREE.Vector3(w / 2 - .05, deckY + .05, fz)), 4, .015, 5), ropeMat); g.add(rp);
  }
  g.position.set(S.x, 0, 0); scene.add(g);
  return { z0, deckY, end: z0 + len - 4 };
}

// ---------- tent camp ----------
function tentCanvasTex(base) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const x = cv.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  let sd = 99; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  // cotton weave
  for (let i = 0; i < 512; i += 3) { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(i, 0, 1, 512); x.fillRect(0, i, 512, 1); }
  // weathering blotches, mildew spots, rain streaks
  for (let i = 0; i < 70; i++) { const g = x.createRadialGradient(r() * 512, r() * 512, 2, r() * 512, r() * 512, 20 + r() * 60); }
  for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(' + (r() < .6 ? '70,60,40,' : '230,220,190,') + (.04 + r() * .08) + ')'; x.beginPath(); x.ellipse(r() * 512, r() * 512, 10 + r() * 50, 8 + r() * 30, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(45,55,35,' + (.08 + r() * .18) + ')'; x.beginPath(); x.arc(r() * 512, r() * 512, 1 + r() * 3.5, 0, 7); x.fill(); }
  for (let i = 0; i < 50; i++) { const px = r() * 512; const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(60,50,35,0)'); gr.addColorStop(1, 'rgba(60,50,35,.16)'); x.fillStyle = gr; x.fillRect(px, r() * 200, 2 + r() * 6, 512); }
  // mud splash along the bottom edge (v = 0 is bottom in three.js flipY)
  const mg = x.createLinearGradient(0, 512, 0, 440); mg.addColorStop(0, 'rgba(62,48,30,.55)'); mg.addColorStop(1, 'rgba(62,48,30,0)'); x.fillStyle = mg; x.fillRect(0, 440, 512, 72);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
let TENT_TEX = null;
// canvas panel between ridge (y=h) and eave, subdivided with sag and wind ripples
function tentPanel(w, d, h, side, mat, zOff = 0, sag = .07) {
  const geo = new THREE.PlaneGeometry(d, 1, 14, 8);
  const pos = geo.attributes.position;
  const slope = Math.hypot(w / 2, h);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / d + .5;          // along depth
    const v = pos.getY(i) + .5;              // 0 ridge -> 1 eave
    const along = v * slope;
    const sagK = Math.sin(v * Math.PI) * Math.sin(u * Math.PI);
    const ripple = Math.sin(u * 19 + v * 7 + side) * .012 * Math.sin(v * Math.PI) + Math.sin(u * 31 - v * 11) * .006;
    const px = side * (w / 2) * v + side * (sagK * sag * .6);
    const py = h * (1 - v) - sagK * sag - ripple;
    const pz = (u - .5) * d;
    pos.setXYZ(i, px, py, pz);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.z = zOff; return m;
}
function tent(w = 4.2, d = 3.4, h = 2.5, variant = 0) {
  const g = new THREE.Group();
  if (!TENT_TEX) TENT_TEX = tentCanvasTex('#d8c08a');
  const cols = [0xd9b25a, 0xc9a45a, 0xb9a26a, 0xd2b878];
  const mat = new THREE.MeshPhysicalMaterial({ color: cols[variant % 4], roughness: .78, sheen: .35, sheenColor: new THREE.Color(0xffe6b0), side: THREE.DoubleSide, map: TENT_TEX });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x6e5a34, roughness: .9 });
  for (const side of [-1, 1]) g.add(tentPanel(w, d, h, side, mat));
  // ridge seam strip
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, d + .1, 8), seamMat); ridge.rotation.x = Math.PI / 2; ridge.position.y = h + .01; g.add(ridge);
  // side wall valances (short vertical canvas below the eaves)
  for (const side of [-1, 1]) { const vl = new THREE.Mesh(new THREE.PlaneGeometry(d, .28, 10, 1), mat); vl.position.set(side * w / 2, -.1, 0); vl.rotation.y = Math.PI / 2; vl.rotation.z = side * .04; g.add(vl); }
  // gable ends with seams; front has a door
  const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(0, h); tri.lineTo(w / 2, 0); tri.closePath();
  const backEnd = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat); backEnd.position.z = -d / 2; backEnd.rotation.y = Math.PI; g.add(backEnd);
  // front: two door flaps, one rolled open
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: 0x1d1a12, roughness: 1 })); inner.position.z = d / 2 - .02; g.add(inner);
  const door = new THREE.Shape(); door.moveTo(-w * .27, 0); door.lineTo(0, h * .8); door.lineTo(w * .27, 0); door.closePath();
  const flapR = new THREE.Mesh(new THREE.ShapeGeometry(door), mat); flapR.position.set(w * .27, 0, d / 2 + .03); flapR.rotation.y = 1.25; flapR.scale.x = .55; g.add(flapR);
  const flapL = new THREE.Mesh(new THREE.ShapeGeometry(door), mat); flapL.position.set(-w * .02, 0, d / 2 + .02); flapL.scale.x = .9; g.add(flapL);
  // front gable canvas around the door: left and right triangles
  for (const side of [-1, 1]) {
    const gs = new THREE.Shape(); gs.moveTo(side * w / 2, 0); gs.lineTo(0, h); gs.lineTo(side * w * .27, 0); gs.closePath();
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(gs), mat); gm.position.z = d / 2 + .005; if (side < 0) { gm.rotation.y = Math.PI; gm.position.z = d / 2 - .005; }
    g.add(gm);
  }
  const zip = box(.025, h * .78, .012, seamMat); zip.position.set(0, h * .39, d / 2 + .035); g.add(zip);
  // darker waterproof rubberized base tub wrapping the tent perimeter
  const tubMat = new THREE.MeshStandardMaterial({ color: 0x262a26, roughness: .68, metalness: .05 });
  const tubH = .24;
  for (const sx of [-1, 1]) {
    const sTub = box(.06, tubH, d + .04, tubMat); sTub.position.set(sx * (w / 2 - .02), tubH / 2, 0); g.add(sTub);
  }
  const bTub = box(w, tubH, .06, tubMat); bTub.position.set(0, tubH / 2, -d / 2); g.add(bTub);
  const fFloor = box(w - .06, .04, d + .32, tubMat); fFloor.position.set(0, .02, .14); g.add(fFloor);
  // canvas panel seam ribs along the roof slope
  for (const sz of [-d * .24, d * .24]) for (const sx of [-1, 1]) {
    const rib = box(.03, .025, Math.hypot(w / 2, h), seamMat);
    rib.position.set(sx * w * .25, h * .5 + .01, sz);
    rib.rotation.y = Math.PI / 2; rib.rotation.x = sx * Math.atan2(h, w / 2);
    g.add(rib);
  }
  // poles and guy lines (rope tubes, not hairlines)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: .45, metalness: .6 });
  for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, h + .25, 8), poleMat); p.position.set(0, h / 2, sz * (d / 2 + .05)); p.castShadow = true; g.add(p); const fin = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), poleMat); fin.position.set(0, h + .14, sz * (d / 2 + .05)); g.add(fin); }
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6cfb8, roughness: 1 });
  const pegMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 });
  const guy = (A, B) => { const m = A.clone().lerp(B, .5); m.y -= .04; const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, m, B), 6, .012, 5), ropeMat); g.add(c); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const A = new THREE.Vector3(sx * w * .12, h * .82, sz * (d / 2 + .05)), B = new THREE.Vector3(sx * (w / 2 + 1.6), .02, sz * (d / 2 + 1.2));
    guy(A, B);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(.025, .02, .32, 6), pegMat); peg.position.set(B.x, .1, B.z); peg.rotation.z = sx * .3; g.add(peg);
  }
  // eave guy lines
  for (const sx of [-1, 1]) for (const fz of [-.25, .25]) {
    const A = new THREE.Vector3(sx * w / 2, .02, fz * d), B = new THREE.Vector3(sx * (w / 2 + .9), .02, fz * d + fz * .6);
    guy(A.clone().setY(.0), B);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(.022, .018, .26, 6), pegMat); peg.position.set(B.x, .08, B.z); g.add(peg);
  }
  return g;
}
function buildCamp(scene, anim) {
  const S = SITES.camp, g = new THREE.Group(), gy = heightAt(S.x, S.z);
  g.position.set(S.x, gy, S.z); scene.add(g);
  const spots = [[-4.5, -3.5, .5], [3.8, -4.5, -.4], [-1, -8, .1], [7.5, 0, -1.1]];
  spots.forEach(([x, z, r], ti) => { const t = tent(4.2, 3.4, 2.5, ti); t.position.set(x, heightAt(S.x + x, S.z + z) - gy, z); t.rotation.y = r; g.add(t); solids.push({ x: S.x + x, z: S.z + z, r: 2.4 }); });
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
  // Grounded expedition supply crates beside camp + lantern seated on crate
  const crateM = new THREE.MeshStandardMaterial({ color: 0x4b5336, roughness: .82, map: tx('canvas', 'c', 2) });
  const trimM = new THREE.MeshStandardMaterial({ color: 0x2a2d24, roughness: .7, metalness: .3 });
  const crate1 = box(.92, .52, .58, crateM); crate1.position.set(1.9, .26, 2.9); crate1.rotation.y = .22; g.add(crate1);
  const lid1 = box(.96, .06, .62, trimM); lid1.position.set(1.9, .54, 2.9); lid1.rotation.y = .22; g.add(lid1);
  const crate2 = box(.74, .42, .48, new THREE.MeshStandardMaterial({ color: 0x7b6548, roughness: .9, map: tx('canvas', 'c', 2) })); crate2.position.set(2.85, .21, 3.2); crate2.rotation.y = -.35; g.add(crate2);
  lan.position.set(1.9, .72, 2.9); g.add(lan);
  g.userData.fire = { light: fl, flames, group: g };
  return g;
}

// ---------- ruins with sheep skulls ----------
function stoneWall(len, hgt, thick = .62) {
  const g = new THREE.Group();
  // Smooth continuous weathered top-profile so crumbled tops step down naturally with ZERO floating stones!
  const cols = Math.max(4, Math.round(len * 2));
  const maxH = [];
  for (let i = 0; i < cols; i++) {
    const u = i / Math.max(1, cols - 1);
    const edgeDrop = Math.pow(Math.abs(u - .5) * 2, 1.8) * (.32 + rnd() * .25);
    const dip = Math.sin(u * 9.5 + len) * .14 + (rnd() - .5) * .18;
    maxH.push(Math.max(.35, hgt * (1 - edgeDrop + dip)));
  }
  const heightLimitAt = x => {
    const u = THREE.MathUtils.clamp((x + len / 2) / len, 0, 1);
    return maxH[Math.min(cols - 1, Math.floor(u * cols))];
  };
  let y = 0, row = 0;
  while (y < hgt * 1.05) {
    const rowH = row === 0 ? (.34 + rnd() * .08) : (.20 + rnd() * .13);
    let x = -len / 2 + (row % 2) * (.14 + rnd() * .14);
    let placedAny = false;
    while (x < len / 2 - .12) {
      const w = (row === 0 ? .52 : .28) + rnd() * .52;
      if (x + w > len / 2 + .08) break;
      const cx = x + w * .5;
      if (y + rowH * .5 <= heightLimitAt(cx)) {
        const bh = rowH * (.88 + rnd() * .20);
        const bd = thick * (.78 + rnd() * .34);
        const mat = MAT.ruinStones[Math.floor(rnd() * MAT.ruinStones.length)];
        const s = box(w * (.94 + rnd() * .08), bh, bd, mat);
        s.position.set(cx, y + bh * .5 - .04, (rnd() - .5) * .07);
        s.rotation.set((rnd() - .5) * .05, (rnd() - .5) * .07, (rnd() - .5) * .05);
        g.add(s);
        placedAny = true;
        // Moss cushions along top exposed stones
        if (y + rowH * 1.4 > heightLimitAt(cx) && rnd() < .42) {
          const ms = new THREE.Mesh(new THREE.SphereGeometry(.09 + rnd() * .08, 7, 5), MAT.mossClump);
          ms.scale.set(1.4, .42, 1.1);
          ms.position.set(cx + (rnd() - .5) * .1, y + bh, (rnd() - .5) * bd * .35);
          g.add(ms);
        }
      }
      x += w + .012 + rnd() * .025;
    }
    if (!placedAny) break;
    y += rowH * .90;
    row++;
  }
  // Fallen rubble pile scattered along wall base
  const rubbleN = Math.round(len * 2.4);
  for (let i = 0; i < rubbleN; i++) {
    const rx = (rnd() - .5) * (len + .6);
    const side = rnd() < .5 ? -1 : 1;
    const rz = side * (thick * .55 + rnd() * .85);
    const rw = .18 + rnd() * .34, rh = .12 + rnd() * .18, rd = .16 + rnd() * .28;
    const st = box(rw, rh, rd, MAT.ruinStones[Math.floor(rnd() * MAT.ruinStones.length)]);
    st.position.set(rx, rh * .42 - .03, rz);
    st.rotation.set((rnd() - .5) * .4, rnd() * 3.14, (rnd() - .5) * .4);
    g.add(st);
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
  const S = SITES.bunker, g = new THREE.Group();
  const gy = heightAt(S.x, S.z + 8);
  g.position.set(S.x, gy, S.z);
  scene.add(g);

  // ---- 1. Sculpted grassy & moss-covered Scottish hillside mound wrapping OVER and AROUND the bunker ----
  const moundGeo = new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI * .56);
  const mp = moundGeo.attributes.position;
  const mCol = new Float32Array(mp.count * 3);
  const mc = new THREE.Color();
  for (let i = 0; i < mp.count; i++) {
    let x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i);
    // Broad oval earthwork berm wrapping over the concrete roof (y ~ 5.2) and sloping out to the flanks
    x *= 15.5; y *= 6.6; z *= 12.8;
    // Organic Highland hillside lumpiness
    const n = Math.sin(x * .28 + z * .22) * .45 + Math.cos(x * .55 - z * .48) * .22;
    y += n * Math.max(0, y / 6.6);
    // Carve a clean recessed cut-in notch on the front face (+Z) for the concrete portal so zero mound turf clips the doorway!
    const inPortalX = Math.abs(x) < 4.4;
    if (z > 0.6 && inPortalX && y < 4.7) {
      const k = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 2.5, 4.4);
      z -= k * (z + 0.6);
    }
    mp.setXYZ(i, x, y - .45, z - 5.2);
    // Mottled olive grass / dark moss / earthy slope vertex tint
    const v = .72 + (Math.sin(x * .4 + z * .3) * .5 + .5) * .28;
    mc.setRGB(v * .84, v * .88, v * .66);
    if (y > 4.2) mc.lerp(new THREE.Color(.52, .58, .38), .35);
    mCol[i * 3] = mc.r; mCol[i * 3 + 1] = mc.g; mCol[i * 3 + 2] = mc.b;
  }
  moundGeo.setAttribute('color', new THREE.BufferAttribute(mCol, 3));
  moundGeo.computeVertexNormals();
  const moundMat = new THREE.MeshStandardMaterial({
    map: tx('island_grass', 'c', 5), normalMap: tx('island_grass', 'n', 5),
    roughness: .96, vertexColors: true, color: 0xffffff,
  });
  const mound = new THREE.Mesh(moundGeo, moundMat);
  mound.receiveShadow = true; mound.castShadow = true;
  g.add(mound);

  // Overhanging turf & moss sod lips spilling over the concrete portal lintel and cheek walls
  for (let i = 0; i < 14; i++) {
    const ox = -3.4 + (i / 13) * 6.8;
    const sod = new THREE.Mesh(new THREE.SphereGeometry(.55 + (i % 3) * .16, 10, 8), MAT.mossClump);
    sod.scale.set(1.4, .42, 1.1);
    sod.position.set(ox, 5.12 + Math.sin(i * 1.7) * .10, 1.02 + Math.cos(i * 2.1) * .14);
    g.add(sod);
  }

  // ---- 2. Stained concrete bunker portal & flanking cheek/retaining walls cut into the mound ----
  const conc = MAT.concreteOld;
  const concDark = texMat('cracked_concrete_wall', 0x7c7a74, 1, .96);
  const frameL = box(1.35, 4.7, 3.2, conc); frameL.position.set(-2.55, 2.3, .05); g.add(frameL);
  const frameR = box(1.35, 4.7, 3.2, conc); frameR.position.set(2.55, 2.3, .05); g.add(frameR);
  const lint = box(6.6, 1.15, 3.4, conc); lint.position.set(0, 4.55, .1); g.add(lint);
  // Recessed inner concrete doorframe reveals
  const innerLint = box(3.9, .38, .6, concDark); innerLint.position.set(0, 3.85, 1.35); g.add(innerLint);
  for (const sx of [-1, 1]) {
    const jamb = box(.28, 3.9, .6, concDark); jamb.position.set(sx * 1.85, 1.9, 1.35); g.add(jamb);
    // Sloped concrete retaining cheek walls emerging from the hillside turf flanks
    const wing = box(4.6, 3.1, .95, conc);
    wing.position.set(sx * 4.9, 1.3, 1.65); wing.rotation.y = sx * -.42; g.add(wing);
    const wingCap = box(4.75, .20, 1.12, concDark);
    wingCap.position.set(sx * 4.9, 2.9, 1.65); wingCap.rotation.y = sx * -.42; g.add(wingCap);
    // Turf shoulder spilling onto the back of each cheek wall
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), moundMat);
    shoulder.scale.set(3.2, 2.0, 2.8);
    shoulder.position.set(sx * 6.0, 1.4, -.4);
    g.add(shoulder);
  }

  // ---- 3. Dark recessed stairwell descending into warm interior light spill ----
  const tun = new THREE.MeshStandardMaterial({ color: 0x262b2c, roughness: .95 });
  const ceil = box(4.0, .35, 6.0, tun); ceil.position.set(0, 3.95, -2.6); g.add(ceil);
  for (const sx of [-1, 1]) {
    const tw = box(.3, 5.4, 6.0, tun); tw.position.set(sx * 1.85, 1.2, -2.6); g.add(tw);
  }
  const backMat = new THREE.MeshStandardMaterial({ color: 0x161410, emissive: 0xd98a36, emissiveIntensity: .38, roughness: .9 });
  const back = box(3.8, 5.8, .3, backMat); back.position.set(0, .9, -5.2); g.add(back);
  const tunFloor = box(3.8, .25, 2.4, tun); tunFloor.position.set(0, -2.95, -4.4); g.add(tunFloor);
  // Concrete steps descending cleanly into shadow
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const s = box(3.55, .26, .44, i % 2 ? MAT.concrete : concDark);
    s.position.set(0, -.06 - i * .24, 1.0 - i * .42); g.add(s);
  }
  // Low concrete curb walls flanking the outdoor stair throat
  for (const sx of [-1, 1]) {
    const curb = box(.28, .65, 3.8, concDark); curb.position.set(sx * 1.9, .28, 2.8); g.add(curb);
  }

  // ---- 4. Weathered rusted pipe railings with anchored stanchions ----
  for (const sx of [-1, 1]) {
    const rx = sx * 1.78;
    // Upper horizontal approach rail + descending stair rail
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, 3.2, 8), MAT.rust);
    topRail.rotation.x = Math.PI / 2; topRail.position.set(rx, 1.05, 3.0); g.add(topRail);
    const midRail = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, 3.2, 8), MAT.rust);
    midRail.rotation.x = Math.PI / 2; midRail.position.set(rx, .62, 3.0); g.add(midRail);
    const downRail = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, 3.4, 8), MAT.rust);
    downRail.rotation.x = Math.PI / 2 + .52; downRail.position.set(rx, .25, .15); g.add(downRail);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.032, .036, 1.1, 8), MAT.rust);
      p.position.set(rx, .55, 1.5 + i * 1.0); p.castShadow = true; g.add(p);
    }
  }

  // ---- 5. Subtle warm interior light spill & weathered industrial bulkhead lights ----
  for (let i = 0; i < 2; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(.85, .08, .16), new THREE.MeshStandardMaterial({ color: 0xffe8c2, emissive: 0xffb356, emissiveIntensity: 2.2 }));
    l.position.set(0, 3.7, -1.6 - i * 1.8); g.add(l);
  }
  const pl = new THREE.PointLight(0xffb45c, 12, 13, 1.6); pl.position.set(0, 2.4, -2.2); g.add(pl);
  const plOut = new THREE.PointLight(0xffd28e, 4.5, 9, 1.8); plOut.position.set(0, 3.4, 1.8); g.add(plOut);

  // ---- 6. Small weathered riveted industrial warning plaque (replaces cartoon blue flask sign) ----
  const plaqueTex = signTexture((x, w, h) => {
    x.fillStyle = '#3a3d36'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#9c8434'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
    // Rust & grime streaks across the plate
    for (let i = 0; i < 36; i++) {
      x.fillStyle = `rgba(92,48,22,${.12 + Math.random() * .22})`;
      x.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 14, 12 + Math.random() * 38);
    }
    // Muted distressed yellow hazard triangle on the left
    x.fillStyle = '#b99628';
    x.beginPath(); x.moveTo(54, 24); x.lineTo(90, 96); x.lineTo(18, 96); x.closePath(); x.fill();
    x.strokeStyle = '#1f1e1a'; x.lineWidth = 4; x.stroke();
    hazardSymbol(x, 54, 70, .42);
    // Stenciled industrial text
    x.fillStyle = '#d4ccb4'; x.font = 'bold 20px monospace'; x.fillText('SECTOR 04', 106, 54);
    x.fillStyle = '#b99628'; x.font = 'bold 16px monospace'; x.fillText('LAB ACCESS', 106, 82);
    // Corner rivets
    x.fillStyle = '#222420';
    for (const [rx, ry] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) { x.beginPath(); x.arc(rx, ry, 4, 0, 7); x.fill(); }
  }, 256, 128, '#3a3d36');
  const plaque = box(1.22, .60, .05, new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: .78, metalness: .35 }));
  plaque.position.set(0, 4.24, 1.86); g.add(plaque);

  // Rust streaks under the lintel + industrial conduit pipes + amber beacon + drainage grate
  for (const sx of [-1, 1]) {
    const st = box(.11, 1.5, .02, new THREE.MeshStandardMaterial({ color: 0x5c321a, roughness: .95, transparent: true, opacity: .65 }));
    st.position.set(sx * 1.55, 3.55, 1.72); g.add(st);
  }
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .24, 14), new THREE.MeshStandardMaterial({ color: 0xd98424, emissive: 0xff8a10, emissiveIntensity: 1.6, roughness: .35 }));
  beacon.position.set(2.45, 5.0, 1.4); g.add(beacon);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .28, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: .6, metalness: .6, wireframe: true }));
  cage.position.copy(beacon.position); g.add(cage);
  const bl = new THREE.PointLight(0xff9c30, 3, 8, 1.8); bl.position.set(2.45, 4.9, 1.9); g.add(bl);
  anim.push(t => { const k = .55 + .45 * Math.pow(Math.max(0, Math.sin(t * 2.4)), 3); beacon.material.emissiveIntensity = .5 + 1.8 * k; bl.intensity = 1.2 + 3 * k; });
  for (const dx of [0, .16]) { const cp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 4.0, 8), MAT.rust); cp.position.set(3.2 + dx, 2.0, 1.68); g.add(cp); }
  const grate = box(1.3, .04, .52, new THREE.MeshStandardMaterial({ color: 0x2a2c2b, roughness: .75, metalness: .6 })); grate.position.set(0, .02, 4.6); g.add(grate);
  for (let i = 0; i < 6; i++) { const sl = box(.04, .05, .48, new THREE.MeshStandardMaterial({ color: 0x111212, roughness: .8 })); sl.position.set(-.5 + i * .2, .03, 4.6); g.add(sl); }

  // ---- 7. Grey lichen-covered coastal boulders nestled naturally into the hillside flanks ----
  const mkBoulder = (sx, sy, sz, px, py, pz, ry) => {
    const bg = new THREE.IcosahedronGeometry(1, 2);
    const bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const vx = bp.getX(i), vy = bp.getY(i), vz = bp.getZ(i);
      const n = .82 + .24 * Math.sin(vx * 3.7 + vy * 2.9 + px) * Math.cos(vz * 4.1 - vx * 2.3);
      bp.setXYZ(i, vx * sx * n, vy * sy * n, vz * sz * n);
    }
    bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, MAT.coastalBoulder);
    bm.position.set(px, py, pz); bm.rotation.y = ry; bm.castShadow = bm.receiveShadow = true;
    g.add(bm);
  };
  mkBoulder(1.45, .95, 1.25, -7.2, .35, 1.4, .4);
  mkBoulder(1.85, 1.15, 1.45,  7.4, .45, 0.8, 1.2);
  mkBoulder(.95, .62, .85,  -8.4, .18, 3.6, 2.1);
  mkBoulder(1.10, .72, .92,   8.2, .22, 3.2, .9);
  mkBoulder(1.30, .82, 1.10, -4.6, 2.6, -1.8, 1.7);
  mkBoulder(1.40, .88, 1.05,  5.1, 2.5, -1.6, 2.8);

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
