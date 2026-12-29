// ANTHRAX ISLAND v0.1 — audio-first overnight island explorer for kids (three.js r170).
import * as THREE from 'three';
import { loadAssets } from './assets.js';
import { buildTerrain, buildSea, buildSky, Grass, heightAt, walkable, inland, pathDist, SITES, solids } from './island.js';
import { buildLandmarks } from './build.js';
import { Figure } from './figure.js';
import { Controls } from './controls.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';
import { createV2 } from './v02.js';
import { mergeStatic } from './merge.js';
import { createV3 } from './v03.js';
import { createV4 } from './v04.js';
import { createV5 } from './v05.js';
import { createLab } from './lab.js';
import { buildNature, buildSurf, buildMountains } from './exterior.js';

const $ = s => document.querySelector(s);
const Q = new URLSearchParams(location.search);
const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
const bar = $('#loadbar i');

const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, .1, 3200);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 72 : 58; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

const controls = new Controls(camera, canvas, $('#stick'), $('#stick-knob'));
Voice.init();
const cap = $('#caption');
Voice.on((ev, id) => { if (ev === 'change') { cap.textContent = LINES[id] ? LINES[id].t : ''; cap.classList.add('on'); } else cap.classList.remove('on'); });

const save = (() => { try { return JSON.parse(localStorage.getItem('anthrax.v1')) || {}; } catch (e) { return {}; } })();
const saveWrite = () => { try { localStorage.setItem('anthrax.v1', JSON.stringify(save)); } catch (e) { } };

let nature = null, surf = null, mountains = null;
// Charlie's suit choices: red / green puffy sealed suits, white coverall + GP-5 mask, plain white coverall.
// Old saves (yellow / blue / white) and unknown names map onto a valid new suit.
const SUIT_CARD = { red: 'red', green: 'green', gp5: 'gp5', plain: 'white' };
const OLD_SUITS = { yellow: 'red', blue: 'red', white: 'plain', olive: 'green', orange: 'red' };
function normSuit(s, fallback = 'red') { return SUIT_CARD[s] ? s : (OLD_SUITS[s] || fallback); }
const suitCard = s => 'assets/concepts/card-' + SUIT_CARD[normSuit(s)] + '.jpg';
if (save.suit) save.suit = normSuit(save.suit);
let hero, friends = [], v2 = null, v3 = null, v4 = null, v5 = null, lab = null, light, sea, grass, landmarks, started = false, phase = 'intro', suit = save.suit || null;
const clock = new THREE.Clock();
const WALK = 1.35, JOG = 3.0, RUN = 5.4; let runHeld = false;
const anim = [];

// ---------- characters ----------
class Walker {
  constructor(kind, suitId, look = null) { this.fig = new Figure(kind); this.fig.look = look; this.fig.dress(suitId); scene.add(this.fig.root); this.pos = new THREE.Vector3(); this.vel = new THREE.Vector2(); this.heading = 0; this.speed = 0; }
  place(x, z, h = 0) { this.pos.set(x, groundY(x, z), z); this.heading = h; this.vel.set(0, 0); this.sync(); }
  sync() { this.fig.root.position.copy(this.pos); this.fig.root.rotation.y = this.heading; }
}
function groundY(x, z) {
  if (lab && lab.inside()) return lab.floorY();
  if (lab) { const sy = lab.stairGroundY(x, z); if (sy !== null) return sy; }
  // dock deck
  const d = landmarks && landmarks.dock;
  if (d && Math.abs(x - SITES.dock.x) < 1.6 && z > d.z0 - 3 && z < d.end + 1) return Math.max(d.deckY, heightAt(x, z));
  return heightAt(x, z);
}
function onDock(x, z) { const d = landmarks.dock; return Math.abs(x - SITES.dock.x) < 1.6 && z > d.z0 - 3 && z < d.end + 1; }

const FRIENDS = [
  { id: 'james',   name: 'James',   suit: 'gp5_james',  card: 'assets/concepts/card-moss.jpg',  dx: -2.6, dz: -3.1, lines: ['james_g1', 'james_g2'] },
  { id: 'michael', name: 'Michael', suit: 'gp5_michael',  card: 'assets/concepts/card-beep.jpg',  dx:  2.6, dz: -3.1, lines: ['michael_g1', 'michael_g2'] },
  { id: 'nathan',  name: 'Nathan',  suit: 'gp5_nathan', card: 'assets/concepts/card-scout.jpg', dx: -1.9, dz: -5.5, lines: ['nathan_g1', 'nathan_g2'] },
  { id: 'pip',     name: 'Pip',     suit: 'gp5_pip',   card: 'assets/concepts/card-pip.jpg',   dx:  1.9, dz: -5.5, lines: ['pip_g1', 'pip_g2'] },
];

// ---------- cues: tappable signs / props with spoken lines + picture bubble ----------
const CUES = []; // {obj, line, pic, r}
function addCue(obj, line, pic, r = 6) { CUES.push({ obj, line, pic, r }); }

// ---------- beacons ----------
const beacons = {};
function beacon(id, x, z, color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .12; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .045, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.y = 3.5; g.add(beam);
  g.position.set(x, heightAt(x, z), z); scene.add(g);
  beacons[id] = { g, ring }; return g;
}

// ---------- build ----------
async function boot() {
  try {
    await loadAssets(renderer, p => bar.style.width = (p * 100).toFixed(0) + '%');
    light = buildSky(scene, renderer, isMobile);
    buildTerrain(scene); sea = buildSea(scene);
    landmarks = buildLandmarks(scene);
    nature = buildNature(scene, { mobile: isMobile }); surf = buildSurf(scene); mountains = buildMountains(scene);
    grass = new Grass(scene, { perTile: isMobile ? 650 : 1000, mask: (x, z) => {
      const h = heightAt(x, z); if (h < 1.6 || inland(x, z) < .03) return 0;
      if (pathDist(x, z) < 1.8) return .15;
      for (const s of Object.values(SITES)) if (Math.hypot(x - s.x, z - s.z) < s.r * .75) return .2;
      return .95;
    } });
    hero = new Walker('eli', suit || 'red', { hair: 0x6b4a2a, style: 'short' });
    const D = SITES.dock, dz = landmarks.dock.z0 - 1;
    hero.place(D.x, dz, Math.PI);
    for (const f of FRIENDS) {
      const w = new Walker('eli', f.suit, { james: { hair: 0x2a211c, style: 'short', beard: 0x2e241d }, michael: { hair: 0x8a8a86, style: 'short', beard: 0x8f8f8a }, nathan: { hair: 0x1d1712, style: 'crop', beard: 0x241c16 }, pip: { hair: 0xb5763a, style: 'swept' } }[f.id]); w.place(D.x + f.dx, dz + f.dz, 0); w.info = f; w.n = 0; friends.push(w);
    }
    // beacons + cues at landmarks
    const bc = { camp: 0xffc23a, ruins: 0xbfe3ff, bunker: 0xffe27a, charlie: 0xff7a5a, facility: 0xc8f0a0, dock: 0xffffff };
    for (const [id, s] of Object.entries(SITES)) { if (id === 'dock') continue; beacon(id, s.x, id === 'bunker' ? s.z + 5 : s.z, bc[id]); }
    setupCues();
    buildMapPins();
    v2 = createV2({ scene, camera, controls, hero, friends, landmarks, groundY, onDock, nearestSite, nearestFriend, runHeld: () => runHeld, started: () => started, phase: () => phase, resetSaid: id => { for (const k of Object.keys(said)) delete said[k]; said[id] = true; lastSite = id; }, onTravel: () => { if (lab && lab.inside()) lab.forceExit(); if (v2 && v2.closeTalkBack) v2.closeTalkBack(false); Voice.stop(); cap.classList.remove('on'); bub.classList.remove('on'); bubTarget = null; } });
    // perf: merge static scenery (not characters / vehicles / markers) into fewer draw calls
    console.info("static merge", JSON.stringify(mergeStatic(scene, [hero.fig.root, ...friends.map(f => f.fig.root), v2.atv.obj, v2.boat.obj, ...scene.children.filter(o => o.isPoints || o.isSprite)])));
    v3 = createV3({ scene, camera, renderer, hero, friends, light, landmarks, v2, started: () => started, phase: () => phase, showBubble });
    v4 = createV4({ scene, camera, renderer, hero, friends, v2, v3, started: () => started, phase: () => phase });
    v5 = createV5({
      scene, camera, renderer, hero, friends, v2, v3, v4, groundY,
      started: () => started, phase: () => phase, getSuit: () => suit,
      openSuitsForMulti: () => {
        $('#intro').classList.add('gone');
        $('#suits').classList.add('on'); phase = 'suits'; Voice.play('welcome');
      },
    });
    lab = createLab({ scene, camera, renderer, controls, hero, friends, v2, v4, started: () => started, phase: () => phase });
    controls.snapBehind(hero.heading);
    $('#intro').classList.add('ready'); $('#enter').disabled = false; if ($('#playtogether')) $('#playtogether').disabled = false;
    window.__ready = true;
    if (Q.get('join') && /^\d{4}$/.test(Q.get('join'))) { v5.setPendingCode(Q.get('join')); startGame(normSuit(Q.get('suit') || suit)); }
    else if (Q.get('skip')) { startGame(normSuit(Q.get('suit') || suit)); }
  } catch (e) { console.error(e); window.__error = String(e && e.stack || e); }
}

function setupCues() {
  const pic = { camp: 'tent-camp', ruins: 'ruins-bones', charlie: 'charlie-bomb-site', bunker: 'bunker-entrance', facility: 'bunker-entrance', dock: 'map-aerial' };
  scene.traverse(o => { });
  for (const id of Object.keys(SITES)) addCue({ site: id }, 'at_' + id, pic[id], SITES[id].r);
}

// ---------- UI flow ----------
function startGame(s) {
  s = normSuit(s);
  suit = s; save.suit = s; saveWrite();
  hero.fig.dress(s); $('#suitbadge img').src = suitCard(s);
  $('#intro').classList.add('gone'); $('#suits').classList.remove('on');
  document.body.classList.add('playing'); started = true; phase = 'play';
  Voice.play('dock_intro');
  if (v5) v5.onStartGame();
}
$('#enter').addEventListener('click', () => {
  if (v5) v5.setPendingCode(null);
  Voice.unlock();
  $('#intro').classList.add('gone');
  if (suit && Q.get('resume') !== '0' && save.suit) { /* still show picker so kids can choose */ }
  $('#suits').classList.add('on'); phase = 'suits'; Voice.play('welcome');
});
let picked = null;
document.querySelectorAll('.suitcard').forEach(b => b.addEventListener('click', () => {
  picked = b.dataset.suit; document.querySelectorAll('.suitcard').forEach(x => x.classList.toggle('sel', x === b));
  $('#suitgo').classList.add('ready'); Voice.play('suit_' + picked);
  hero.fig.dress(picked);
}));
$('#suitgo').addEventListener('click', () => { if (!picked) return; if (phase === 'suits') startGame(picked); else { suit = picked; save.suit = suit; saveWrite(); hero.fig.dress(suit); $('#suitbadge img').src = suitCard(suit); $('#suits').classList.remove('on'); phase = 'play'; if (v5) v5.onSuitChange(suit); } });
$('#suitbtn').addEventListener('click', () => { picked = suit; document.querySelectorAll('.suitcard').forEach(x => x.classList.toggle('sel', x.dataset.suit === suit)); $('#suitgo').classList.add('ready'); $('#suits').classList.add('on'); phase = 'suits2'; Voice.play('pick_suit'); });
$('#suitbadge').addEventListener('click', () => $('#suitbtn').click());
$('#replay').addEventListener('click', () => Voice.replay());

// map
const PICS = { dock: 'map-aerial', camp: 'tent-camp', ruins: 'ruins-bones', bunker: 'bunker-entrance', charlie: 'charlie-bomb-site', facility: 'bunker-entrance' };
function buildMapPins() {
  const m = $('#mo-map');
  for (const [id, s] of Object.entries(SITES)) {
    const b = document.createElement('button'); b.className = 'pin'; b.dataset.site = id; b.setAttribute('aria-label', s.name);
    b.style.left = (s.pin[0] * 100) + '%'; b.style.top = (s.pin[1] * 100) + '%';
    b.innerHTML = '<img src="assets/concepts/' + PICS[id] + '.jpg" alt="">';
    b.addEventListener('click', () => { if (v2) v2.travelTo(id); else Voice.play('at_' + id); });
    m.appendChild(b);
  }
  const me = document.createElement('div'); me.className = 'pin me'; me.id = 'mepin'; m.appendChild(me);
}
function updateMePin() {
  // world -> aerial image mapping (approx; tuned to the concept map)
  const u = .5 + hero.pos.x / 290, v = .54 + hero.pos.z / 370;
  const me = $('#mepin'); me.style.left = (u * 100) + '%'; me.style.top = (v * 100) + '%';
  document.querySelectorAll('#mo-map .pin.here').forEach(p => p.classList.remove('here'));
  let near = null;
  for (const [id, s] of Object.entries(SITES)) if (Math.hypot((s.pin[0] - u) * 1.78, s.pin[1] - v) < .075) near = id;
  me.classList.toggle('hidden', !!near);
  if (near) document.querySelector('#mo-map .pin[data-site="' + near + '"]').classList.add('here');
}
$('#mapbtn').addEventListener('click', () => { updateMePin(); $('#mapov').classList.add('on'); Voice.play('map_open'); });
$('#mapov .close').addEventListener('click', () => $('#mapov').classList.remove('on'));

// ---------- talking ----------
const bub = $('#talkbub'); let bubTarget = null, bubT = 0;
function showBubble(obj3, pic, text, secs = 4.5) {
  bub.querySelector('img').src = 'assets/concepts/' + pic + '.jpg'; bub.querySelector('span').textContent = text || '';
  bub.classList.add('on'); bubTarget = obj3; bubT = secs;
}
function placeBubble() {
  if (!bubTarget) return;
  bubT -= clock.getDelta0 || 0;
  const p = bubTarget.clone(); p.y += 1.75; p.project(camera);
  // keep the whole bubble on screen (was clipped off the left edge when the speaker stood near the screen edge)
  let sx = (p.x * .5 + .5) * innerWidth, sy = (-p.y * .5 + .5) * innerHeight;
  const bw = bub.offsetWidth / 2, topSafe = (innerHeight < 500 || innerWidth < 900) ? 84 : 104;
  sx = Math.min(Math.max(sx, bw + 10), innerWidth - bw - 10); sy = Math.min(Math.max(sy, topSafe + bub.offsetHeight), innerHeight - 16);
  bub.style.left = sx + 'px'; bub.style.top = sy + 'px';
  if (bubT <= 0 || p.z > 1) { bub.classList.remove('on'); bubTarget = null; }
}
function talkFriend(f) { if (v2) { v2.talk(f); return; }
  const L = f.info.lines[f.n % f.info.lines.length]; f.n++;
  Voice.play(L); showBubble(f.pos, (f.info.card || 'assets/concepts/card-pip.jpg').replace(/^assets\/concepts\//, '').replace(/\.jpg$/, ''), f.info.name);
}
const ray = new THREE.Raycaster();
function nearestFriend(maxD = 4.5) { let best = null, bd = maxD; for (const f of friends) { const d = Math.hypot(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z); if (d < bd) { bd = d; best = f; } } return best; }
function nearestSite(maxK = 1) { let best = null, bd = 1e9; for (const [id, s] of Object.entries(SITES)) { const zz = id === 'bunker' ? s.z + 5 : s.z; const d = Math.hypot(s.x - hero.pos.x, zz - hero.pos.z); if (d < s.r * maxK && d < bd) { bd = d; best = id; } } return best; }
controls.onTap = (cx, cy) => {
  if (!started || phase !== 'play') return;
  if (lab && lab.onTap(cx, cy)) return;
  if (v4 && v4.onTap(cx, cy)) return;
  if (v5 && v5.onTap(cx, cy)) return;
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), camera);
  for (const f of friends) { const hits = ray.intersectObject(f.fig.root, true); if (hits.length && hits[0].distance < 40) { talkFriend(f); return; } }
  // tap near a beacon / landmark: say what it is
  const p = new THREE.Vector3();
  for (const c of CUES) { const s = SITES[c.obj.site]; p.set(s.x, heightAt(s.x, s.z) + 2, s.z).project(camera); const sx = (p.x * .5 + .5) * innerWidth, sy = (-p.y * .5 + .5) * innerHeight; if (p.z < 1 && Math.hypot(sx - cx, sy - cy) < 70) { Voice.play(c.line); return; } }
};
$('#action').addEventListener('click', () => {
  if (lab && lab.onAction()) return;
  if (v4 && v4.onAction()) return;
  if (v2) { v2.onAction(); return; }
  const f = nearestFriend(); if (f) { talkFriend(f); return; }
  const s = nearestSite(1.1); if (s) Voice.play('at_' + s);
});
(() => { const b = $('#runbtn'); const on = e => { e.preventDefault(); runHeld = true; b.classList.add('on'); }; const off = () => { runHeld = false; b.classList.remove('on'); }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); })();
addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'KeyE') $('#action').click(); });

// ---------- loop ----------
const said = {}; let seaSaid = -1e9, t = 0, lastSite = null;
function update(dt) {
  t += dt;
  if (sea) sea.uni.uTime.value = t;
  if (nature) nature.update(dt);
  if (surf) surf.uni.uTime.value = t;
  if (sea && sea.uni.uHor && v3) { const nk = v3.debug().nightK; sea.uni.uNight.value = nk; if (surf) surf.uni.uNight.value = nk; if (mountains) { mountains.uni.uNight.value = nk; mountains.uni.uHaze.value.copy(scene.fog.color); } if (v3.skyColors) { sea.uni.uHor.value.copy(v3.skyColors().hor); sea.uni.uZen.value.copy(v3.skyColors().zen); } if (light && light.sun && sea.uni.uSunDir) { sea.uni.uSunDir.value.copy(light.sun.position).sub(light.sun.target.position).normalize(); sea.uni.uSunCol.value.copy(light.sun.color); } }
  for (const a of (landmarks ? landmarks.anim : [])) a(t);
  for (const b of Object.values(beacons)) { b.ring.scale.setScalar(1 + .12 * Math.sin(t * 2.2)); b.ring.material.opacity = .55 + .25 * Math.sin(t * 2.2); }
  if (started && phase === 'play' && v2 && v2.mode() !== 'foot') {
    // driving: v2 handles vehicle, crew seats and camera
    grass.update(dt, hero.pos);
    light.sun.position.set(hero.pos.x - 40, hero.pos.y + 70, hero.pos.z + 30); light.sun.target.position.copy(hero.pos); light.sun.target.updateMatrixWorld();
    const s = nearestSite(.9); const pl = $('#place'); if (s && v2.mode() === 'atv') { pl.textContent = SITES[s].name; pl.classList.add('on'); } else pl.classList.remove('on');
  } else if (started && phase === 'play') {
    const w = controls.wish();
    const mag = Math.min(1, Math.hypot(w.x, w.z) / controls.maxSpeed);
    const sprint = runHeld || controls.keys.ShiftLeft || controls.keys.ShiftRight;
    // analog blend: small push = slow walk, full push = jog, sprint = run
    const top = (sprint ? RUN : (WALK + (JOG - WALK) * Math.pow(mag, 1.2))) * (v3 ? v3.speedScale() : 1);
    const tx_ = mag > .02 ? w.x / (controls.maxSpeed * mag) * top * mag ** .35 * (sprint ? 1 : 1) : 0;
    const tz_ = mag > .02 ? w.z / (controls.maxSpeed * mag) * top * mag ** .35 : 0;
    const want = mag > .02 ? top * Math.pow(mag, .6) : 0;
    const dxn = mag > .02 ? w.x / (controls.maxSpeed * mag) : 0, dzn = mag > .02 ? w.z / (controls.maxSpeed * mag) : 0;
    const accel = want > hero.vel.length() ? 5.5 : 7.5; // smooth accel, slightly quicker decel
    const a = 1 - Math.exp(-dt * accel);
    hero.vel.x += (dxn * want - hero.vel.x) * a; hero.vel.y += (dzn * want - hero.vel.y) * a;
    const sp = hero.vel.length(); hero.speed = sp;
    if (sp > .04) {
      const nx = hero.pos.x + hero.vel.x * dt, nz = hero.pos.z + hero.vel.y * dt;
      const ok = (x, z) => (lab && lab.inside()) ? lab.walkable(x, z) : (onDock(x, z) || walkable(x, z) || (lab && lab.stairGroundY(x, z) !== null));
      if (ok(nx, nz)) { hero.pos.x = nx; hero.pos.z = nz; }
      else if (ok(nx, hero.pos.z)) hero.pos.x = nx;
      else if (ok(hero.pos.x, nz)) hero.pos.z = nz;
      else if (t - seaSaid > 12 && heightAt(nx, nz) < .35) { seaSaid = t; Voice.play('sea_edge'); }
      const wantH = Math.atan2(hero.vel.x, hero.vel.y); let dh = wantH - hero.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      // damped turn: limit turn rate so turning feels natural instead of snapping
      const maxTurn = (sprint ? 4.5 : 6.5) * dt; hero.heading += THREE.MathUtils.clamp(dh * (1 - Math.exp(-dt * 7)), -maxTurn, maxTurn);
    }
    const runK = THREE.MathUtils.clamp((sp - JOG) / (RUN - JOG), 0, 1);
    hero.pos.y = groundY(hero.pos.x, hero.pos.z); hero.sync(); hero.fig.update(dt, sp, { stride: .40 + runK * .22, lean: runK * .16 });
    controls.update(dt, hero);
    if (!lab || !lab.inside()) grass.update(dt, hero.pos);
    light.sun.position.set(hero.pos.x - 40, hero.pos.y + 70, hero.pos.z + 30); light.sun.target.position.copy(hero.pos); light.sun.target.updateMatrixWorld();
    // landmark arrival lines
    const s = nearestSite(.9);
    if (s && s !== lastSite && !said[s]) { said[s] = true; if (s !== 'dock') Voice.play('at_' + s); }
    lastSite = s;
    const pl = $('#place'); if (s) { pl.textContent = SITES[s].name; pl.classList.add('on'); } else pl.classList.remove('on');

  }
  if (v2) v2.update(dt);
  if (v3) v3.update(dt);
  if (v4) v4.update(dt);
  if (v5) v5.update(dt);
  if (lab) lab.update(dt);
  if (hero && !(started && phase === 'play')) {
    // suit picker: slow orbit view of the hero on the dock with friends
    hero.fig.update(dt, 0, {}); for (const f of friends) f.fig.update(dt, 0, {});
    const ang = Math.PI + Math.sin(t * .15) * .35;
    camera.position.set(hero.pos.x + Math.sin(ang) * 4.2, hero.pos.y + 1.5, hero.pos.z + Math.cos(ang) * 4.2); camera.lookAt(hero.pos.x, hero.pos.y + .75, hero.pos.z);
    grass.update(dt, hero.pos);
  }
  if (bubTarget) { bubT -= dt; placeBubble(); }
  if (window.__cam) { camera.position.set(...window.__cam.p); camera.lookAt(...window.__cam.l); }
  renderer.render(scene, camera);
  window.__frames = (window.__frames || 0) + 1;
}
function loop() { requestAnimationFrame(loop); update(Math.min(.05, clock.getDelta())); }
boot(); loop();

window.__game = {
  get hero() { return hero; }, get friends() { return friends; }, SITES, get phase() { return phase; }, get suit() { return suit; },
  teleport(x, z, h) { hero.place(x, z, h); controls.snapBehind(h); },
  say: id => Voice.play(id), Voice, heightAt, walkable, solids,
  renderer,
  look(yaw, pitch) { controls.tYaw = controls.yaw = yaw; if (pitch !== undefined) controls.tPitch = controls.pitch = pitch; },
  get camera() { return camera; }, scene, get v2() { return v2; }, get v3() { return v3; }, get v4() { return v4; }, get v5() { return v5; }, get lab() { return lab; }, controls,
};
