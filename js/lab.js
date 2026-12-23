// Underground Bunker Lab — open, easy-to-enter, fully stocked interior + 3 audio-first mini-games.
import * as THREE from 'three';
import { SITES, heightAt } from './island.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';

const $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;

// Dedicated interior coordinates (far from island solids; ocean heightAt < 0 so controls.js never lifts camera)
const LAB_X = 0, LAB_Y = 20, LAB_Z = -420;
const ROOM_W = 23, ROOM_H = 5.4, ROOM_D = 26; // x: [-11.5, 11.5], z: [-14.5, 11.5]
const HALL_X0 = 4.2, HALL_X1 = 10.6, HALL_Z0 = -22.2, HALL_Z1 = -14.2;

// ---------- procedural canvas textures ----------
function makeConcreteTex(base = '#6f7370', grit = 18, grid = false) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = (Math.random() - .5) * grit * 2;
    g.fillStyle = v > 0 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.055)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 5);
  }
  g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 2;
  if (grid) {
    for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  } else {
    g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
    g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function makeScreenTex(variant = 0) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 300;
  const g = c.getContext('2d');
  g.fillStyle = '#091522'; g.fillRect(0, 0, 512, 300);
  // subtle grid
  g.strokeStyle = 'rgba(70,200,235,.14)'; g.lineWidth = 1;
  for (let x = 24; x < 500; x += 28) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x, 276); g.stroke(); }
  for (let y = 24; y < 280; y += 28) { g.beginPath(); g.moveTo(22, y); g.lineTo(490, y); g.stroke(); }
  // colorful bar chart (matches concept art)
  const cols = ['#38d8ff', '#4ce898', '#ffd84a', '#b66dff', '#4fa6ff', '#58f0c8'];
  const bars = variant === 0 ? 14 : 20;
  const maxW = variant === 0 ? 250 : 440;
  for (let i = 0; i < bars; i++) {
    const h = 38 + Math.abs(Math.sin(i * 1.15 + variant * 2.1)) * 155;
    const x = 34 + i * (maxW / bars);
    g.fillStyle = cols[i % cols.length];
    g.fillRect(x, 258 - h, (maxW / bars) * .68, h);
  }
  // wavy multi-color line graphs
  const waves = [['#4ef0c8', .9, 130], ['#b66dff', 1.4, 155], ['#ffd84a', .65, 175]];
  for (const [col, freq, base] of waves) {
    g.strokeStyle = col; g.lineWidth = 3.5; g.beginPath();
    const x0 = variant === 0 ? 305 : 34, x1 = 480;
    for (let x = x0; x <= x1; x += 6) {
      const y = base + Math.sin((x - x0) * .045 * freq + variant) * 34 + Math.cos((x - x0) * .02) * 18;
      if (x === x0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // border
  g.strokeStyle = '#3ad6e8'; g.lineWidth = 4; g.strokeRect(8, 8, 496, 284);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeExitSignTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0d3b26'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#58f29e'; g.lineWidth = 8; g.strokeRect(6, 6, 244, 116);
  // sun icon
  g.fillStyle = '#ffd94a'; g.beginPath(); g.arc(72, 64, 24, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffd94a'; g.lineWidth = 5;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(72 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); g.lineTo(72 + Math.cos(a) * 40, 64 + Math.sin(a) * 40); g.stroke(); }
  // up arrow + stairs
  g.fillStyle = '#58f29e';
  g.beginPath(); g.moveTo(182, 24); g.lineTo(216, 64); g.lineTo(195, 64); g.lineTo(195, 102); g.lineTo(169, 102); g.lineTo(169, 64); g.lineTo(148, 64); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeStationBadgeTex(emoji, bg) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke();
  g.font = '62px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- simple WebAudio lab sound effects ----------
let _ac = null;
function ac() { if (!_ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) _ac = new C(); } if (_ac && _ac.state === 'suspended') _ac.resume().catch(() => {}); return _ac; }
function tone(f0, f1, dur = .18, type = 'sine', vol = .14, delay = 0) {
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  g.gain.setValueAtTime(.001, t0); g.gain.linearRampToValueAtTime(vol, t0 + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + .02);
}
function sndBubble(pitch = 1) { tone(320 * pitch, 680 * pitch, .14, 'sine', .14); tone(460 * pitch, 820 * pitch, .12, 'triangle', .1, .07); }
function sndScan() { for (let i = 0; i < 6; i++) tone(380 + i * 90, 440 + i * 110, .14, 'triangle', .1, i * .16); }
function sndWin() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.02, .22, 'triangle', .16, i * .09)); }
function sndOops() { tone(300, 190, .2, 'sine', .12); }

// ---------- CSS injection ----------
function injectStyles() {
  if ($('#lab-css')) return;
  const st = document.createElement('style'); st.id = 'lab-css';
  st.textContent = `
/* Big kid-friendly Enter / Exit Lab button */
#labbtn {
  position: fixed; left: 50%; bottom: calc(74px + var(--safe-b));
  transform: translateX(-50%) scale(0);
  width: 92px; height: 92px; border-radius: 50%; z-index: 22;
  background: linear-gradient(160deg, #42e8d8, #1a9cd6);
  border: 5px solid #ffffff;
  box-shadow: 0 8px 24px rgba(0,0,0,.45), 0 0 0 0 rgba(66,232,216,.7);
  transition: transform .24s cubic-bezier(.3,1.4,.5,1);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; touch-action: manipulation;
}
#labbtn.on { transform: translateX(-50%) scale(1); animation: labPulse 1.3s ease-in-out infinite; }
#labbtn[data-mode=exit] { background: linear-gradient(160deg, #ffd84a, #f29422); }
#labbtn svg { width: 54px; height: 54px; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
@keyframes labPulse {
  0%,100% { box-shadow: 0 8px 24px rgba(0,0,0,.45), 0 0 0 0 rgba(66,232,216,.7); }
  50% { box-shadow: 0 8px 24px rgba(0,0,0,.45), 0 0 0 14px rgba(66,232,216,0); }
}
body.in-lab #action[data-icon=lab_soil] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Cpath d='M18 8h12v4h-2v8l9 15a5 5 0 0 1-4.3 7.5H15.3A5 5 0 0 1 11 35l9-15v-8h-2V8z' fill='%23183044'/%3E%3Cpath d='M14 34h20l-4-7H18l-4 7z' fill='%234ef0b8'/%3E%3Ccircle cx='22' cy='31' r='2.5' fill='%23ffd84a'/%3E%3Ccircle cx='28' cy='32' r='2' fill='%23fff'/%3E%3C/svg%3E"); background-color: #ffd84a; }
body.in-lab #action[data-icon=lab_scope] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Ccircle cx='21' cy='19' r='10' fill='none' stroke='%23183044' stroke-width='4.5'/%3E%3Ccircle cx='21' cy='19' r='6' fill='%235ef0ff'/%3E%3Cpath d='M29 27l9 9' stroke='%23183044' stroke-width='5.5' stroke-linecap='round'/%3E%3Ccircle cx='19' cy='17' r='2' fill='%23fff'/%3E%3C/svg%3E"); background-color: #5ef0ff; }
body.in-lab #action[data-icon=lab_mix] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect x='10' y='14' width='8' height='22' rx='4' fill='%23b66dff' stroke='%23183044' stroke-width='3'/%3E%3Crect x='20' y='10' width='8' height='26' rx='4' fill='%2338d8ff' stroke='%23183044' stroke-width='3'/%3E%3Crect x='30' y='14' width='8' height='22' rx='4' fill='%23ffd84a' stroke='%23183044' stroke-width='3'/%3E%3C/svg%3E"); background-color: #e2a4ff; }
#exitbtn[data-icon=labexit] {
  background-repeat: no-repeat; background-position: center; background-size: 62%, 100%;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Cpath d='M10 38h10v-8h8v-8h10' fill='none' stroke='%231e2430' stroke-width='4.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M15 24l12-12m0 0h-9m9 0v9' fill='none' stroke='%231e2430' stroke-width='4.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"), linear-gradient(160deg, #ffd84a, #f29422);
}

/* Lab mini-game overlay */
#labov {
  position: fixed; inset: 0; z-index: 40; display: none;
  align-items: center; justify-content: center;
  background: rgba(8, 16, 26, .76); backdrop-filter: blur(5px);
  padding: 16px;
}
#labov.on { display: flex; }
#labov .card {
  position: relative; width: min(440px, 94vw); max-height: 90vh;
  background: linear-gradient(180deg, #162638, #0e1a28);
  border: 5px solid #48e5d8; border-radius: 28px;
  box-shadow: 0 18px 50px rgba(0,0,0,.6);
  padding: 20px 18px 22px; color: #fff;
  display: flex; flex-direction: column; align-items: center; gap: 14px;
}
#labov .xbtn {
  position: absolute; top: -14px; right: -14px; width: 52px; height: 52px;
  border-radius: 50%; background: #ef4b3a; border: 4px solid #fff;
  color: #fff; font-size: 26px; font-weight: 900; line-height: 1;
  box-shadow: 0 4px 12px rgba(0,0,0,.45); cursor: pointer;
}
#labov .stage { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 14px; }
#labov .bigbtn {
  min-width: 112px; height: 78px; padding: 0 24px; border-radius: 40px;
  background: linear-gradient(180deg, #5ef0b4, #22b87a);
  border: 4px solid #fff; font-size: 38px;
  box-shadow: 0 6px 18px rgba(0,0,0,.4); cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 10px;
  transition: transform .12s;
}
#labov .bigbtn:active { transform: scale(.92); }
#labov .bigbtn.alt { background: linear-gradient(180deg, #ffd84a, #f29a24); }
#labov .bigbtn.busy { opacity: .65; pointer-events: none; }

/* Soil analyzer visuals */
.soil-chamber {
  width: 220px; height: 185px; border-radius: 24px;
  background: radial-gradient(circle at 50% 45%, #1d445c, #0c1b29);
  border: 4px solid #58e6ff; position: relative; overflow: hidden;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.soil-jar { font-size: 76px; transition: transform .3s; z-index: 2; }
.soil-chamber.scanning .soil-jar { animation: labWig .35s infinite; }
.soil-beam {
  position: absolute; left: 0; right: 0; height: 10px; top: -12px;
  background: linear-gradient(90deg, #42e8d8, #ffd84a, #b66dff);
  box-shadow: 0 0 18px #42e8d8; opacity: 0;
}
.soil-chamber.scanning .soil-beam { opacity: 1; animation: scanBar .7s linear infinite alternate; }
.soil-res { display: flex; align-items: center; gap: 10px; font-size: 34px; min-height: 44px; }
@keyframes scanBar { from { top: 8px; } to { top: 164px; } }
@keyframes labWig { 0%,100% { transform: rotate(-7deg) scale(1.05); } 50% { transform: rotate(7deg) scale(1.05); } }

/* Microscope visuals */
.scope-ring {
  width: min(270px, 72vw); height: min(270px, 72vw); border-radius: 50%;
  border: 10px solid #2a3b4e; box-shadow: 0 0 0 4px #5ef0ff, inset 0 0 30px rgba(0,0,0,.7);
  overflow: hidden; background: #07131e; position: relative;
}
.scope-ring canvas { width: 100%; height: 100%; display: block; }
.scope-bar { display: flex; gap: 14px; }

/* Color mixer visuals */
.mix-recipe {
  display: flex; align-items: center; gap: 12px; padding: 10px 18px;
  border-radius: 999px; background: rgba(255,255,255,.1); border: 3px solid rgba(255,255,255,.3);
}
.mix-dot {
  width: 38px; height: 38px; border-radius: 50%; border: 3px solid #fff;
  box-shadow: 0 0 12px rgba(255,255,255,.4); transition: transform .2s, opacity .2s;
}
.mix-dot.done { transform: scale(1.18); box-shadow: 0 0 16px #fff; }
.mix-flask {
  width: 130px; height: 120px; border-radius: 18px 18px 54px 54px;
  border: 5px solid rgba(255,255,255,.85); background: rgba(255,255,255,.08);
  position: relative; overflow: hidden; display: flex; align-items: flex-end; justify-content: center;
}
.mix-fill {
  width: 100%; height: 0%; transition: height .3s, background .35s;
  border-radius: 0 0 46px 46px;
}
.mix-row { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
.mix-beaker {
  width: 74px; height: 82px; border-radius: 14px 14px 28px 28px;
  border: 4px solid #fff; cursor: pointer; position: relative; overflow: hidden;
  box-shadow: 0 6px 14px rgba(0,0,0,.45); transition: transform .12s;
  display: flex; align-items: flex-end; justify-content: center;
}
.mix-beaker:active { transform: scale(.88); }
.mix-beaker i { display: block; width: 100%; height: 68%; }

@media (max-width: 600px) {
  #labbtn { width: 82px; height: 82px; bottom: calc(70px + var(--safe-b)); }
  #labbtn svg { width: 46px; height: 46px; }
}
`;
  document.head.appendChild(st);
}

const ICON_ENTER = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path d="M9 12h10v8h8v8h10v8" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M31 12v14m0 0l-6-6m6 6l6-6" fill="none" stroke="#ffd84a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_EXIT  = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path d="M9 36h10v-8h8v-8h10" fill="none" stroke="#182230" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 24l11-11m0 0h-8m8 0v8" fill="none" stroke="#182230" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function createLab(ctx) {
  const { scene, camera, renderer, controls, hero, friends, v2, v4, started, phase } = ctx;
  injectStyles();

  let inLab = false;
  let transitioning = false;
  let activeGame = null;
  let t = 0;
  let savedBg = null, savedFog = null, hiddenExterior = [];
  let nearStation = null;
  let nearDoorway = false;
  let nearLabExit = false;
  let enteredOnce = false;
  let scopeRewardedThisVisit = false;

  const labFog = new THREE.FogExp2(0x1b232a, 0.011);
  const labBg = new THREE.Color(0x1b232a);

  // ---------- build the stocked underground lab interior ----------
  const root = new THREE.Group();
  root.name = 'underground-lab';
  root.position.set(LAB_X, LAB_Y, LAB_Z);
  root.visible = false;
  scene.add(root);

  const labSolids = []; // { x0, x1, z0, z1 } in lab-local coords
  function addSolidBox(cx, cz, w, d) {
    labSolids.push({ x0: cx - w / 2 - .45, x1: cx + w / 2 + .45, z0: cz - d / 2 - .45, z1: cz + d / 2 + .45 });
  }

  const wallTex = makeConcreteTex('#737874', 20, false); wallTex.repeat.set(6, 2);
  const floorTex = makeConcreteTex('#5d6265', 14, true); floorTex.repeat.set(7, 8);
  const ceilTex = makeConcreteTex('#4c5052', 16, false); ceilTex.repeat.set(6, 6);

  const MAT = {
    wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: .88, metalness: .05 }),
    floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: .52, metalness: .12 }),
    ceil: new THREE.MeshStandardMaterial({ map: ceilTex, roughness: .92 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: .42, metalness: .65 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: .48, metalness: .7 }),
    benchTop: new THREE.MeshStandardMaterial({ color: 0xf1f4f6, roughness: .28, metalness: .06 }),
    benchBody: new THREE.MeshStandardMaterial({ color: 0xd5dce0, roughness: .5, metalness: .1 }),
    cabFrame: new THREE.MeshStandardMaterial({ color: 0xcbd3d8, roughness: .45, metalness: .25 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9cf0ff, roughness: .12, metalness: .1, transparent: true, opacity: .32 }),
    cabGlow: new THREE.MeshStandardMaterial({ color: 0x4ae6dc, emissive: 0x2bc4c0, emissiveIntensity: 1.4 }),
    lightStrip: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f9ff, emissiveIntensity: 2.6 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: .5, metalness: .75 }),
    microBody: new THREE.MeshStandardMaterial({ color: 0xe8ebe6, roughness: .35, metalness: .2 }),
    microDark: new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: .4, metalness: .6 }),
    tray: new THREE.MeshStandardMaterial({ color: 0x8e969c, roughness: .4, metalness: .5 }),
    petri: new THREE.MeshStandardMaterial({ color: 0xd8f6ff, roughness: .15, transparent: true, opacity: .55 }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xffe8a8, emissive: 0xffd270, emissiveIntensity: 2.2 }),
  };

  const LIQ_COLORS = [0x9d4edd, 0x22d3ee, 0x38d97c, 0xffd43b, 0xff7b42, 0x4dabf7];
  const LIQ_MATS = LIQ_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .65, roughness: .2, metalness: .05 }));

  function bx(w, h, d, m, x, y, z, parent = root) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); parent.add(o); return o;
  }

  // Room shell: floor, ceiling, walls
  bx(ROOM_W, .3, ROOM_D, MAT.floor, 0, -.15, -1.5);
  bx(ROOM_W, .3, ROOM_D, MAT.ceil, 0, ROOM_H + .15, -1.5);
  // Left & right walls
  bx(.4, ROOM_H, ROOM_D, MAT.wall, -ROOM_W / 2 - .2, ROOM_H / 2, -1.5);
  bx(.4, ROOM_H, ROOM_D, MAT.wall,  ROOM_W / 2 + .2, ROOM_H / 2, -1.5);
  // Front wall (with stairwell opening x in [-2.2, 2.2])
  bx(9.3, ROOM_H, .4, MAT.wall, -6.85, ROOM_H / 2, 11.5);
  bx(9.3, ROOM_H, .4, MAT.wall,  6.85, ROOM_H / 2, 11.5);
  bx(4.8, 1.4, .4, MAT.wall, 0, ROOM_H - .7, 11.5);
  // Back wall (with open hallway on right x in [4.2, 10.6])
  bx(15.7, ROOM_H, .4, MAT.wall, -3.65, ROOM_H / 2, -14.5);
  bx(1.1, ROOM_H, .4, MAT.wall, 11.05, ROOM_H / 2, -14.5);
  bx(6.6, 1.0, .4, MAT.wall, 7.4, ROOM_H - .5, -14.5);

  // Open side corridor / sample vault on back-right (like concept art!)
  const hallW = HALL_X1 - HALL_X0, hallD = HALL_Z1 - HALL_Z0;
  const hallCX = (HALL_X0 + HALL_X1) / 2, hallCZ = (HALL_Z0 + HALL_Z1) / 2;
  bx(hallW + .8, .3, hallD + .8, MAT.floor, hallCX, -.15, hallCZ);
  bx(hallW + .8, .3, hallD + .8, MAT.ceil, hallCX, ROOM_H + .15, hallCZ);
  bx(.4, ROOM_H, hallD + .4, MAT.wall, HALL_X0 - .2, ROOM_H / 2, hallCZ);
  bx(.4, ROOM_H, hallD + .4, MAT.wall, HALL_X1 + .2, ROOM_H / 2, hallCZ);
  bx(hallW + .8, ROOM_H, .4, MAT.wall, hallCX, ROOM_H / 2, HALL_Z0 - .2);
  // Vault metal door at end of corridor
  bx(3.2, 3.6, .25, MAT.steelDark, hallCX, 1.8, HALL_Z0 + .08);
  bx(2.6, 3.1, .3, MAT.steel, hallCX, 1.8, HALL_Z0 + .12);
  bx(.22, .22, .32, new THREE.MeshStandardMaterial({ color: 0x4ef0a8, emissive: 0x4ef0a8, emissiveIntensity: 2 }), hallCX + 1.85, 1.8, HALL_Z0 + .12);

  // Concrete wall pilasters/columns + ceiling pipes
  for (const z of [-10, -4, 2, 8]) {
    bx(.55, ROOM_H, .6, MAT.wall, -ROOM_W / 2 + .2, ROOM_H / 2, z);
    bx(.55, ROOM_H, .6, MAT.wall,  ROOM_W / 2 - .2, ROOM_H / 2, z);
  }
  for (const x of [-7.5, -2.5, 2.5, 7.5]) {
    bx(.14, .14, ROOM_D - 1, MAT.pipe, x, ROOM_H - .25, -1.5);
  }
  for (const z of [-11, -5, 1, 7]) {
    bx(ROOM_W - 1, .16, .16, MAT.pipe, 0, ROOM_H - .18, z);
  }

  // Fluorescent ceiling lights (bright, clean lab lighting)
  const lightCoords = [[-5.5, -9], [0, -9], [5.5, -9], [-5.5, -2], [0, -2], [5.5, -2], [-5.5, 5], [5.5, 5], [hallCX, -18.5]];
  for (const [lx, lz] of lightCoords) {
    bx(2.2, .1, .36, MAT.steel, lx, ROOM_H - .08, lz);
    bx(2.0, .06, .26, MAT.lightStrip, lx, ROOM_H - .14, lz);
  }
  // Indoor lights (only active when lab root is visible)
  const labHemi = new THREE.HemisphereLight(0xdff5ff, 0x4a5560, 1.55);
  root.add(labHemi);
  const labDir = new THREE.DirectionalLight(0xf2fbff, 1.0);
  labDir.position.set(4, 10, 6);
  root.add(labDir);
  for (const [lx, lz, col, i] of [[-5.2, 2.8, 0xd8f8ff, 16], [-5.2, -4.5, 0xfff0cc, 16], [5.2, -0.5, 0xe4e8ff, 16], [hallCX, -18.5, 0x9ef5ea, 12]]) {
    const pl = new THREE.PointLight(col, i, 16, 1.4);
    pl.position.set(lx, ROOM_H - .6, lz);
    root.add(pl);
  }

  // Big armored metal blast door on back wall (concept art centerpiece!)
  const doorG = new THREE.Group(); doorG.position.set(-1.6, 0, -14.22); root.add(doorG);
  bx(4.4, 4.1, .35, MAT.steelDark, 0, 2.05, 0, doorG);
  bx(3.6, 3.55, .42, MAT.steel, 0, 1.9, .05, doorG);
  // chamfered corner accents + recessed panels
  bx(1.3, 2.8, .48, MAT.steelDark, -.82, 1.9, .08, doorG);
  bx(1.3, 2.8, .48, MAT.steelDark,  .82, 1.9, .08, doorG);
  bx(.16, 3.5, .52, MAT.steelDark, 0, 1.9, .1, doorG);
  // heavy door handle + glowing status panel
  bx(.55, .14, .22, MAT.benchTop, .35, 1.7, .34, doorG);
  bx(.5, .75, .14, MAT.steelDark, 2.65, 1.85, .06, doorG);
  bx(.26, .26, .16, new THREE.MeshStandardMaterial({ color: 0x4ef0a8, emissive: 0x4ef0a8, emissiveIntensity: 2.2 }), 2.65, 2.02, .08, doorG);

  // Entry / Exit Stairwell at front wall (z = +11.5 going up to sunlight)
  const stairG = new THREE.Group(); stairG.position.set(0, 0, 11.5); root.add(stairG);
  bx(4.6, 4.2, 5.2, MAT.wall, 0, 2.1, 2.6, stairG); // outer housing
  // hollow look: steps climbing up + warm sunlight wall at top
  for (let i = 0; i < 10; i++) {
    bx(3.8, .26, .48, MAT.benchBody, 0, .13 + i * .26, .35 + i * .44, stairG);
  }
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 5.2, 8), MAT.steel);
    rail.rotation.x = Math.PI / 2 - .52; rail.position.set(sx * 1.85, 2.0, 2.2); stairG.add(rail);
  }
  bx(3.8, 3.2, .12, MAT.warmGlow, 0, 3.1, 4.8, stairG);
  const exitLight = new THREE.PointLight(0xffdf8e, 14, 12, 1.5);
  exitLight.position.set(0, 3.1, 1.2); stairG.add(exitLight);
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .95), new THREE.MeshBasicMaterial({ map: makeExitSignTex() }));
  exitSign.position.set(0, 4.35, -.25); exitSign.rotation.y = Math.PI; stairG.add(exitSign);

  // Giant wall monitor screens (left & right walls, matching concept art)
  const scrL = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.5), new THREE.MeshBasicMaterial({ map: makeScreenTex(0) }));
  scrL.position.set(-ROOM_W / 2 + .24, 2.95, 1.5); scrL.rotation.y = Math.PI / 2; root.add(scrL);
  bx(.16, 2.7, 4.6, MAT.steelDark, -ROOM_W / 2 + .14, 2.95, 1.5);

  const scrR = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.5), new THREE.MeshBasicMaterial({ map: makeScreenTex(1) }));
  scrR.position.set(ROOM_W / 2 - .24, 2.95, -1.5); scrR.rotation.y = -Math.PI / 2; root.add(scrR);
  bx(.16, 2.7, 4.6, MAT.steelDark, ROOM_W / 2 - .14, 2.95, -1.5);

  // Glass-front storage cabinets along left and right walls
  function buildCabinet(x, z, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    bx(2.8, 2.6, .1, MAT.cabFrame, 0, 1.3, -.32, g);
    bx(2.8, .12, .75, MAT.cabFrame, 0, 2.55, 0, g);
    bx(2.8, .16, .75, MAT.cabFrame, 0, .08, 0, g);
    bx(.12, 2.6, .75, MAT.cabFrame, -1.34, 1.3, 0, g);
    bx(.12, 2.6, .75, MAT.cabFrame,  1.34, 1.3, 0, g);
    bx(2.52, 2.32, .06, MAT.cabGlow, 0, 1.32, -.24, g); // glowing cyan back
    for (let s = 0; s < 3; s++) {
      const sy = .55 + s * .72;
      bx(2.55, .06, .62, MAT.benchTop, 0, sy, .04, g);
      for (let b = 0; b < 6; b++) {
        const m = LIQ_MATS[(b + s * 2) % LIQ_MATS.length];
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .28, 8), m);
        jar.position.set(-1.0 + b * .4, sy + .17, .1); g.add(jar);
      }
    }
    bx(2.6, 2.3, .05, MAT.glass, 0, 1.35, .36, g);
    addSolidBox(x, z, rotY ? .85 : 2.8, rotY ? 2.8 : .85);
  }
  buildCabinet(-ROOM_W / 2 + .55, -6.5, Math.PI / 2);
  buildCabinet(-ROOM_W / 2 + .55, -10.5, Math.PI / 2);
  buildCabinet( ROOM_W / 2 - .55,  4.8, -Math.PI / 2);
  buildCabinet( ROOM_W / 2 - .55, -8.5, -Math.PI / 2);
  buildCabinet(HALL_X1 - .55, -18.5, -Math.PI / 2);

  // ---------- reusable lab glassware & prop builders ----------
  const flaskConeGeo = new THREE.ConeGeometry(.14, .28, 12);
  const flaskNeckGeo = new THREE.CylinderGeometry(.04, .045, .14, 10);
  const beakerGeo = new THREE.CylinderGeometry(.1, .1, .24, 12);
  const tubeGeo = new THREE.CylinderGeometry(.026, .026, .24, 8);
  const petriGeo = new THREE.CylinderGeometry(.11, .11, .035, 12);

  function addFlask(parent, x, y, z, colorIdx, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale);
    const liq = new THREE.Mesh(flaskConeGeo, LIQ_MATS[colorIdx % LIQ_MATS.length]);
    liq.position.y = .14; g.add(liq);
    const neck = new THREE.Mesh(flaskNeckGeo, MAT.glass);
    neck.position.y = .31; g.add(neck);
    parent.add(g); return g;
  }
  function addBeaker(parent, x, y, z, colorIdx, scale = 1) {
    const m = new THREE.Mesh(beakerGeo, LIQ_MATS[colorIdx % LIQ_MATS.length]);
    m.position.set(x, y + .12 * scale, z); m.scale.setScalar(scale); parent.add(m); return m;
  }
  function addTestTubeRack(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
    bx(.66, .04, .18, MAT.benchTop, 0, .02, 0, g);
    bx(.66, .03, .16, MAT.benchTop, 0, .18, 0, g);
    bx(.04, .2, .16, MAT.steel, -.31, .1, 0, g);
    bx(.04, .2, .16, MAT.steel,  .31, .1, 0, g);
    for (let i = 0; i < 6; i++) {
      const tb = new THREE.Mesh(tubeGeo, LIQ_MATS[i % LIQ_MATS.length]);
      tb.position.set(-.22 + i * .088, .15, 0); g.add(tb);
    }
    parent.add(g);
  }
  function addPetriTray(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
    bx(.96, .04, .72, MAT.tray, 0, .02, 0, g);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const p = new THREE.Mesh(petriGeo, MAT.petri);
      p.position.set(-.34 + c * .225, .055, -.22 + r * .22); g.add(p);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .02, 10), LIQ_MATS[(r * 4 + c) % LIQ_MATS.length]);
      sp.position.set(-.34 + c * .225, .055, -.22 + r * .22); g.add(sp);
    }
    parent.add(g);
  }
  function addMicroscope(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
    bx(.36, .08, .44, MAT.microBody, 0, .04, 0, g);
    bx(.12, .52, .14, MAT.microBody, 0, .32, -.14, g);
    bx(.32, .05, .32, MAT.microDark, 0, .26, .04, g); // stage
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .02, 10), MAT.cabGlow);
    glow.position.set(0, .29, .04); g.add(glow);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.055, .065, .38, 10), MAT.microBody);
    tube.position.set(0, .54, .03); tube.rotation.x = .32; g.add(tube);
    for (const sx of [-.055, .055]) {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(.028, .032, .16, 8), MAT.microDark);
      eye.position.set(sx, .74, .12); eye.rotation.x = .65; g.add(eye);
    }
    parent.add(g);
  }

  function makeBench(cx, cz, w, d) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); root.add(g);
    bx(w - .14, .88, d - .14, MAT.benchBody, 0, .44, 0, g);
    bx(w, .1, d, MAT.benchTop, 0, .93, 0, g);
    // drawer lines
    const drawers = Math.max(2, Math.floor(w / 1.1));
    for (let i = 0; i < drawers; i++) {
      const dx = -w / 2 + .55 + i * ((w - 1.1) / Math.max(1, drawers - 1));
      bx(.44, .05, .05, MAT.steel, dx, .66, d / 2 - .05, g);
      bx(.44, .05, .05, MAT.steel, dx, .36, d / 2 - .05, g);
    }
    addSolidBox(cx, cz, w, d);
    return g;
  }

  // ---------- 5 stocked lab benches ----------
  // 1. Front-Left Bench: MICROSCOPE STATION
  const bScope = makeBench(-4.8, 3.2, 4.4, 1.8);
  addMicroscope(bScope, -1.0, .98, .1, .35);
  addPetriTray(bScope, .2, .98, .2, .05);
  addPetriTray(bScope, 1.3, .98, -.15, -.1);
  addFlask(bScope, -1.75, .98, -.25, 0, 1.3);
  addFlask(bScope, -1.45, .98, .45, 1, 1.15);
  addTestTubeRack(bScope, .65, .98, -.5, .1);
  addBeaker(bScope, 1.75, .98, .4, 3, 1.1);

  // 2. Center-Left Bench: SOIL / SPORE ANALYZER STATION
  const bSoil = makeBench(-4.8, -4.4, 4.4, 1.8);
  // Analyzer machine
  const mach = new THREE.Group(); mach.position.set(0, .98, -.05); bSoil.add(mach);
  bx(1.35, .95, .95, MAT.benchTop, 0, .475, 0, mach);
  bx(1.15, .62, .12, MAT.steelDark, 0, .52, .45, mach);
  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(.24, .04, 10, 24), MAT.cabGlow);
  scanRing.position.set(0, .52, .52); mach.add(scanRing);
  addFlask(mach, 0, .28, .48, 2, .85);
  addFlask(bSoil, -1.5, .98, .2, 2, 1.35);
  addFlask(bSoil, -1.1, .98, -.3, 3, 1.1);
  addPetriTray(bSoil, 1.35, .98, .15, 0);
  addTestTubeRack(bSoil, -1.5, .98, -.45, -.2);
  addBeaker(bSoil, 1.8, .98, -.35, 1, 1.0);

  // 3. Right Bench: COLOR BEAKER MIXER STATION
  const bMix = makeBench(4.8, -.5, 4.4, 1.8);
  addBeaker(bMix, -1.5, .98, .2, 0, 1.45);
  addBeaker(bMix, -.85, .98, .25, 1, 1.45);
  addBeaker(bMix,  .85, .98, .25, 3, 1.45);
  addBeaker(bMix,  1.5, .98, .2, 2, 1.45);
  const centerFlask = addFlask(bMix, 0, .98, .15, 1, 1.85);
  addTestTubeRack(bMix, -1.2, .98, -.45, .15);
  addTestTubeRack(bMix,  1.2, .98, -.45, -.15);
  addMicroscope(bMix, 1.75, .98, -.3, -.5);

  // 4. Back-Left Supply Bench (extra stocked flasks & Petri dishes)
  const bBack = makeBench(-6.4, -10.5, 4.2, 1.6);
  addMicroscope(bBack, -1.3, .98, 0, .2);
  addPetriTray(bBack, -.1, .98, .1, 0);
  addTestTubeRack(bBack, 1.1, .98, -.2, 0);
  addFlask(bBack, 1.65, .98, .2, 4, 1.25);
  addFlask(bBack, 1.3, .98, .35, 0, 1.05);
  addBeaker(bBack, -1.7, .98, .35, 5, 1.1);

  // 5. Front-Right Sample Bench
  const bFrontR = makeBench(5.2, 6.2, 3.6, 1.6);
  addPetriTray(bFrontR, -.9, .98, 0, .08);
  addTestTubeRack(bFrontR, .3, .98, .1, -.1);
  addFlask(bFrontR, 1.1, .98, -.2, 1, 1.3);
  addFlask(bFrontR, 1.4, .98, .25, 3, 1.1);

  // ---------- interactive station beacons & markers ----------
  const STATIONS = [
    { id: 'soil',  icon: 'lab_soil',  emoji: '🧪', col: 0xffd84a, x: -4.8, z: -2.4, benchX: -4.8, benchZ: -4.4 },
    { id: 'scope', icon: 'lab_scope', emoji: '🔬', col: 0x5ef0ff, x: -4.8, z:  5.2, benchX: -4.8, benchZ:  3.2 },
    { id: 'mix',   icon: 'lab_mix',   emoji: '⚗️', col: 0xd68cff, x:  4.8, z:  1.5, benchX:  4.8, benchZ: -.5  },
  ];
  const stationRings = [];
  for (const st of STATIONS) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(.85, 1.12, 28),
      new THREE.MeshBasicMaterial({ color: st.col, transparent: true, opacity: .82, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.x, .04, st.z);
    root.add(ring);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStationBadgeTex(st.emoji, '#' + st.col.toString(16).padStart(6, '0')), transparent: true, depthWrite: false }));
    badge.scale.set(1.05, 1.05, 1);
    badge.position.set(st.benchX, 2.55, st.benchZ);
    root.add(badge);
    stationRings.push({ st, ring, badge });
  }

  // ---------- UI elements ----------
  const labBtn = document.createElement('button');
  labBtn.id = 'labbtn';
  labBtn.setAttribute('aria-label', 'Enter Underground Lab');
  labBtn.innerHTML = ICON_ENTER;
  document.body.appendChild(labBtn);

  const labOv = document.createElement('div');
  labOv.id = 'labov';
  labOv.innerHTML = '<div class="card"><button class="xbtn" aria-label="Close">×</button><div class="stage"></div></div>';
  document.body.appendChild(labOv);
  const stageEl = labOv.querySelector('.stage');

  labOv.querySelector('.xbtn').addEventListener('click', closeGame);
  labOv.addEventListener('click', e => { if (e.target === labOv) closeGame(); });

  labBtn.addEventListener('click', () => {
    if (!started() || phase() !== 'play' || transitioning) return;
    if (!inLab && nearDoorway) enter();
    else if (inLab && nearLabExit) exit();
  });

  // Also wire #exitbtn when inside the lab (capture phase so it runs before v2's handler)
  const exitB = $('#exitbtn');
  exitB.addEventListener('click', e => {
    if (inLab && !transitioning) {
      e.stopImmediatePropagation();
      exit();
    }
  }, true);

  // ---------- enter / exit with smooth fade ----------
  const B = SITES.bunker;
  const DOOR_X = B.x, DOOR_Z = B.z + 3.2;

  function setExteriorVisible(vis) {
    if (!vis) {
      hiddenExterior = [];
      for (const ch of scene.children) {
        if (ch === root || ch === hero.fig.root || friends.some(f => f.fig.root === ch)) continue;
        if (ch.visible) { ch.visible = false; hiddenExterior.push(ch); }
      }
    } else {
      for (const ch of hiddenExterior) ch.visible = true;
      hiddenExterior = [];
    }
  }

  function placeCrewInLab() {
    const spots = [
      { x: LAB_X - 2.6, z: LAB_Z - 2.2, h: -1.2 }, // James near soil analyzer
      { x: LAB_X + 2.4, z: LAB_Z + 1.2, h:  1.2 }, // Michael near color mixer
      { x: LAB_X + 2.4, z: LAB_Z - 4.6, h:  1.5 }, // Nathan near workbench
      { x: LAB_X - 2.6, z: LAB_Z + 4.8, h: -1.1 }, // Pip near microscope
    ];
    friends.forEach((f, i) => {
      const sp = spots[i % spots.length];
      f.pos.set(sp.x, LAB_Y, sp.z);
      f.heading = sp.h;
      f.vel.set(0, 0);
      f.sync();
    });
  }

  function enter() {
    if (inLab || transitioning) return;
    transitioning = true;
    const fade = $('#fade');
    fade.classList.add('on');
    if (v2 && v2.closeTalkBack) v2.closeTalkBack(false);
    Voice.stop();
    setTimeout(() => {
      savedBg = scene.background;
      savedFog = scene.fog;
      setExteriorVisible(false);
      root.visible = true;
      scene.background = labBg;
      scene.fog = labFog;
      inLab = true;
      scopeRewardedThisVisit = false;
      document.body.classList.add('in-lab');
      // Place hero at bottom of lab stairs facing into the stocked lab!
      hero.pos.set(LAB_X, LAB_Y, LAB_Z + 7.2);
      hero.heading = Math.PI; // facing -Z (into the lab)
      hero.vel.set(0, 0);
      hero.sync();
      controls.snapBehind(hero.heading);
      controls.tPitch = controls.pitch = .24;
      placeCrewInLab();
      const pl = $('#place');
      if (pl) { pl.textContent = 'Underground Lab'; pl.classList.add('on'); }
      setTimeout(() => {
        fade.classList.remove('on');
        transitioning = false;
        if (!enteredOnce || LINES.lab_enter) {
          enteredOnce = true;
          Voice.play('lab_enter');
        }
      }, 150);
    }, 420);
  }

  function exit(instant = false) {
    if (!inLab) return;
    closeGame();
    if (instant) {
      root.visible = false;
      setExteriorVisible(true);
      scene.background = savedBg;
      scene.fog = savedFog;
      inLab = false;
      transitioning = false;
      document.body.classList.remove('in-lab');
      return;
    }
    if (transitioning) return;
    transitioning = true;
    const fade = $('#fade');
    fade.classList.add('on');
    Voice.stop();
    setTimeout(() => {
      root.visible = false;
      setExteriorVisible(true);
      scene.background = savedBg;
      scene.fog = savedFog;
      inLab = false;
      document.body.classList.remove('in-lab');
      // Place hero safely outside bunker doorway facing outward into sunshine
      hero.place(B.x, B.z + 5.6, 0);
      controls.snapBehind(hero.heading);
      friends.forEach((f, i) => {
        const a = (i - 1.5) * .65;
        f.place(B.x + Math.sin(a) * 3.1, B.z + 7.4 + Math.cos(a) * 1.1, Math.PI);
      });
      setTimeout(() => {
        fade.classList.remove('on');
        transitioning = false;
        if (LINES.lab_exit) Voice.play('lab_exit');
      }, 150);
    }, 420);
  }

  // ---------- walkable & stair groundY ----------
  function labWalkable(wx, wz) {
    const x = wx - LAB_X, z = wz - LAB_Z;
    const inMain = x > -ROOM_W / 2 + .7 && x < ROOM_W / 2 - .7 && z > -13.9 && z < 11.2;
    const inHall = x > HALL_X0 + .55 && x < HALL_X1 - .55 && z > HALL_Z0 + .8 && z <= -13.5;
    if (!inMain && !inHall) return false;
    for (const s of labSolids) {
      if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return false;
    }
    return true;
  }

  // Outside bunker stairwell slope so walking down the stairs looks smooth
  function stairGroundY(wx, wz) {
    const dx = Math.abs(wx - B.x), dz = wz - B.z;
    if (dx < 1.9 && dz < 1.8 && dz > -4.5) {
      const gy = heightAt(B.x, B.z + 8);
      const frac = clamp((1.6 - dz) / 5.2, 0, 1);
      return gy - frac * 2.4;
    }
    return null;
  }

  // ---------- mini-games (audio-first, picture-only) ----------
  let scopeRAF = 0;
  function closeGame() {
    activeGame = null;
    labOv.classList.remove('on');
    stageEl.innerHTML = '';
    if (scopeRAF) { cancelAnimationFrame(scopeRAF); scopeRAF = 0; }
    if (inLab) { exitB.classList.add('on'); exitB.dataset.icon = 'labexit'; }
  }

  function award(pts, voiceId) {
    if (v4) {
      v4.addScore(pts);
      v4.floatText('+' + pts + ' ⭐', hero.pos.x, hero.pos.y + 1.9, hero.pos.z);
      v4.showEmoji('scout', '⭐', { silent: true, secs: 2.5 });
      v4.triggerAnim('scout', 'cheer');
    }
    sndWin();
    if (voiceId && LINES[voiceId]) setTimeout(() => Voice.play(voiceId), 260);
  }

  // 1. Soil / Spore Jar Analyzer
  function openSoilGame() {
    activeGame = 'soil';
    const RESULTS = [
      { icons: '🌈✨🧪', bg: '#22d3ee' },
      { icons: '⭐🌿🔬', bg: '#38d97c' },
      { icons: '💎✨🌟', bg: '#ffd43b' },
      { icons: '🔮🌈⭐', bg: '#b66dff' },
    ];
    let scanning = false, count = 0;
    const render = () => {
      const hasBagSpore = v4 && v4.bag && v4.bag.spore > 0;
      stageEl.innerHTML = `
        <div class="soil-chamber" id="soil-ch">
          <div class="soil-beam"></div>
          <div class="soil-jar">${hasBagSpore ? '🎒🧪' : '🧪'}</div>
        </div>
        <div class="soil-res" id="soil-res">✨</div>
        <button class="bigbtn" id="soil-go" aria-label="Scan Sample">🔬 ▶</button>
      `;
      $('#soil-go').addEventListener('click', () => {
        if (scanning) return;
        scanning = true;
        const ch = $('#soil-ch'), btn = $('#soil-go'), res = $('#soil-res');
        ch.classList.add('scanning'); btn.classList.add('busy'); res.textContent = '🔎 ...';
        sndScan();
        setTimeout(() => {
          scanning = false;
          if (activeGame !== 'soil') return;
          ch.classList.remove('scanning'); btn.classList.remove('busy');
          const r = RESULTS[count++ % RESULTS.length];
          res.textContent = r.icons + ' +25⭐';
          ch.style.borderColor = r.bg;
          award(25, 'lab_soil');
        }, 1250);
      });
    };
    render();
    labOv.classList.add('on');
  }

  // 2. Microscope Peek
  function openScopeGame() {
    activeGame = 'scope';
    let slide = 0, zoom = 1;
    const SLIDES = [
      { bg: '#071b26', cols: ['#4ef0c8', '#ffd84a', '#5ef0ff'], kind: 'stars' },
      { bg: '#102415', cols: ['#6ef07a', '#c4ff58', '#42e8d8'], kind: 'rings' },
      { bg: '#1e122b', cols: ['#d68cff', '#ff7bc4', '#5ef0ff'], kind: 'bubbles' },
      { bg: '#241b0c', cols: ['#ffd84a', '#ff9e4a', '#ffffff'], kind: 'crystals' },
    ];
    stageEl.innerHTML = `
      <div class="scope-ring"><canvas id="scope-cv" width="280" height="280"></canvas></div>
      <div class="scope-bar">
        <button class="bigbtn alt" id="scope-next" aria-label="Next Slide">🧫 ➜</button>
        <button class="bigbtn" id="scope-zoom" aria-label="Zoom">🔍</button>
      </div>
    `;
    const cv = $('#scope-cv'), g = cv.getContext('2d');
    const items = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random() * 280, y: Math.random() * 280,
      r: 8 + Math.random() * 18, sp: .3 + Math.random() * .8,
      ang: Math.random() * 6.28, ci: i % 3
    }));
    $('#scope-next').addEventListener('click', () => { slide = (slide + 1) % SLIDES.length; sndBubble(1.1 + slide * .15); });
    $('#scope-zoom').addEventListener('click', () => { zoom = zoom === 1 ? 1.55 : 1; sndBubble(zoom > 1 ? 1.4 : .9); });
    if (!scopeRewardedThisVisit) {
      scopeRewardedThisVisit = true;
      award(15, 'lab_scope');
    } else {
      sndBubble(1.2);
      if (LINES.lab_scope) Voice.play('lab_scope');
    }
    const draw = () => {
      if (activeGame !== 'scope') return;
      const sl = SLIDES[slide], now = performance.now() * .001;
      g.fillStyle = sl.bg; g.fillRect(0, 0, 280, 280);
      g.save(); g.translate(140, 140); g.scale(zoom, zoom); g.translate(-140, -140);
      for (const it of items) {
        const x = (it.x + Math.sin(now * it.sp + it.ang) * 18 + 280) % 280;
        const y = (it.y + Math.cos(now * it.sp * .9 + it.ang) * 18 + 280) % 280;
        const col = sl.cols[it.ci];
        g.fillStyle = col; g.strokeStyle = col;
        if (sl.kind === 'stars') {
          g.globalAlpha = .85; g.beginPath();
          for (let k = 0; k < 10; k++) { const rad = k % 2 ? it.r * .45 : it.r; const a = k * Math.PI / 5 + now * .7; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
          g.closePath(); g.fill();
        } else if (sl.kind === 'rings') {
          g.globalAlpha = .8; g.lineWidth = 4; g.beginPath(); g.arc(x, y, it.r * .85, 0, 6.28); g.stroke();
          g.beginPath(); g.arc(x, y, it.r * .3, 0, 6.28); g.fill();
        } else if (sl.kind === 'bubbles') {
          g.globalAlpha = .55; g.beginPath(); g.arc(x, y, it.r, 0, 6.28); g.fill();
          g.globalAlpha = .95; g.fillStyle = '#fff'; g.beginPath(); g.arc(x - it.r * .3, y - it.r * .3, it.r * .22, 0, 6.28); g.fill();
        } else {
          g.globalAlpha = .85; g.save(); g.translate(x, y); g.rotate(now * .5 + it.ang);
          g.fillRect(-it.r * .55, -it.r * .55, it.r * 1.1, it.r * 1.1); g.restore();
        }
      }
      g.restore();
      // subtle microscope crosshairs
      g.globalAlpha = .25; g.strokeStyle = '#9ef5ff'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(140, 12); g.lineTo(140, 268); g.moveTo(12, 140); g.lineTo(268, 140); g.stroke();
      g.globalAlpha = 1;
      scopeRAF = requestAnimationFrame(draw);
    };
    draw();
    labOv.classList.add('on');
  }

  // 3. Color Beaker Mixer
  function openMixGame() {
    activeGame = 'mix';
    const PAL = [
      { id: 0, hex: '#b66dff', pitch: 1.0 },
      { id: 1, hex: '#22d3ee', pitch: 1.2 },
      { id: 2, hex: '#ffd43b', pitch: 1.4 },
      { id: 3, hex: '#38d97c', pitch: 1.6 },
    ];
    let recipe = [], step = 0, round = 0;
    function newRecipe() {
      const len = round < 2 ? 2 : 3;
      recipe = [];
      for (let i = 0; i < len; i++) recipe.push(Math.floor(Math.random() * 4));
      step = 0;
    }
    function render() {
      const dots = recipe.map((c, i) => `<div class="mix-dot${i < step ? ' done' : ''}" style="background:${PAL[c].hex};opacity:${i < step ? 1 : .75}"></div>`).join('');
      const pct = recipe.length ? Math.round((step / recipe.length) * 85) : 0;
      const fillHex = step > 0 ? PAL[recipe[step - 1]].hex : '#22d3ee';
      stageEl.innerHTML = `
        <div class="mix-recipe">${dots}</div>
        <div class="mix-flask"><div class="mix-fill" style="height:${pct}%;background:${fillHex}"></div></div>
        <div class="mix-row">
          ${PAL.map(p => `<button class="mix-beaker" data-c="${p.id}" aria-label="Color ${p.id}"><i style="background:${p.hex}"></i></button>`).join('')}
        </div>
      `;
      stageEl.querySelectorAll('.mix-beaker').forEach(b => b.addEventListener('click', () => {
        const c = Number(b.dataset.c);
        if (c === recipe[step]) {
          sndBubble(PAL[c].pitch);
          step++;
          render();
          if (step >= recipe.length) {
            round++;
            award(30, 'lab_mix');
            setTimeout(() => { if (activeGame === 'mix') { newRecipe(); render(); } }, 900);
          }
        } else {
          sndOops();
          step = 0;
          render();
        }
      }));
    }
    newRecipe();
    render();
    labOv.classList.add('on');
  }

  function openStation(id) {
    if (id === 'soil') openSoilGame();
    else if (id === 'scope') openScopeGame();
    else if (id === 'mix') openMixGame();
  }

  // ---------- action & tap hooks ----------
  function onAction() {
    if (!started() || phase() !== 'play' || transitioning || activeGame) return false;
    if (!inLab && nearDoorway && (!v2 || v2.mode() === 'foot')) { enter(); return true; }
    if (inLab && nearStation) { openStation(nearStation.id); return true; }
    if (inLab && nearLabExit) { exit(); return true; }
    return false;
  }

  const ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
  function onTap(cx, cy) {
    if (!inLab || activeGame || transitioning) return false;
    _ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(_ndc, camera);
    for (const sr of stationRings) {
      if (ray.intersectObject(sr.badge).length) { openStation(sr.st.id); return true; }
    }
    return false;
  }

  // ---------- per-frame update ----------
  const actionEl = $('#action');
  function update(dt) {
    t += dt;
    const playing = started() && phase() === 'play';

    if (!inLab) {
      const onFoot = !v2 || v2.mode() === 'foot';
      const distDoor = Math.hypot(hero.pos.x - DOOR_X, hero.pos.z - DOOR_Z);
      nearDoorway = playing && onFoot && distDoor < 9.5;
      labBtn.classList.toggle('on', nearDoorway && !transitioning);
      if (nearDoorway) {
        labBtn.dataset.mode = 'enter';
        if (labBtn.innerHTML !== ICON_ENTER) labBtn.innerHTML = ICON_ENTER;
        labBtn.setAttribute('aria-label', 'Enter Underground Lab');
      }
      // Walk right down the open stairs into the lab!
      if (playing && onFoot && !transitioning && Math.abs(hero.pos.x - B.x) < 2.0 && hero.pos.z < B.z + .35 && hero.pos.z > B.z - 5.0) {
        enter();
      }
      return;
    }

    // --- Inside the lab ---
    // Keep bright indoor fog/exposure even if v03 day/night updated
    scene.background = labBg;
    scene.fog = labFog;
    renderer.toneMappingExposure = 1.08;

    // Animate station rings, badges & analyzer scan ring
    scanRing.rotation.z = t * 1.8;
    centerFlask.position.y = .98 + Math.sin(t * 2.5) * .02;
    for (const sr of stationRings) {
      sr.ring.scale.setScalar(1 + .1 * Math.sin(t * 2.8));
      sr.badge.position.y = 2.52 + Math.sin(t * 2.2 + sr.st.x) * .12;
    }

    // Keep camera smoothly inside the lab walls & ceiling
    camera.position.x = clamp(camera.position.x, LAB_X - ROOM_W / 2 + .65, LAB_X + ROOM_W / 2 - .65);
    camera.position.y = clamp(camera.position.y, LAB_Y + .7, LAB_Y + ROOM_H - .55);
    camera.position.z = clamp(camera.position.z, LAB_Z + HALL_Z0 + .8, LAB_Z + 10.8);

    // Keep crew nicely positioned inside the lab looking toward hero
    for (const f of friends) {
      const dx = hero.pos.x - f.pos.x, dz = hero.pos.z - f.pos.z;
      const wantH = Math.atan2(dx, dz);
      let dh = wantH - f.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      f.heading += dh * Math.min(1, dt * 3);
      f.pos.y = LAB_Y;
      f.sync();
      f.fig.update(dt, 0, {});
    }

    // Check nearest station
    nearStation = null;
    let bestD = 3.2;
    const lx = hero.pos.x - LAB_X, lz = hero.pos.z - LAB_Z;
    for (const st of STATIONS) {
      const d = Math.hypot(lx - st.x, lz - st.z);
      if (d < bestD) { bestD = d; nearStation = st; }
    }

    // Check front exit stairs
    nearLabExit = playing && Math.abs(lx) < 3.4 && lz > 6.8;
    // Auto-exit when walking right up the stairs
    if (playing && !transitioning && !activeGame && Math.abs(lx) < 2.2 && lz > 9.4) {
      exit();
      return;
    }

    // Buttons inside lab:
    // 1. Show one clean #exitbtn at bottom-right when not prompting a station (never duplicates on phone!)
    labBtn.classList.remove('on');
    exitB.classList.toggle('on', playing && !activeGame && !nearStation);
    exitB.dataset.icon = 'labexit';
    // 3. Show station icon on #action when near a station
    const showSt = !!(playing && nearStation && !activeGame);
    actionEl.classList.toggle('on', showSt);
    if (showSt) actionEl.dataset.icon = nearStation.icon;
    const pl = $('#place');
    if (pl) { pl.textContent = 'Underground Lab'; pl.classList.add('on'); }
  }

  return {
    update, onAction, onTap, enter, exit,
    forceExit: () => exit(true),
    inside: () => inLab,
    floorY: () => LAB_Y,
    walkable: labWalkable,
    stairGroundY,
    openStation, closeGame,
    coords: { x: LAB_X, y: LAB_Y, z: LAB_Z },
    debug: () => ({ inLab, nearDoorway, nearLabExit, nearStation: nearStation && nearStation.id, activeGame, benches: 5, stations: STATIONS.map(s => s.id) }),
  };
}
