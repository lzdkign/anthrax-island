// v0.4: island finds (dig spots + surface pickups), points, backpack + gifting, and the tap-yourself emoji wheel.
// Designed for v0.5 multiplayer: every social action goes through the public API on window.__game.v4
//   showEmoji(who, emoji, opts?)   who = 'scout' | 'pip' | 'moss' | 'beep' (or any future player id)
//   express(emoji)                 local player picks an emoji (shows bubble + friends react); emits 'emoji'
//   collect(spotId, opts?)         dig a spot / pick up a find; emits 'collect'
//   giveGift(itemId, toWho, opts?) gift a backpack item to a friend; emits 'gift'
//   digAt(spotId)                  alias of collect for dig spots
//   on(fn) / off(fn)               subscribe to { type: 'emoji' | 'collect' | 'gift', ... } events
import * as THREE from 'three';
import { heightAt, walkable, SITES, insideSolid } from './island.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';

const $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;

// ---------- items ----------
export const ITEMS = {
  spore:   { pts: 25, name: 'Spore Sample Jar' },
  mask:    { pts: 30, name: 'Vintage Gas Mask' },
  compass: { pts: 20, name: 'Old Brass Compass' },
  badge:   { pts: 20, name: 'Vintage Lab Badge' },
  fossil:  { pts: 15, name: 'Fossil' },
  rock:    { pts: 15, name: 'Cool Rock' },
  shell:   { pts: 10, name: 'Seashell' },
  crystal: { pts: 20, name: 'Shiny Crystal' },
  smores:  { pts: 15, name: "S'mores Pack" },
};
// Canvas-drawn icons (crisp on every device, no emoji-font dependency for items).
const iconCache = {};
export function itemIcon(id, size = 128) {
  const key = id + size; if (iconCache[key]) return iconCache[key];
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const s = size / 128;
  g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  const stroke = (col = '#2b2416', w = 6) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  if (id === 'spore') {
    g.fillStyle = '#bfe9d8'; g.beginPath(); g.roundRect(44, 26, 40, 86, 16); g.fill(); stroke('#2e6b58');
    g.fillStyle = '#5fe0a8'; g.beginPath(); g.roundRect(50, 62, 28, 44, 12); g.fill();
    g.fillStyle = '#9aa5ad'; g.beginPath(); g.roundRect(40, 12, 48, 20, 6); g.fill(); stroke('#3a4248', 5);
    g.fillStyle = '#fff'; g.fillRect(53, 36, 6, 40);
  } else if (id === 'mask') {
    g.fillStyle = '#3f4a3a'; g.beginPath(); g.ellipse(62, 52, 40, 36, 0, 0, 7); g.fill(); stroke();
    g.fillStyle = '#bfe3f5'; for (const x of [46, 78]) { g.beginPath(); g.arc(x, 48, 13, 0, 7); g.fill(); stroke('#1d2a30', 4); }
    g.fillStyle = '#6b7560'; g.beginPath(); g.roundRect(48, 76, 30, 40, 10); g.fill(); stroke();
    g.strokeStyle = '#2b2416'; g.lineWidth = 5; g.beginPath(); g.moveTo(24, 44); g.lineTo(8, 36); g.moveTo(100, 44); g.lineTo(116, 36); g.stroke();
  } else if (id === 'compass') {
    g.fillStyle = '#d9a63a'; g.beginPath(); g.arc(64, 68, 46, 0, 7); g.fill(); stroke('#6b4a10');
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(64, 68, 34, 0, 7); g.fill(); stroke('#6b4a10', 3);
    g.fillStyle = '#d8342a'; g.beginPath(); g.moveTo(64, 40); g.lineTo(73, 68); g.lineTo(55, 68); g.fill();
    g.fillStyle = '#334'; g.beginPath(); g.moveTo(64, 96); g.lineTo(73, 68); g.lineTo(55, 68); g.fill();
    g.fillStyle = '#d9a63a'; g.beginPath(); g.arc(64, 16, 8, 0, 7); g.fill(); stroke('#6b4a10', 4);
  } else if (id === 'badge') {
    g.fillStyle = '#f4f0e2'; g.beginPath(); g.roundRect(22, 16, 84, 100, 10); g.fill(); stroke();
    g.fillStyle = '#2f86d6'; g.fillRect(22, 16, 84, 22);
    g.fillStyle = '#e8c9a0'; g.beginPath(); g.arc(50, 66, 15, 0, 7); g.fill();
    g.fillStyle = '#5a7a3a'; g.fillRect(32, 82, 36, 24);
    g.fillStyle = '#8a8a8a'; g.fillRect(74, 60, 24, 5); g.fillRect(74, 72, 24, 5); g.fillRect(74, 84, 18, 5);
  } else if (id === 'fossil') {
    g.fillStyle = '#b9ad95'; g.beginPath(); g.ellipse(64, 66, 50, 42, -.2, 0, 7); g.fill(); stroke('#5e5544');
    g.strokeStyle = '#4a4234'; g.lineWidth = 6; g.beginPath(); g.arc(64, 66, 26, .4, 5.6); g.stroke();
    g.beginPath(); g.arc(64, 66, 13, .4, 5.2); g.stroke();
    for (let i = 0; i < 7; i++) { const a = .4 + i * .78; g.beginPath(); g.moveTo(64 + Math.cos(a) * 13, 66 + Math.sin(a) * 13); g.lineTo(64 + Math.cos(a) * 26, 66 + Math.sin(a) * 26); g.stroke(); }
  } else if (id === 'rock') {
    g.fillStyle = '#8d8f96'; g.beginPath(); g.moveTo(20, 84); g.lineTo(34, 40); g.lineTo(70, 24); g.lineTo(106, 50); g.lineTo(100, 96); g.lineTo(46, 106); g.closePath(); g.fill(); stroke('#3a3c42');
    g.fillStyle = '#b9bcc4'; g.beginPath(); g.moveTo(40, 46); g.lineTo(68, 32); g.lineTo(62, 58); g.closePath(); g.fill();
  } else if (id === 'shell') {
    g.fillStyle = '#f7c9b8'; g.beginPath(); g.moveTo(64, 104); g.arc(64, 70, 46, Math.PI * .95, Math.PI * 2.05); g.closePath(); g.fill(); stroke('#a4583e');
    g.strokeStyle = '#d98c72'; g.lineWidth = 4; for (const a of [-.6, -.3, 0, .3, .6]) { g.beginPath(); g.moveTo(64, 102); g.lineTo(64 + Math.sin(a) * 50, 70 - Math.cos(a) * 46); g.stroke(); }
  } else if (id === 'crystal') {
    g.fillStyle = '#7fe3ff'; g.beginPath(); g.moveTo(64, 10); g.lineTo(94, 44); g.lineTo(84, 114); g.lineTo(44, 114); g.lineTo(34, 44); g.closePath(); g.fill(); stroke('#1f6f8f');
    g.fillStyle = '#d8f7ff'; g.beginPath(); g.moveTo(64, 10); g.lineTo(64, 114); g.lineTo(44, 114); g.lineTo(34, 44); g.closePath(); g.fill();
    g.fillStyle = '#c79bff'; g.beginPath(); g.moveTo(96, 60); g.lineTo(116, 80); g.lineTo(110, 114); g.lineTo(90, 114); g.closePath(); g.fill(); stroke('#5a3a8f', 4);
  } else if (id === 'smores') {
    g.fillStyle = '#e9c98a'; g.fillRect(26, 30, 76, 70); stroke('#8a6a2a');
    g.fillStyle = '#5a3416'; g.fillRect(34, 50, 60, 12);
    g.fillStyle = '#fff'; for (const x of [42, 64, 86]) { g.beginPath(); g.arc(x, 80, 9, 0, 7); g.fill(); stroke('#ccc', 3); }
    g.fillStyle = '#d8342a'; g.fillRect(26, 30, 76, 12);
  }
  return (iconCache[key] = c.toDataURL());
}

// ---------- finds layout: [kind('dig'|'pick'), item, site, dx, dz] ----------
const SPOTS = [
  ['dig', 'spore',   'dock',     -14, -12],
  ['pick', 'shell',  'dock',      12, -8],
  ['pick', 'shell',  'dock',     -20, -22],
  ['dig', 'compass', 'camp',      12, 6],
  ['pick', 'smores', 'camp',      -9, -8],
  ['dig', 'fossil',  'camp',      4, -16],
  ['dig', 'badge',   'ruins',     14, 8],
  ['pick', 'crystal','ruins',    -14, -6],
  ['dig', 'rock',    'ruins',     -4, 16],
  ['dig', 'spore',   'bunker',   -12, 12],
  ['pick', 'mask',   'bunker',    12, 14],
  ['dig', 'mask',    'bunker',    16, 2],
  ['dig', 'spore',   'charlie',  -14, -8],
  ['pick', 'crystal','charlie',   12, 12],
  ['dig', 'fossil',  'charlie',   16, -12],
  ['dig', 'badge',   'facility', -12, 8],
  ['pick', 'mask',   'facility',  10, 12],
  ['dig', 'compass', 'facility',  2, -14],
  ['dig', 'rock',    'dock',      22, -30],
];

// ---------- emoji wheel ----------
export const WHEEL = [
  { g: 'feel', list: [['😊', 'happy'], ['😂', 'silly'], ['😲', 'wow'], ['😴', 'sleepy'], ['❤️', 'love'], ['🎉', 'party']] },
  { g: 'act', list: [['👋', 'wave'], ['👇', 'come'], ['🙌', 'cheer'], ['🎁', 'gift'], ['⛏️', 'dig'], ['⭐', 'star']] },
  { g: 'place', list: [['🚗', 'atv'], ['🚤', 'boat'], ['⛺', 'camp'], ['🏚️', 'ruins'], ['🚪', 'bunker'], ['💣', 'charlie']] },
];
const REACT = {
  '😊': ['🎉', '😊'], '😂': ['😂', '🤣'], '😲': ['😲', '👀'], '😴': ['😴', '💤'], '❤️': ['❤️', '🥰'], '🎉': ['🎉', '⭐'],
  '👋': ['👋', '😊'], '👇': ['🏃', '👍'], '🙌': ['🙌', '🎉'], '🎁': ['🎁', '❤️'], '⛏️': ['⛏️', '👍'], '⭐': ['⭐', '🎉'],
  '🚗': ['🚗', '🎉'], '🚤': ['🚤', '👍'], '⛺': ['⛺', '👍'], '🏚️': ['🏚️', '👀'], '🚪': ['🚪', '👀'], '💣': ['💣', '👀'],
};

const KEY = 'anthrax.v4';
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function saveS(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } }

export function createV4(ctx) {
  const { scene, camera, hero, friends, v2, v3 } = ctx;
  const playing = () => ctx.started() && ctx.phase() === 'play';
  const mode = () => (v2 ? v2.mode() : 'foot');
  let t = 0, lastNow = 0;
  const saved = load();
  let score = +saved.score || 0;
  const bag = Object.assign({}, saved.bag || {});
  const persist = () => saveS({ score, bag });
  const listeners = new Set();
  const emit = ev => { for (const f of listeners) { try { f(ev); } catch (e) { console.warn(e); } } };

  // ---------- HUD ----------
  const mk = (tag, id, html, label) => { const e = document.createElement(tag); if (id) e.id = id; if (html) e.innerHTML = html; if (label) e.setAttribute('aria-label', label); document.body.appendChild(e); return e; };
  const scoreEl = mk('div', 'score4', '<span class="star"></span><b>0</b>', 'Points');
  const scoreB = scoreEl.querySelector('b');
  const bagBtn = mk('button', 'bagbtn', '<span class="ic"></span><i class="cnt">0</i>', 'Backpack');
  const emoBtn = mk('button', 'emobtn', '😊', 'Emoji');
  const wheel = mk('div', 'wheel4', '');
  const bagOv = mk('div', 'bagov', '<div class="panel"><div class="grid"></div><button class="close" aria-label="Close"></button><div class="giftto"></div></div>');
  const fxLayer = mk('div', 'fx4', '');
  const shovelHint = mk('div', 'shovelhint', '⛏️');

  // soft synthesized sounds (no audio files)
  let AC = null;
  function ac() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { } return AC; }
  function tone(f, t0, dur, vol = .12, type = 'sine') { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; const s = a.currentTime + t0; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .015); g.gain.exponentialRampToValueAtTime(.0005, s + dur); o.connect(g).connect(a.destination); o.start(s); o.stop(s + dur + .05); }
  const sndPop = () => { tone(660, 0, .12, .1, 'triangle'); tone(990, .06, .16, .09, 'triangle'); };
  const sndChime = () => { [784, 988, 1319].forEach((f, i) => tone(f, i * .08, .35, .11)); };
  const sndDig = () => { tone(180, 0, .12, .16, 'sawtooth'); tone(150, .16, .12, .16, 'sawtooth'); tone(120, .32, .14, .16, 'sawtooth'); };
  const sndGift = () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .07, .3, .1)); };

  function refreshHUD() {
    scoreB.textContent = String(score);
    const n = Object.values(bag).reduce((a, b) => a + b, 0);
    bagBtn.querySelector('.cnt').textContent = String(n); bagBtn.classList.toggle('empty', n === 0);
  }
  function addPoints(p, wx, wy, wz) {
    score += p; persist(); refreshHUD();
    scoreEl.classList.remove('bump'); void scoreEl.offsetWidth; scoreEl.classList.add('bump');
    floatText('+' + p + ' ⭐', wx, wy, wz);
  }

  // ---------- screen projection helpers (reused vectors: no per-frame allocation) ----------
  const _v = new THREE.Vector3();
  function project(x, y, z) { _v.set(x, y, z).project(camera); return { x: (_v.x * .5 + .5) * innerWidth, y: (-_v.y * .5 + .5) * innerHeight, behind: _v.z > 1 }; }

  // floating DOM bits (points pops, gift arcs)
  const floats = [];
  function floatText(txt, x, y, z, cls = 'pop4') { const e = document.createElement('div'); e.className = cls; e.textContent = txt; fxLayer.appendChild(e); floats.push({ e, x, y, z, t: 0, t0: performance.now(), life: 1.8 }); }
  function updateFloats(dt) {
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.t = (performance.now() - f.t0) / 1000; const k = f.t / f.life;
      if (f.arc) { // gift: arc from a to b
        const u = clamp(f.t / f.life, 0, 1); f.x = f.arc.ax + (f.arc.bx - f.arc.ax) * u; f.z = f.arc.az + (f.arc.bz - f.arc.az) * u; f.y = f.arc.ay + (f.arc.by - f.arc.ay) * u + Math.sin(u * Math.PI) * 1.6;
      }
      const p = project(f.x, f.y + (f.arc ? 0 : k * 1.4), f.z);
      f.e.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (f.arc ? 1 : (k < .2 ? .4 + k * 3.5 : 1.1)).toFixed(3) + ')';
      f.e.style.opacity = p.behind ? '0' : String(k > .7 ? (1 - k) / .3 : 1);
      if (f.t >= f.life) { f.e.remove(); floats.splice(i, 1); }
    }
  }

  // ---------- emoji bubbles (one pooled DOM bubble per character) ----------
  const actors = new Map(); // remote player id -> { id, root, name, color, isPlayer, fig }
  function registerActor(id, info) { actors.set(id, Object.assign({ id, isPlayer: true }, info)); }
  function unregisterActor(id) {
    actors.delete(id);
    const b = bubbles.get(id); if (b) { b.e.remove(); bubbles.delete(id); }
  }
  const bubbles = new Map(); // who -> {e, t, life}
  function whoObj(who) {
    if (!who || who === 'scout' || who === 'me' || who === 'hero') return { root: hero.fig.root, id: 'scout', fig: hero.fig };
    if (actors.has(who)) return actors.get(who);
    const f = friends.find(f => f.info.id === who); return f ? { root: f.fig.root, id: f.info.id, fig: f.fig } : null;
  }
  function showEmoji(who, emoji, opts = {}) {
    const w = whoObj(who); if (!w) return false;
    let b = bubbles.get(w.id);
    if (!b) { const e = document.createElement('div'); e.className = 'emo4'; e.dataset.who = w.id; fxLayer.appendChild(e); b = { e, t: 0, life: 4 }; bubbles.set(w.id, b); }
    b.e.textContent = emoji; b.t = 0; b.t0 = performance.now(); b.life = opts.secs || 4.5; b.e.classList.remove('pop'); void b.e.offsetWidth; b.e.classList.add('pop', 'on');
    if (!opts.silent) sndPop();
    return true;
  }
  const _wp = new THREE.Vector3();
  function updateBubbles(dt) {
    for (const [id, b] of bubbles) {
      if (!b.e.classList.contains('on')) continue;
      b.t = (performance.now() - b.t0) / 1000; if (b.t > b.life) { b.e.classList.remove('on'); continue; }
      const w = whoObj(id); if (!w) { b.e.classList.remove('on'); continue; } w.root.getWorldPosition(_wp);
      const p = project(_wp.x, _wp.y + 1.62, _wp.z);
      b.e.style.left = p.x.toFixed(1) + 'px'; b.e.style.top = Math.max(p.y, 118).toFixed(1) + 'px';
      b.e.style.visibility = p.behind ? 'hidden' : '';
      b.e.style.opacity = b.t > b.life - .5 ? String((b.life - b.t) / .5) : '1';
    }
  }

  // friend reactions: scheduled emoji + little hop
  const reacts = [];
  function friendReact(emoji, delay0 = .55) {
    const r = REACT[emoji] || ['👍'];
    friends.forEach((f, i) => { reacts.push({ f, emoji: r[i % r.length], at: performance.now() + (delay0 + i * .28) * 1000 }); });
  }
  // 3D "Come Here!" beacons (Sasquatch-style callout ring on ground)
  const callBeacons = [];
  const callGeo = new THREE.RingGeometry(.5, .82, 32);
  function spawnBeacon(x, z, color = 0xffd23a) {
    const y = heightAt(x, z) + .12;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(callGeo, mat); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y, z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.12, .45, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(x, y + 3.5, z);
    scene.add(ring); scene.add(beam);
    callBeacons.push({ ring, beam, t0: performance.now(), life: 6 });
    sndChime();
  }
  function updateBeacons() {
    for (let i = callBeacons.length - 1; i >= 0; i--) {
      const b = callBeacons[i]; const age = (performance.now() - b.t0) / 1000;
      if (age >= b.life) { scene.remove(b.ring); scene.remove(b.beam); b.ring.material.dispose(); b.beam.geometry.dispose(); b.beam.material.dispose(); callBeacons.splice(i, 1); continue; }
      const p = (age * 1.4) % 1; const sc = 1 + p * 3.2;
      b.ring.scale.set(sc, sc, 1);
      const fade = age > b.life - 1 ? (b.life - age) : 1;
      b.ring.material.opacity = (1 - p) * .85 * fade;
      b.beam.material.opacity = (.22 + .12 * Math.sin(age * 6)) * fade;
    }
  }

  // Character emote animations (wave / cheer / hop)
  const charAnims = new Map(); // whoId -> { kind, t0, dur }
  function triggerAnim(who, kind = 'hop') {
    const w = whoObj(who); if (!w) return;
    charAnims.set(w.id, { kind, t0: performance.now(), dur: kind === 'wave' ? 1400 : 750 });
  }
  const hops = new Map();
  function updateReacts() {
    for (let i = reacts.length - 1; i >= 0; i--) { const r = reacts[i]; if (performance.now() >= r.at) { showEmoji(r.f.info.id, r.emoji, { silent: i % 2 === 1, secs: 3.4 }); hops.set(r.f, performance.now()); reacts.splice(i, 1); } }
    for (const [f, t0] of hops) { const k = (performance.now() - t0) / 600; if (k >= 1) { hops.delete(f); continue; } f.fig.root.position.y += Math.sin(k * Math.PI) * .28; }
    for (const [id, a] of charAnims) {
      const k = (performance.now() - a.t0) / a.dur;
      const w = whoObj(id);
      if (k >= 1 || !w) { charAnims.delete(id); continue; }
      if (a.kind === 'hop' || a.kind === 'cheer') {
        w.root.position.y += Math.sin(k * Math.PI) * (a.kind === 'cheer' ? .42 : .28);
      } else if (a.kind === 'wave') {
        const b = w.fig && w.fig.rig && w.fig.rig.bones;
        if (b && b.shR) { b.shR.rotation.z = -2.4 + Math.sin(k * Math.PI * 6) * .45; }
        else { w.root.rotation.z = Math.sin(k * Math.PI * 6) * .12; }
      }
    }
    updateBeacons();
  }

  // ---------- emoji wheel UI ----------
  {
    let html = '';
    for (const row of WHEEL) { html += '<div class="row ' + row.g + '">'; for (const [e, k] of row.list) html += '<button data-e="' + e + '" data-k="' + k + '" aria-label="' + k + '">' + e + '</button>'; html += '</div>'; }
    wheel.innerHTML = '<div class="box">' + html + '</div>';
  }
  let wheelOpen = false;
  function openWheel() { if (!playing()) return; closeBag(); wheel.classList.add('on'); wheelOpen = true; sndPop(); }
  function closeWheel() { wheel.classList.remove('on'); wheelOpen = false; }
  wheel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) { closeWheel(); return; }
    closeWheel(); express(b.dataset.e);
  });
  emoBtn.addEventListener('click', () => { if (wheelOpen) closeWheel(); else openWheel(); });

  function express(emoji, who = 'scout', opts = {}) {
    showEmoji(who, emoji, opts);
    if (!opts.remote && (who === 'scout' || who === 'me')) {
      friendReact(emoji);
      const k = (WHEEL.flatMap(r => r.list).find(x => x[0] === emoji) || [])[1];
      if (k === 'gift') setTimeout(() => { if (playing()) openBag(true); }, 900);
      if (k === 'wave') triggerAnim('scout', 'wave');
      if (k === 'cheer' || k === 'party') triggerAnim('scout', 'cheer');
      if (k === 'come') { const [hx, hz] = heroXZ(); spawnBeacon(hx, hz, 0xffd23a); }
    } else if (opts.remote) {
      if (emoji === '👋') triggerAnim(who, 'wave');
      if (emoji === '🙌' || emoji === '🎉') triggerAnim(who, 'cheer');
      if (emoji === '👇') { const w = whoObj(who); if (w) { w.root.getWorldPosition(_wp); spawnBeacon(_wp.x, _wp.z, w.color || 0x4fe0d0); } }
    }
    if (!opts.remote) emit({ type: 'emoji', who, emoji });
    return true;
  }

  // ---------- finds: dig spots + pickups ----------
  const spots = [];
  // exterior pass: freshly turned peat — irregular lumpy mound with soil texture, clods, pebbles and a planted survey flag
  const moundGeo = (() => {
    const g = new THREE.SphereGeometry(.66, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = Math.sin(x * 9.1 + z * 4.3) * Math.cos(z * 7.7 - x * 3.1) * .5 + Math.sin(x * 17.3 - z * 13.9 + 1.7) * .3 + Math.cos(z * 23.1 + x * 19.7) * .2;
      const k = 1 + n * .11; p.setXYZ(i, x * k, Math.max(0, y * (.62 + n * .12)), z * k);
    }
    g.computeVertexNormals(); return g;
  })();
  const soilTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#4a3724'; x.fillRect(0, 0, 256, 256);
    let sd = 5; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < 2600; i++) { const l = 18 + r() * 34; x.fillStyle = 'hsl(' + (24 + r() * 12) + ',' + (25 + r() * 25) + '%,' + l + '%)'; x.beginPath(); x.ellipse(r() * 256, r() * 256, 1 + r() * 3.5, 1 + r() * 2.5, r() * 3, 0, 7); x.fill(); }
    for (let i = 0; i < 60; i++) { x.strokeStyle = 'rgba(120,100,60,.5)'; x.lineWidth = 1; const px = r() * 256, py = r() * 256; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - .5) * 14, py + (r() - .5) * 14); x.stroke(); } // root fibres
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5); return t;
  })();
  const moundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: soilTex, roughness: .95 });
  const clodGeo = new THREE.DodecahedronGeometry(.07, 0);
  const clodMat = new THREE.MeshStandardMaterial({ color: 0x3e2e1d, roughness: 1 });
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x8b857a, roughness: .8 });
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0xb9a27a, roughness: .85 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: .7, side: THREE.DoubleSide });
  const turfMat = new THREE.MeshStandardMaterial({ color: 0x5d6234, roughness: 1 });
  const spoilGeo = new THREE.RingGeometry(.6, .98, 26);
  const spoilMat = new THREE.MeshStandardMaterial({ color: 0x4a3a26, roughness: 1, transparent: true, opacity: .85, depthWrite: false });
  const ringGeo = new THREE.RingGeometry(.78, 1.02, 28);
  const ringMatA = new THREE.MeshBasicMaterial({ color: 0xd9b85a, transparent: true, opacity: .24, side: THREE.DoubleSide, depthWrite: false });
  const ringMatB = new THREE.MeshBasicMaterial({ color: 0x8cc8b8, transparent: true, opacity: .24, side: THREE.DoubleSide, depthWrite: false });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,240,170,.9)'); r.addColorStop(.45, 'rgba(255,220,110,.35)'); r.addColorStop(1, 'rgba(255,210,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const spriteCache = {};
  function iconSprite(id) {
    if (spriteCache[id]) return spriteCache[id];
    const tex = new THREE.TextureLoader().load(itemIcon(id)); tex.colorSpace = THREE.SRGBColorSpace;
    return (spriteCache[id] = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }
  function findSpot(x, z) {
    // nudge to walkable ground outside solids
    for (let r = 0; r < 7; r += 1.2) for (let a = 0; a < 8; a++) { const px = x + Math.cos(a * .785) * r, pz = z + Math.sin(a * .785) * r; if (walkable(px, pz) && !insideSolid(px, pz, .8) && heightAt(px, pz) > .6) return [px, pz]; }
    return [x, z];
  }
  SPOTS.forEach(([kind, item, site, dx, dz], i) => {
    const s = SITES[site]; const [x, z] = findSpot(s.x + dx, s.z + dz); const y = heightAt(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.name = 'find-' + i;
    let mound = null, prop = null;
    if (kind === 'dig') {
      mound = new THREE.Mesh(moundGeo, moundMat); mound.scale.set(1.18, 1.48, 1.18); mound.receiveShadow = true; mound.castShadow = true; g.add(mound);
      // 3D ring of scattered soil clods & coastal stones around the disturbed-earth mound (replaces flat brown disc)
      const spoil = new THREE.Group();
      for (let sk = 0; sk < 14; sk++) {
        const sa = (sk / 14) * 6.28 + i * .5;
        const sr = .58 + (sk % 3) * .14;
        const stone = new THREE.Mesh(clodGeo, sk % 2 === 0 ? pebbleMat : clodMat);
        const ss = .7 + (sk % 4) * .32;
        stone.scale.set(ss, ss * .58, ss * .9);
        stone.position.set(Math.cos(sa) * sr, .035, Math.sin(sa) * sr);
        stone.rotation.set(sk * .7, sa, sk * .4);
        stone.castShadow = true; spoil.add(stone);
      }
      g.add(spoil);
      let cs = i * 17 + 3; const cr = () => { cs = (cs * 1664525 + 1013904223) >>> 0; return cs / 4294967296; };
      for (let k = 0; k < 11; k++) {
        const a = cr() * 6.28, rr2 = .25 + cr() * .62;
        const cl = new THREE.Mesh(clodGeo, k % 4 === 3 ? pebbleMat : clodMat); const sc = .6 + cr() * .9; cl.scale.set(sc, sc * .7, sc * (.8 + cr() * .4));
        const yy = .4 * Math.max(0, 1 - rr2 / .66) * .9;
        cl.position.set(Math.cos(a) * rr2, k < 6 ? yy + .02 : .03, Math.sin(a) * rr2); cl.rotation.set(cr() * 3, cr() * 3, cr() * 3); cl.castShadow = true; mound.add(cl);
      }
      // overturned turf sods at the edge
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; const sod = new THREE.Mesh(new THREE.BoxGeometry(.26, .07, .18), turfMat); sod.position.set(Math.cos(a) * .78, .035, Math.sin(a) * .78); sod.rotation.set((cr() - .5) * .5, a, (cr() - .5) * .4); sod.castShadow = true; g.add(sod); }
      // survey flag stake planted in the heap
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .95, 6), stakeMat); stake.position.set(.12, .62, -.08); stake.rotation.z = -.08; g.add(stake);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(.26, .15), flagMat); flag.position.set(.26, 1.0, -.08); g.add(flag); stake.userData.flag = flag;
      mound.userData.extras = [spoil, stake, flag];
    } else {
      prop = new THREE.Sprite(iconSprite(item)); prop.scale.set(.95, .95, 1); prop.position.y = .75; g.add(prop);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 })); gl.scale.set(1.9, 1.9, 1); gl.position.y = .75; g.add(gl); prop.userData.glow = gl;
    }
    const ring = new THREE.Mesh(ringGeo, i % 2 ? ringMatA : ringMatB); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; g.add(ring);
    scene.add(g);
    spots.push({ id: 's' + i, kind, item, site, x, z, y, g, mound, prop, ring, taken: false, respawnAt: 0, phase: i * .7 });
  });
  const takenSaved = saved.taken || {};
  // puff particles for digging (pooled points)
  const PUFF = 26;
  const puffPos = new Float32Array(PUFF * 3), puffVel = [];
  const puffGeo = new THREE.BufferGeometry(); puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  const puff = new THREE.Points(puffGeo, new THREE.PointsMaterial({ color: 0x8a6840, size: .22, transparent: true, opacity: 0, depthWrite: false })); puff.frustumCulled = false; puff.visible = false; scene.add(puff);
  let puffT = 0;
  function burst(x, y, z) {
    for (let i = 0; i < PUFF; i++) { puffPos[i * 3] = x; puffPos[i * 3 + 1] = y + .1; puffPos[i * 3 + 2] = z; const a = Math.random() * 6.28, r = .8 + Math.random() * 1.6; puffVel[i] = [Math.cos(a) * r, 2 + Math.random() * 2, Math.sin(a) * r]; }
    puffGeo.attributes.position.needsUpdate = true; puffT = .9; puff.visible = true;
  }
  function updatePuff(dt) {
    if (puffT <= 0) return; puffT -= dt;
    for (let i = 0; i < PUFF; i++) { const v = puffVel[i]; v[1] -= 7 * dt; puffPos[i * 3] += v[0] * dt; puffPos[i * 3 + 1] += v[1] * dt; puffPos[i * 3 + 2] += v[2] * dt; }
    puffGeo.attributes.position.needsUpdate = true; puff.material.opacity = clamp(puffT / .5, 0, 1);
    if (puffT <= 0) puff.visible = false;
  }

  function setTaken(sp, taken) {
    sp.taken = taken; sp.g.visible = !taken;
  }
  const DIG_R = 2.6, PICK_R = 1.7;
  let nearDig = null, digAnim = 0, digTarget = null;
  const RESPAWN = 150; // seconds cooldown
  function heroXZ() { if (mode() === 'atv') return [v2.atv.x, v2.atv.z]; if (mode() === 'boat') return [v2.boat.x, v2.boat.z]; return [hero.pos.x, hero.pos.z]; }

  function collect(id, opts = {}) {
    const sp = typeof id === 'string' ? spots.find(s => s.id === id) : id; if (!sp || sp.taken) return false;
    setTaken(sp, true); sp.respawnAt = t + RESPAWN;
    if (opts.noReward) {
      if (sp.kind === 'dig') burst(sp.x, sp.y, sp.z);
      return true;
    }
    bag[sp.item] = (bag[sp.item] || 0) + 1;
    if (sp.kind === 'dig') { burst(sp.x, sp.y, sp.z); sndDig(); setTimeout(sndChime, 380); } else sndChime();
    addPoints(ITEMS[sp.item].pts, sp.x, sp.y + 1.2, sp.z);
    // item pops up into the air
    floatText('', sp.x, sp.y + .6, sp.z, 'itempop4'); const fl = floats[floats.length - 1]; fl.e.style.backgroundImage = 'url(' + itemIcon(sp.item) + ')';
    if (!opts.remote && !opts.silent) {
      const line = sp.item === 'spore' ? 'dig_found_spore' : sp.item === 'mask' ? 'dig_found_mask' : 'dig_found_item';
      if (LINES[line]) setTimeout(() => Voice.play(line), sp.kind === 'dig' ? 450 : 150);
    }
    persist();
    if (!opts.remote) emit({ type: 'collect', spot: sp.id, item: sp.item, kind: sp.kind, pts: ITEMS[sp.item].pts });
    return true;
  }
  function digAt(id, opts) { return collect(id, opts); }

  function respawnAll() { for (const sp of spots) if (sp.taken) setTaken(sp, false); }

  // dig animation: hero bobs, mound shrinks, then item pops
  function startDig(sp) { if (digAnim > 0 || !sp) return; digAnim = .001; digTarget = sp; sndDig(); }
  function updateDig(dt) {
    if (digAnim <= 0) return; digAnim += dt;
    const k = digAnim / .8;
    if (digTarget && digTarget.mound) digTarget.mound.scale.y = Math.max(.15, 1 - k * .8);
    if (mode() === 'foot') hero.fig.root.rotation.x = Math.sin(clamp(k, 0, 1) * Math.PI * 2) * .22;
    if (digAnim >= .8) { const sp = digTarget; digAnim = 0; digTarget = null; if (mode() === 'foot') hero.fig.root.rotation.x = 0; if (sp && !sp.taken) collect(sp); if (sp && sp.mound) sp.mound.scale.y = 1; }
  }

  // ---------- action button override (dig / pickup) ----------
  const action = $('#action');
  function onAction() {
    if (!playing() || wheelOpen || bagOpen) return false;
    if (nearDig && mode() === 'foot' && action.dataset.icon === 'dig') { startDig(nearDig); return true; }
    return false;
  }
  addEventListener('keydown', e => { if (e.code === 'KeyF') { if (wheelOpen) closeWheel(); else openWheel(); } if (e.code === 'KeyB') { if (bagOpen) closeBag(); else openBag(false); } });

  // ---------- tap yourself / tap a friend ----------
  const ray = new THREE.Raycaster(); const _ndc = new THREE.Vector2();
  function hit(root, cx, cy) { _ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(_ndc, camera); const h = ray.intersectObject(root, true); return h.length && h[0].distance < 60; }
  function screenNear(root, cx, cy, r) { root.getWorldPosition(_wp); const p = project(_wp.x, _wp.y + .9, _wp.z); return !p.behind && Math.hypot(p.x - cx, p.y - cy) < r; }
  function onTap(cx, cy) {
    if (!playing()) return false;
    if (wheelOpen || bagOpen) return false;
    if (hit(hero.fig.root, cx, cy) || screenNear(hero.fig.root, cx, cy, 34)) { openWheel(); return true; }
    return false;
  }

  // ---------- backpack & gifting ----------
  let bagOpen = false, giftMode = false;
  const grid = bagOv.querySelector('.grid'), giftTo = bagOv.querySelector('.giftto');
  function nearestFriend(maxD = 7) {
    const [hx, hz] = heroXZ(); let best = null, bd = maxD;
    for (const a of actors.values()) {
      a.root.getWorldPosition(_wp); const d = Math.hypot(_wp.x - hx, _wp.z - hz);
      if (d < bd) { bd = d; best = { info: { id: a.id, name: a.name || 'Friend' }, fig: { root: a.root }, isPlayer: true }; }
    }
    if (best) return best;
    for (const f of friends) { f.fig.root.getWorldPosition(_wp); const d = Math.hypot(_wp.x - hx, _wp.z - hz); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  function renderBag() {
    const nf = nearestFriend();
    const canGift = !!nf;
    let html = '';
    for (const [id, n] of Object.entries(bag)) if (n > 0) html += '<button class="slot' + (canGift ? ' gift' : '') + '" data-id="' + id + '" aria-label="' + ITEMS[id].name + '"><img src="' + itemIcon(id) + '" alt="">' + (n > 1 ? '<i>' + n + '</i>' : '') + (canGift ? '<em>🎁</em>' : '') + '</button>';
    if (!html) html = '<div class="emptybag">🎒<span>⛏️ ⭐</span></div>';
    grid.innerHTML = html;
    giftTo.innerHTML = canGift ? '<span>🎁 ➜</span><b>' + nf.info.name + '</b>' : '';
    giftTo.classList.toggle('on', canGift);
  }
  function openBag(gift) { if (!playing()) return; closeWheel(); bagOpen = true; giftMode = !!gift; renderBag(); bagOv.classList.add('on'); sndPop(); }
  function closeBag() { bagOpen = false; bagOv.classList.remove('on'); }
  bagBtn.addEventListener('click', () => { if (bagOpen) closeBag(); else openBag(false); });
  bagOv.addEventListener('click', e => {
    if (e.target.closest('.close') || e.target === bagOv) { closeBag(); return; }
    const s = e.target.closest('.slot'); if (!s) return;
    const nf = nearestFriend();
    if (nf) { giveGift(s.dataset.id, nf.info.id); renderBag(); }
    else { s.classList.remove('wiggle'); void s.offsetWidth; s.classList.add('wiggle'); showEmoji('scout', '🎒', { secs: 2 }); }
  });

  function giveGift(itemId, toWho, opts = {}) {
    const actor = actors.get(toWho);
    const f = actor ? { info: { id: actor.id, name: actor.name || 'Friend' }, fig: { root: actor.root }, isPlayer: true } : friends.find(f => f.info.id === toWho);
    if (!opts.remote) { if (!bag[itemId]) return false; bag[itemId]--; if (!bag[itemId]) delete bag[itemId]; persist(); refreshHUD(); }
    if (f) {
      const a = hero.fig.root.getWorldPosition(new THREE.Vector3()), b = f.fig.root.getWorldPosition(new THREE.Vector3());
      const e = document.createElement('div'); e.className = 'giftfly4'; e.style.backgroundImage = 'url(' + itemIcon(itemId) + ')'; fxLayer.appendChild(e);
      floats.push({ e, x: a.x, y: a.y + 1.4, z: a.z, t: 0, t0: performance.now(), life: 1.0, arc: { ax: a.x, ay: a.y + 1.4, az: a.z, bx: b.x, by: b.y + 1.4, bz: b.z } });
      sndGift();
      setTimeout(() => { showEmoji(f.info.id, '🎁', { silent: true, secs: 2 }); if (f.isPlayer) triggerAnim(f.info.id, 'cheer'); else hops.set(f, performance.now()); }, 950);
      setTimeout(() => showEmoji(f.info.id, '❤️', { silent: true, secs: 3 }), 1900);
      if (!opts.remote) {
        score += 10; persist(); refreshHUD(); scoreEl.classList.remove('bump'); void scoreEl.offsetWidth; scoreEl.classList.add('bump');
        setTimeout(() => floatText('+10 ⭐', b.x, b.y + 2.2, b.z), 1000);
        const thanks = ['gift_thanks_1', 'gift_thanks_2', 'gift_thanks_3', 'gift_thanks_4'].filter(k => LINES[k]);
        if (thanks.length) setTimeout(() => Voice.play(thanks[Math.floor(Math.random() * thanks.length)]), 1300);
      }
    }
    if (!opts.remote) emit({ type: 'gift', item: itemId, to: toWho, from: 'scout' });
    return true;
  }

  // ---------- per frame ----------
  let lastHour = v3 ? v3.getTime() : 12;
  const action0 = { icon: null };
  function update(dt) {
    // real seconds so pops / reactions stay snappy even when frames are slow
    const now = performance.now(); const rdt = Math.min(.25, lastNow ? (now - lastNow) / 1000 : dt); lastNow = now;
    t += rdt; dt = rdt;
    const play = playing();
    scoreEl.classList.toggle('show', play); bagBtn.classList.toggle('show', play); emoBtn.classList.toggle('show', play);
    // sunrise respawn (sleep in the tent jumps the clock forward to morning)
    if (v3) { const h = v3.getTime(); if (lastHour > 20 && h < 9) respawnAll(); lastHour = h; }
    const [hx, hz] = heroXZ();
    nearDig = null; let nd = DIG_R;
    for (const sp of spots) {
      if (sp.taken) { if (t >= sp.respawnAt) setTaken(sp, false); continue; }
      const pulse = 1 + .14 * Math.sin(t * 2.6 + sp.phase);
      sp.ring.scale.set(pulse, pulse, 1);
      if (sp.prop) { sp.prop.position.y = .78 + Math.sin(t * 2 + sp.phase) * .12; sp.prop.userData.glow.position.y = sp.prop.position.y; const gs = 1.9 + .2 * Math.sin(t * 3 + sp.phase); sp.prop.userData.glow.scale.set(gs, gs, 1); }
      const d = Math.hypot(sp.x - hx, sp.z - hz);
      if (sp.kind === 'pick') { if (play && d < PICK_R && mode() !== 'boat') collect(sp); }
      else if (mode() === 'foot' && d < nd) { nd = d; nearDig = sp; }
    }
    // shovel action button when standing on a dig spot (overrides talk/landmark icon)
    const veh = action.dataset.icon === 'atv' || action.dataset.icon === 'boat';
    const showDig = play && !!nearDig && !veh && digAnim <= 0 && !wheelOpen && !bagOpen;
    if (showDig) { if (!action.classList.contains('on')) action.classList.add('on'); if (action.dataset.icon !== 'dig') action.dataset.icon = 'dig'; }
    
    if (nearDig && showDig) { const p = project(nearDig.x, nearDig.y + .72 + Math.sin(t * 3) * .08, nearDig.z); shovelHint.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-50%)'; shovelHint.style.opacity = p.behind ? '0' : '1'; }
    else if (shovelHint.style.opacity !== '0') shovelHint.style.opacity = '0';
    updateDig(dt); updatePuff(dt);
    updateBubbles(dt); updateReacts(); updateFloats(dt);
    if (bagOpen && !play) closeBag(); if (wheelOpen && !play) closeWheel();
  }
  refreshHUD();

  function receiveGift(itemId, fromWho) {
    if (!ITEMS[itemId]) return false;
    bag[itemId] = (bag[itemId] || 0) + 1; persist(); refreshHUD();
    const from = whoObj(fromWho);
    const b = hero.fig.root.getWorldPosition(new THREE.Vector3());
    const a = from ? from.root.getWorldPosition(new THREE.Vector3()) : b.clone().add(new THREE.Vector3(0, 1.5, 0));
    const e = document.createElement('div'); e.className = 'giftfly4'; e.style.backgroundImage = 'url(' + itemIcon(itemId) + ')'; fxLayer.appendChild(e);
    floats.push({ e, x: a.x, y: a.y + 1.4, z: a.z, t: 0, t0: performance.now(), life: 1.0, arc: { ax: a.x, ay: a.y + 1.4, az: a.z, bx: b.x, by: b.y + 1.4, bz: b.z } });
    sndGift();
    setTimeout(() => {
      addPoints(10, b.x, b.y + 1.6, b.z);
      showEmoji('scout', '🎁', { silent: true, secs: 2.2 });
      triggerAnim('scout', 'cheer');
      if (LINES.mp_gift_got) Voice.play('mp_gift_got');
    }, 900);
    setTimeout(() => showEmoji('scout', '❤️', { silent: true, secs: 3 }), 1900);
    return true;
  }

  return {
    update, onAction, onTap,
    registerActor, unregisterActor, receiveGift, spawnBeacon, triggerAnim, floatText, sndGift, sndChime,
    showEmoji, express, collect, digAt, giveGift, respawnAll, openWheel, closeWheel, openBag, closeBag,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); }, off(fn) { listeners.delete(fn); },
    get score() { return score; }, get bag() { return Object.assign({}, bag); },
    spots: () => spots.map(s => ({ id: s.id, kind: s.kind, item: s.item, site: s.site, x: +s.x.toFixed(2), z: +s.z.toFixed(2), taken: s.taken })),
    addScore(p) { score += p; persist(); refreshHUD(); },
    debug: () => ({ score, bag: Object.assign({}, bag), spots: spots.length, taken: spots.filter(s => s.taken).length, nearDig: nearDig && nearDig.id, wheelOpen, bagOpen, bubbles: [...bubbles].filter(([, b]) => b.e.classList.contains('on')).map(([id, b]) => id + ':' + b.e.textContent), calls: ctx.renderer.info.render.calls }),
  };
}
