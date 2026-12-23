// Underground Bunker Lab — open, easy-to-enter, fully stocked interior + 3 audio-first mini-games.
import * as THREE from 'three';
import { SITES, heightAt } from './island.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';

const $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;

// Dedicated interior coordinates (far from island solids; ocean heightAt < 0 so controls.js never lifts camera)
const LAB_X = 0, LAB_Y = 20, LAB_Z = -420;
const ROOM_W = 23, ROOM_H = 5.4, ROOM_D = 26; // main hub x: [-11.5, 11.5], z: [-14.5, 11.5]
const HALL_X0 = 4.2, HALL_X1 = 10.6, HALL_Z0 = -24.0, HALL_Z1 = -14.2; // east corridor
// West corridor + decon + vaults (lab-local)
const WH_X0 = -10.6, WH_X1 = -4.2, WH_Z0 = -24.0, WH_Z1 = -14.2;
const VA_X0 = 2.0, VA_X1 = 12.8, VA_Z0 = -36.0, VA_Z1 = -24.0;   // Vault A (easy)
const VB_X0 = -14.0, VB_X1 = -2.5, VB_Z0 = -40.0, VB_Z1 = -24.0; // Vault B (picture lock)
const VC_X0 = -5.5, VC_X1 = 5.5, VC_Z0 = -34.0, VC_Z1 = -22.5;   // Vault C (cold storage via blast)
const DE_X0 = -14.0, DE_X1 = -4.2, DE_Z0 = -28.5, DE_Z1 = -24.0; // decon alcove
const CAM_X0 = -14.5, CAM_X1 = 13.2, CAM_Z0 = -40.5, CAM_Z1 = 11.0;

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

function makeMetalPanelTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#6a7278'; g.fillRect(0, 0, 256, 256);
  // riveted plate grid
  g.strokeStyle = 'rgba(20,24,28,.45)'; g.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  for (let y = 8; y < 256; y += 64) for (let x = 8; x < 256; x += 64) {
    g.fillStyle = '#3a4046'; g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(220,230,240,.35)'; g.beginPath(); g.arc(x - 1, y - 1, 1.2, 0, Math.PI * 2); g.fill();
  }
  // wet streaks
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 256;
    g.strokeStyle = 'rgba(140,190,210,' + (0.08 + Math.random() * 0.12) + ')';
    g.lineWidth = 2 + Math.random() * 3;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (Math.random() - .5) * 10, 256); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function makeGrateFloorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2a3036'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#1a1e22';
  for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16) {
    g.fillRect(x + 2, y + 2, 12, 12);
  }
  g.strokeStyle = 'rgba(160,180,200,.25)'; g.lineWidth = 1;
  for (let i = 0; i <= 256; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  // wet sheen patches
  g.fillStyle = 'rgba(80,160,190,.18)';
  g.beginPath(); g.ellipse(70, 180, 40, 18, .3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(190, 90, 36, 14, -.2, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function makeHazardStripeTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#111'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#f0c000';
  for (let i = -64; i < 280; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 48, 64); g.lineTo(i + 32, 64); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function makeBioSignTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1a1208'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#f0c000'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#f0c000';
  // simple biohazard-like triple petal (kid picture icon)
  g.beginPath(); g.arc(64, 64, 14, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
    g.beginPath();
    g.ellipse(64 + Math.cos(a) * 28, 64 + Math.sin(a) * 28, 16, 22, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#1a1208'; g.beginPath(); g.arc(64, 64, 8, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makePadlockTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0e1a28'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#58e6ff'; g.lineWidth = 6; g.strokeRect(8, 8, 112, 112);
  g.strokeStyle = '#ffd84a'; g.lineWidth = 10; g.lineCap = 'round';
  g.beginPath(); g.arc(64, 48, 22, Math.PI, 0); g.stroke();
  g.fillStyle = '#ffd84a'; g.fillRect(36, 48, 56, 48);
  g.fillStyle = '#0e1a28'; g.beginPath(); g.arc(64, 70, 8, 0, Math.PI * 2); g.fill();
  g.fillRect(60, 70, 8, 16);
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
body.in-lab #action[data-icon=lab_vault] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect x='8' y='14' width='32' height='26' rx='4' fill='%231e2a36' stroke='%23ffd84a' stroke-width='3'/%3E%3Ccircle cx='24' cy='27' r='7' fill='none' stroke='%2358e6ff' stroke-width='3'/%3E%3Ccircle cx='24' cy='27' r='2.5' fill='%2358e6ff'/%3E%3Cpath d='M16 14v-3a8 8 0 0 1 16 0v3' fill='none' stroke='%23ffd84a' stroke-width='3'/%3E%3C/svg%3E"); background-color: #ff9a3c; }
body.in-lab #action[data-icon=lab_unlock] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect x='10' y='20' width='28' height='20' rx='4' fill='%23ffd84a' stroke='%23183044' stroke-width='3'/%3E%3Cpath d='M16 20v-5a8 8 0 0 1 16 0' fill='none' stroke='%23183044' stroke-width='3.5' stroke-linecap='round'/%3E%3Ccircle cx='24' cy='30' r='3' fill='%23183044'/%3E%3C/svg%3E"); background-color: #58e6ff; }
body.in-lab #action[data-icon=lab_scanjar] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect x='14' y='10' width='20' height='28' rx='4' fill='%2338d8ff' stroke='%23183044' stroke-width='3'/%3E%3Crect x='18' y='16' width='12' height='16' rx='2' fill='%234ef0a8'/%3E%3Ccircle cx='24' cy='24' r='4' fill='%23ffd84a'/%3E%3C/svg%3E"); background-color: #4ef0a8; }
#labov .vault-row { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
#labov .vault-pic {
  width: 88px; height: 88px; border-radius: 22px; border: 4px solid #fff;
  font-size: 44px; cursor: pointer; box-shadow: 0 6px 16px rgba(0,0,0,.45);
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(160deg, #2a3b4e, #162638); transition: transform .12s;
}
#labov .vault-pic:active { transform: scale(.9); }
#labov .vault-pic.pick { outline: 4px solid #4ef0a8; }
#labov .vault-pic.wrong { outline: 4px solid #ef4b3a; }
#labov .jar-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; width: 100%; max-width: 320px; }
#labov .jar-cell {
  aspect-ratio: 1; border-radius: 18px; border: 3px solid rgba(255,255,255,.35);
  display: flex; align-items: center; justify-content: center; font-size: 40px;
  background: rgba(255,255,255,.06); cursor: pointer;
}
#labov .jar-cell.glow { border-color: #4ef0a8; box-shadow: 0 0 16px rgba(78,240,168,.55); background: rgba(78,240,168,.15); }
#labov .jar-cell.picked { transform: scale(1.08); border-color: #ffd84a; }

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

  const labFog = new THREE.FogExp2(0x141c22, 0.014);
  const labBg = new THREE.Color(0x141c22);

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

  const wallTex = makeMetalPanelTex(); wallTex.repeat.set(5, 2);
  const floorTex = makeGrateFloorTex(); floorTex.repeat.set(8, 9);
  const ceilTex = makeConcreteTex('#3a4044', 16, false); ceilTex.repeat.set(6, 6);
  const hazardTex = makeHazardStripeTex(); hazardTex.repeat.set(4, 1);
  const bioSignMap = makeBioSignTex();
  const padlockMap = makePadlockTex();

  const MAT = {
    wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: .48, metalness: .72 }),
    floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: .35, metalness: .55 }),
    ceil: new THREE.MeshStandardMaterial({ map: ceilTex, roughness: .85, metalness: .25 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x4a545c, roughness: .38, metalness: .78 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x1e242a, roughness: .42, metalness: .82 }),
    galvanized: new THREE.MeshStandardMaterial({ color: 0x8a949c, roughness: .32, metalness: .85 }),
    hazard: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: .55, metalness: .2 }),
    wetPuddle: new THREE.MeshStandardMaterial({ color: 0x1a3040, emissive: 0x0a2030, emissiveIntensity: .55, roughness: .12, metalness: .9, transparent: true, opacity: .72 }),
    steam: new THREE.MeshStandardMaterial({ color: 0xb8d0e0, transparent: true, opacity: .12, depthWrite: false }),
    amberLight: new THREE.MeshStandardMaterial({ color: 0xffb84a, emissive: 0xff9a20, emissiveIntensity: 2.4 }),
    redBlink: new THREE.MeshStandardMaterial({ color: 0xff3a3a, emissive: 0xff2020, emissiveIntensity: 2.8 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x4ef0e8, emissive: 0x2ad0d0, emissiveIntensity: 2.2 }),
    freezer: new THREE.MeshStandardMaterial({ color: 0xd8e8f0, roughness: .25, metalness: .4, emissive: 0x88c8e8, emissiveIntensity: .35 }),
    benchTop: new THREE.MeshStandardMaterial({ color: 0xf1f4f6, roughness: .28, metalness: .06 }),
    benchBody: new THREE.MeshStandardMaterial({ color: 0xd5dce0, roughness: .5, metalness: .1 }),
    cabFrame: new THREE.MeshStandardMaterial({ color: 0xcbd3d8, roughness: .45, metalness: .25 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9cf0ff, roughness: .12, metalness: .1, transparent: true, opacity: .32 }),
    cabGlow: new THREE.MeshStandardMaterial({ color: 0x4ae6dc, emissive: 0x2bc4c0, emissiveIntensity: 1.4 }),
    lightStrip: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f9ff, emissiveIntensity: 2.6 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: .45, metalness: .8 }),
    pipeRust: new THREE.MeshStandardMaterial({ color: 0x6a4a38, roughness: .55, metalness: .5 }),
    valve: new THREE.MeshStandardMaterial({ color: 0xc03030, roughness: .4, metalness: .6 }),
    microBody: new THREE.MeshStandardMaterial({ color: 0xe8ebe6, roughness: .35, metalness: .2 }),
    microDark: new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: .4, metalness: .6 }),
    tray: new THREE.MeshStandardMaterial({ color: 0x8e969c, roughness: .4, metalness: .5 }),
    petri: new THREE.MeshStandardMaterial({ color: 0xd8f6ff, roughness: .15, transparent: true, opacity: .55 }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xffe8a8, emissive: 0xffd270, emissiveIntensity: 2.2 }),
    sporeJar: new THREE.MeshStandardMaterial({ color: 0x4ef0a8, emissive: 0x2ad080, emissiveIntensity: 1.1, roughness: .2, metalness: .05, transparent: true, opacity: .85 }),
  };

  const LIQ_COLORS = [0x9d4edd, 0x22d3ee, 0x38d97c, 0xffd43b, 0xff7b42, 0x4dabf7];
  const LIQ_MATS = LIQ_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .65, roughness: .2, metalness: .05 }));

  function bx(w, h, d, m, x, y, z, parent = root) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); parent.add(o); return o;
  }

  // ---------- wet-metal bunker facility shell ----------
  const dripDrops = [];
  const blinkLights = [];
  const floorArrows = [];
  const steamPuffs = [];
  let vaultAOpen = false, vaultBOpen = false, vaultCOpen = false;
  let vaultADoor = null, vaultBDoor = null, vaultCDoor = null;
  let nearVault = null;
  let vaultBeaconA = null, vaultBeaconB = null, vaultBeaconC = null;
  let jarScanDone = false;
  let vaultFindPlayed = false;
  let deconPlayed = false;

  function addRoomBox(x0, x1, z0, z1) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    bx(w + .4, .3, d + .4, MAT.floor, cx, -.15, cz);
    bx(w + .4, .3, d + .4, MAT.ceil, cx, ROOM_H + .15, cz);
  }
  function wallX(x, z0, z1) {
    const d = z1 - z0, cz = (z0 + z1) / 2;
    bx(.4, ROOM_H, d, MAT.wall, x, ROOM_H / 2, cz);
  }
  function wallZ(z, x0, x1) {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    bx(w, ROOM_H, .4, MAT.wall, cx, ROOM_H / 2, z);
  }
  function addPipes(cx, cz, lenX, lenZ) {
    if (lenX > .5) bx(lenX, .14, .14, MAT.pipe, cx, ROOM_H - .28, cz);
    if (lenZ > .5) bx(.14, .14, lenZ, MAT.pipeRust, cx + .55, ROOM_H - .22, cz);
    bx(.28, .1, .28, MAT.valve, cx - lenX * .18, ROOM_H - .4, cz);
    dripDrops.push({ x: cx - lenX * .18, z: cz + .25, phase: Math.random() * 8, mesh: null });
  }
  function addWetPuddle(x, z, sx = 1.5, sz = .85) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 18), MAT.wetPuddle);
    p.rotation.x = -Math.PI / 2; p.position.set(x, .025, z); p.scale.set(sx, sz, 1); root.add(p);
  }
  function addFloorArrow(x, z, rotY, col = 0x4ef0a8) {
    const g = new THREE.Group(); g.position.set(x, .035, z); g.rotation.y = rotY; root.add(g);
    const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .88, depthWrite: false });
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(.32, 1.0), m); shaft.rotation.x = -Math.PI / 2; shaft.position.z = .3; g.add(shaft);
    const head = new THREE.Mesh(new THREE.CircleGeometry(.4, 3), m); head.rotation.x = -Math.PI / 2; head.rotation.z = Math.PI; head.position.z = -.28; g.add(head);
    floorArrows.push(g);
  }
  function addSteam(x, z) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 8), MAT.steam.clone());
    s.position.set(x, 1.15, z); root.add(s); steamPuffs.push(s);
  }
  function addBeaconRing(x, z, col = 0xff9a3c) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.65, .92, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .82, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, .04, z); root.add(ring);
    return ring;
  }
  function addJarShelf(parent, x, y, z, n = 5) {
    bx(n * .44 + .25, .08, .42, MAT.steel, x, y, z, parent);
    for (let i = 0; i < n; i++) {
      const jx = x - (n - 1) * .22 + i * .44;
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .34, 10), MAT.sporeJar);
      jar.position.set(jx, y + .24, z); parent.add(jar);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(.105, .105, .05, 10), MAT.steelDark);
      lid.position.set(jx, y + .43, z); parent.add(lid);
    }
  }
  function makeSlidingVaultDoor(cx, cz, rotY = 0) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = rotY; root.add(g);
    const leaf = new THREE.Group(); g.add(leaf);
    bx(3.5, 3.9, .3, MAT.steelDark, 0, 1.95, 0, leaf);
    bx(2.9, 3.3, .34, MAT.galvanized, 0, 1.9, .08, leaf);
    bx(2.2, 2.5, .2, MAT.steelDark, 0, 1.85, .14, leaf);
    bx(3.4, .16, .14, MAT.hazard, 0, .32, .2, leaf);
    bx(3.4, .16, .14, MAT.hazard, 0, 3.55, .2, leaf);
    const blink = new THREE.Mesh(new THREE.BoxGeometry(.24, .24, .2), MAT.redBlink.clone());
    blink.position.set(1.95, 2.95, .22); leaf.add(blink); blinkLights.push(blink);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(.65, .65), new THREE.MeshBasicMaterial({ map: padlockMap }));
    pad.position.set(-1.5, 1.9, .24); leaf.add(pad);
    const bio = new THREE.Mesh(new THREE.PlaneGeometry(.55, .55), new THREE.MeshBasicMaterial({ map: bioSignMap }));
    bio.position.set(1.5, 1.9, .24); leaf.add(bio);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .16), MAT.cyanGlow);
    glow.position.set(1.95, 2.4, .22); leaf.add(glow);
    g.userData.leaf = leaf;
    g.userData.openX = 0;
    return g;
  }

  // MAIN LAB HUB
  addRoomBox(-ROOM_W / 2, ROOM_W / 2, -14.5, 11.5);
  wallX(-ROOM_W / 2 - .2, -14.5, 11.5);
  wallX( ROOM_W / 2 + .2, -14.5, 11.5);
  wallZ(11.5, -ROOM_W / 2, -2.4);
  wallZ(11.5, 2.4, ROOM_W / 2);
  bx(4.8, 1.4, .4, MAT.wall, 0, ROOM_H - .7, 11.5);
  // back wall segments: west hall [-10.6,-4.2], blast [-3.7,0.5], east hall [4.2,10.6]
  wallZ(-14.5, -ROOM_W / 2 - .2, -10.6);
  wallZ(-14.5, -4.2, -3.7);
  wallZ(-14.5, 0.5, 4.2);
  wallZ(-14.5, 10.6, ROOM_W / 2 + .2);
  bx(4.2, 1.0, .4, MAT.wall, -7.4, ROOM_H - .5, -14.5);
  bx(6.4, 1.0, .4, MAT.wall, 7.4, ROOM_H - .5, -14.5);
  bx(4.2, 1.0, .4, MAT.wall, -1.6, ROOM_H - .5, -14.5);
  bx(ROOM_W - 1, .14, .1, MAT.hazard, 0, .4, -14.2);
  bx(ROOM_W - 1, .14, .1, MAT.hazard, 0, .4, 11.2);
  addWetPuddle(-6.5, 7.5, 1.6, .7);
  addWetPuddle(7.2, -8.5, 1.3, .8);
  addWetPuddle(0.5, -6.0, 1.1, .6);
  addSteam(-9.5, 8.5);
  addSteam(9.2, -11.5);

  // EAST CORRIDOR -> Vault A
  const hallCX = (HALL_X0 + HALL_X1) / 2, hallCZ = (HALL_Z0 + HALL_Z1) / 2;
  addRoomBox(HALL_X0, HALL_X1, HALL_Z0, HALL_Z1);
  wallX(HALL_X0 - .2, HALL_Z0, HALL_Z1);
  wallX(HALL_X1 + .2, HALL_Z0, HALL_Z1);
  addPipes(hallCX, hallCZ, 4.5, 6);
  addWetPuddle(hallCX, -19.5, 1.2, .55);
  addFloorArrow(hallCX, -16.5, Math.PI, 0xff9a3c);
  addFloorArrow(7.4, -12.5, Math.PI, 0xff9a3c);

  // WEST CORRIDOR -> Vault B + decon
  const whCX = (WH_X0 + WH_X1) / 2, whCZ = (WH_Z0 + WH_Z1) / 2;
  addRoomBox(WH_X0, WH_X1, WH_Z0, WH_Z1);
  wallX(WH_X0 - .2, WH_Z0, WH_Z1);
  wallX(WH_X1 + .2, WH_Z0, WH_Z1);
  addPipes(whCX, whCZ, 4.5, 6);
  addWetPuddle(whCX, -19.0, 1.4, .6);
  addSteam(whCX - 1.5, -17.5);
  addFloorArrow(whCX, -16.2, Math.PI, 0x58e6ff);
  addFloorArrow(-7.4, -12.5, Math.PI, 0x58e6ff);

  // DECON ALCOVE
  addRoomBox(DE_X0, DE_X1, DE_Z0, DE_Z1);
  wallX(DE_X0 - .2, DE_Z0, DE_Z1);
  wallZ(DE_Z0 - .2, DE_X0, DE_X1);
  wallX(DE_X1 + .2, DE_Z0, WH_Z0); // east stub if needed
  bx(.12, 2.2, .12, MAT.pipe, -11.5, 2.4, -26.2);
  bx(.12, 2.2, .12, MAT.pipe, -9.5, 2.4, -26.2);
  bx(.12, 2.2, .12, MAT.pipe, -7.5, 2.4, -26.2);
  bx(5.5, .1, .1, MAT.pipe, -9.5, 3.5, -26.2);
  for (const sx of [-11.5, -9.5, -7.5]) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 8), MAT.steel);
    head.position.set(sx, 3.35, -26.2); root.add(head);
  }
  addWetPuddle(-9.5, -26.0, 2.2, 1.1);
  addSteam(-9.5, -26.5);
  bx(6.0, .14, .1, MAT.hazard, -9.1, .35, -24.3);
  // wash trays + curtain rails
  bx(1.8, .12, 1.2, MAT.galvanized, -11.5, .2, -26.5);
  bx(1.8, .12, 1.2, MAT.galvanized, -9.5, .2, -26.5);
  bx(1.8, .12, 1.2, MAT.galvanized, -7.5, .2, -26.5);
  bx(5.8, .06, .06, MAT.steel, -9.5, 3.1, -25.5);
  for (const sx of [-11.5, -9.5, -7.5]) {
    bx(.04, 2.2, .7, new THREE.MeshStandardMaterial({ color: 0x88c8e8, transparent: true, opacity: .28 }), sx, 1.9, -25.6);
  }

  // VAULT A (easy open)
  const vaCX = (VA_X0 + VA_X1) / 2, vaCZ = (VA_Z0 + VA_Z1) / 2;
  addRoomBox(VA_X0, VA_X1, VA_Z0, VA_Z1);
  wallX(VA_X0 - .2, VA_Z0, VA_Z1);
  wallX(VA_X1 + .2, VA_Z0, VA_Z1);
  wallZ(VA_Z0 - .2, VA_X0, VA_X1);
  wallZ(VA_Z1, VA_X0, HALL_X0);
  wallZ(VA_Z1, HALL_X1, VA_X1);
  vaultADoor = makeSlidingVaultDoor(hallCX, VA_Z1 - .05, 0);
  vaultBeaconA = addBeaconRing(hallCX, -23.2, 0xff9a3c);
  addJarShelf(root, vaCX - 2.2, 1.1, vaCZ - 4.5, 6);
  addJarShelf(root, vaCX - 2.2, 1.8, vaCZ - 4.5, 6);
  addJarShelf(root, vaCX + 2.5, 1.1, vaCZ - 3.8, 5);
  addJarShelf(root, vaCX + 2.5, 1.8, vaCZ - 3.8, 5);
  bx(2.2, 2.4, 1.1, MAT.freezer, vaCX - 3.5, 1.2, vaCZ + 2.5);
  bx(2.2, 2.4, 1.1, MAT.freezer, vaCX - 1.0, 1.2, vaCZ + 2.5);
  bx(2.2, 2.4, 1.1, MAT.freezer, vaCX + 1.5, 1.2, vaCZ + 2.5);
  bx(.3, .3, .15, MAT.cyanGlow, vaCX - 3.5, 2.0, vaCZ + 3.05);
  bx(.3, .3, .15, MAT.cyanGlow, vaCX - 1.0, 2.0, vaCZ + 3.05);
  bx(.3, .3, .15, MAT.cyanGlow, vaCX + 1.5, 2.0, vaCZ + 3.05);
  const bioA = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioA.position.set(vaCX + 4.5, 2.4, vaCZ); bioA.rotation.y = -Math.PI / 2; root.add(bioA);
  addSolidBox(vaCX - 3.5, vaCZ + 2.5, 2.2, 1.1);
  addSolidBox(vaCX - 1.0, vaCZ + 2.5, 2.2, 1.1);
  addSolidBox(vaCX + 1.5, vaCZ + 2.5, 2.2, 1.1);
  addPipes(vaCX, vaCZ, 8, 8);
  addWetPuddle(vaCX, vaCZ - 1, 1.5, .7);

  // VAULT B (picture lock)
  const vbCX = (VB_X0 + VB_X1) / 2, vbCZ = (VB_Z0 + VB_Z1) / 2;
  addRoomBox(VB_X0, VB_X1, VB_Z0, VB_Z1);
  wallX(VB_X0 - .2, VB_Z0, VB_Z1);
  wallX(VB_X1 + .2, VB_Z0, VB_Z1);
  wallZ(VB_Z0 - .2, VB_X0, VB_X1);
  wallZ(VB_Z1, VB_X0, WH_X0);
  wallZ(VB_Z1, WH_X1, VB_X1);
  vaultBDoor = makeSlidingVaultDoor(whCX, VB_Z1 - .05, 0);
  vaultBeaconB = addBeaconRing(whCX, -23.2, 0x58e6ff);
  bx(.15, 1.1, .7, MAT.steelDark, WH_X1 - .5, 1.5, -23.5);
  bx(.12, .9, .55, MAT.cyanGlow, WH_X1 - .42, 1.5, -23.5);
  addJarShelf(root, vbCX - 3.0, 1.1, vbCZ - 5.5, 7);
  addJarShelf(root, vbCX - 3.0, 1.85, vbCZ - 5.5, 7);
  addJarShelf(root, vbCX + 2.8, 1.1, vbCZ - 4.0, 6);
  addJarShelf(root, vbCX + 2.8, 1.85, vbCZ - 4.0, 6);
  bx(1.6, .9, 1.6, MAT.steelDark, vbCX, .45, vbCZ + 1.5);
  bx(1.2, .1, 1.2, MAT.galvanized, vbCX, .95, vbCZ + 1.5);
  const bigJar = new THREE.Mesh(new THREE.CylinderGeometry(.28, .32, .7, 14), MAT.sporeJar);
  bigJar.position.set(vbCX, 1.4, vbCZ + 1.5); root.add(bigJar);
  const bigLid = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .08, 14), MAT.steelDark);
  bigLid.position.set(vbCX, 1.78, vbCZ + 1.5); root.add(bigLid);
  addSolidBox(vbCX, vbCZ + 1.5, 1.6, 1.6);
  bx(2.4, 2.6, 1.2, MAT.freezer, vbCX - 4.0, 1.3, vbCZ - 2.0);
  bx(2.4, 2.6, 1.2, MAT.freezer, vbCX - 1.2, 1.3, vbCZ - 2.0);
  addSolidBox(vbCX - 4.0, vbCZ - 2.0, 2.4, 1.2);
  addSolidBox(vbCX - 1.2, vbCZ - 2.0, 2.4, 1.2);
  addPipes(vbCX, vbCZ, 9, 10);
  addWetPuddle(vbCX + 2, vbCZ, 1.4, .8);
  addSteam(vbCX - 4.5, vbCZ - 2);

  // VAULT C (behind blast door)
  const vcCX = (VC_X0 + VC_X1) / 2, vcCZ = (VC_Z0 + VC_Z1) / 2;
  addRoomBox(VC_X0, VC_X1, VC_Z0, VC_Z1);
  wallX(VC_X0 - .2, VC_Z0, VC_Z1);
  wallX(VC_X1 + .2, VC_Z0, VC_Z1);
  wallZ(VC_Z0 - .2, VC_X0, VC_X1);
  wallZ(-22.5, VC_X0, -3.7);
  wallZ(-22.5, 0.5, VC_X1);
  addRoomBox(-3.7, 0.5, -22.5, -14.5);
  wallX(-3.9, -22.5, -14.5);
  wallX(0.7, -22.5, -14.5);
  addPipes(-1.6, -18.5, 2, 6);
  addFloorArrow(-1.6, -16.0, Math.PI, 0xffd84a);

  const doorG = new THREE.Group(); doorG.position.set(-1.6, 0, -14.22); root.add(doorG);
  const blastLeaf = new THREE.Group(); doorG.add(blastLeaf);
  bx(4.4, 4.1, .35, MAT.steelDark, 0, 2.05, 0, blastLeaf);
  bx(3.6, 3.55, .42, MAT.steel, 0, 1.9, .05, blastLeaf);
  bx(1.3, 2.8, .48, MAT.steelDark, -.82, 1.9, .08, blastLeaf);
  bx(1.3, 2.8, .48, MAT.steelDark,  .82, 1.9, .08, blastLeaf);
  bx(.16, 3.5, .52, MAT.steelDark, 0, 1.9, .1, blastLeaf);
  bx(.55, .14, .22, MAT.benchTop, .35, 1.7, .34, blastLeaf);
  bx(.5, .75, .14, MAT.steelDark, 2.65, 1.85, .06, blastLeaf);
  const blastBlink = new THREE.Mesh(new THREE.BoxGeometry(.26, .26, .16), MAT.redBlink.clone());
  blastBlink.position.set(2.65, 2.02, .08); blastLeaf.add(blastBlink); blinkLights.push(blastBlink);
  bx(4.2, .16, .14, MAT.hazard, 0, .28, .25, blastLeaf);
  vaultCDoor = doorG; doorG.userData.leaf = blastLeaf; doorG.userData.openX = 0;
  vaultBeaconC = addBeaconRing(-1.6, -13.5, 0xffd84a);

  for (let i = 0; i < 4; i++) {
    bx(2.0, 2.8, 1.0, MAT.freezer, vcCX - 3.5 + i * 2.3, 1.4, vcCZ - 3.5);
    bx(.25, .25, .12, MAT.cyanGlow, vcCX - 3.5 + i * 2.3, 2.3, vcCZ - 2.95);
    addSolidBox(vcCX - 3.5 + i * 2.3, vcCZ - 3.5, 2.0, 1.0);
  }
  addJarShelf(root, vcCX, 1.2, vcCZ + 3.2, 8);
  addJarShelf(root, vcCX, 1.95, vcCZ + 3.2, 8);
  const bioC = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioC.position.set(vcCX, 3.0, vcCZ - 5.5); root.add(bioC);
  addPipes(vcCX, vcCZ, 8, 8);
  addWetPuddle(vcCX, vcCZ, 1.2, .6);
  addSteam(vcCX + 3, vcCZ - 2);

  for (const z of [-10, -4, 2, 8]) {
    bx(.55, ROOM_H, .55, MAT.galvanized, -ROOM_W / 2 + .25, ROOM_H / 2, z);
    bx(.55, ROOM_H, .55, MAT.galvanized,  ROOM_W / 2 - .25, ROOM_H / 2, z);
  }
  for (const x of [-7.5, -2.5, 2.5, 7.5]) {
    bx(.14, .14, ROOM_D - 1, MAT.pipe, x, ROOM_H - .25, -1.5);
  }
  for (const z of [-11, -5, 1, 7]) {
    bx(ROOM_W - 1, .16, .16, MAT.pipe, 0, ROOM_H - .18, z);
  }
  for (const d of dripDrops) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 6), new THREE.MeshBasicMaterial({ color: 0x8ec8e8, transparent: true, opacity: .7 }));
    drop.position.set(d.x, ROOM_H - .5, d.z); root.add(drop); d.mesh = drop;
  }

  const lightCoords = [
    [-5.5, -9], [0, -9], [5.5, -9], [-5.5, -2], [0, -2], [5.5, -2], [-5.5, 5], [5.5, 5],
    [hallCX, -18.5], [whCX, -18.5], [vaCX, vaCZ], [vbCX, vbCZ], [vcCX, vcCZ], [-9.5, -26.2],
  ];
  for (const [lx, lz] of lightCoords) {
    bx(2.2, .1, .36, MAT.steel, lx, ROOM_H - .08, lz);
    bx(2.0, .06, .26, MAT.lightStrip, lx, ROOM_H - .14, lz);
  }
  for (const [lx, lz] of [[-10, 10], [10, 10], [-10, -13], [10, -13]]) {
    bx(.3, .3, .3, MAT.amberLight, lx, ROOM_H - .5, lz);
  }
  const labHemi = new THREE.HemisphereLight(0xc8e0f0, 0x3a4550, 1.35);
  root.add(labHemi);
  const labDir = new THREE.DirectionalLight(0xe8f4ff, .85);
  labDir.position.set(4, 10, 6);
  root.add(labDir);
  for (const [lx, lz, col, i] of [
    [-5.2, 2.8, 0xd8f8ff, 14], [-5.2, -4.5, 0xfff0cc, 14], [5.2, -0.5, 0xe4e8ff, 14],
    [hallCX, -18.5, 0x9ef5ea, 11], [whCX, -18.5, 0x9eb8ff, 11],
    [vaCX, vaCZ, 0x7ef0d0, 12], [vbCX, vbCZ, 0x7ec8ff, 12], [vcCX, vcCZ, 0xa0e0ff, 11],
  ]) {
    const pl = new THREE.PointLight(col, i, 18, 1.4);
    pl.position.set(lx, ROOM_H - .6, lz);
    root.add(pl);
  }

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
    // Spread 4 friends in hub — keep corridor mouths and vault doors clear
    const spots = [
      { x: LAB_X - 2.4, z: LAB_Z + 2.0, h: Math.PI * .15 },
      { x: LAB_X + 2.8, z: LAB_Z - 1.5, h: -Math.PI * .35 },
      { x: LAB_X - 6.8, z: LAB_Z - 6.5, h: Math.PI * .55 },
      { x: LAB_X + 6.5, z: LAB_Z + 5.0, h: -Math.PI * .7 },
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
      jarScanDone = false;
      vaultFindPlayed = false;
      deconPlayed = false;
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
      if (pl) { pl.textContent = placeName(); pl.classList.add('on'); }
      setTimeout(() => {
        fade.classList.remove('on');
        transitioning = false;
        if (!enteredOnce || LINES.lab_enter) {
          enteredOnce = true;
          Voice.play(LINES.lab_facility ? 'lab_facility' : 'lab_enter');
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

  function placeName() {
    if (!inLab) return 'Underground Lab';
    const x = hero.pos.x - LAB_X, z = hero.pos.z - LAB_Z;
    if (x > DE_X0 && x < DE_X1 && z > DE_Z0 && z < DE_Z1) return 'Wash Station';
    if (vaultAOpen && x > VA_X0 && x < VA_X1 && z > VA_Z0 && z < VA_Z1) return 'Secret Sample Vault';
    if (vaultBOpen && x > VB_X0 && x < VB_X1 && z > VB_Z0 && z < -28.5) return 'Top-Secret Archive';
    if (vaultCOpen && x > VC_X0 && x < VC_X1 && z > VC_Z0 && z < -22.0) return 'Cold Sample Storage';
    if (z < -14.0) return 'Bunker Corridor';
    return 'Bunker Lab Hub';
  }

  // ---------- walkable & stair groundY ----------
  function labWalkable(wx, wz) {
    const x = wx - LAB_X, z = wz - LAB_Z;
    const inMain = x > -ROOM_W / 2 + .7 && x < ROOM_W / 2 - .7 && z > -13.9 && z < 11.2;
    // East corridor extends into Vault A when open
    const eastZ0 = vaultAOpen ? VA_Z0 + .55 : HALL_Z0 + 1.15;
    const inEast = x > HALL_X0 + .55 && x < HALL_X1 - .55 && z > eastZ0 && z <= -13.5;
    // West corridor + decon + Vault B when open
    const westZ0 = vaultBOpen ? VB_Z0 + .55 : WH_Z0 + 1.15;
    const inWest = x > WH_X0 + .55 && x < WH_X1 - .55 && z > westZ0 && z <= -13.5;
    const inDecon = x > DE_X0 + .55 && x < WH_X1 - .55 && z > DE_Z0 + .55 && z <= WH_Z0 + .9;
    const blastZ0 = vaultCOpen ? VC_Z0 + .55 : -14.55;
    const inBlastHall = x > -3.4 && x < 0.2 && z > blastZ0 && z < -14.0;
    const inVA = vaultAOpen && x > VA_X0 + .55 && x < VA_X1 - .55 && z > VA_Z0 + .55 && z < VA_Z1 + .2;
    const inVB = vaultBOpen && x > VB_X0 + .55 && x < VB_X1 - .55 && z > VB_Z0 + .55 && z < VB_Z1 + .2;
    const inVC = vaultCOpen && x > VC_X0 + .55 && x < VC_X1 - .55 && z > VC_Z0 + .55 && z < -22.0;
    if (!(inMain || inEast || inWest || inDecon || inBlastHall || inVA || inVB || inVC)) return false;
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
    if (voiceId === 'lab_jar_done') jarScanDone = true;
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

  function slideDoor(door, open, dt) {
    if (!door || !door.userData.leaf) return;
    const target = open ? 3.6 : 0;
    door.userData.openX += (target - door.userData.openX) * Math.min(1, dt * 2.4);
    door.userData.leaf.position.x = door.userData.openX;
  }
  function openVault(id) {
    if (id === 'A' && !vaultAOpen) {
      vaultAOpen = true;
      tone(220, 440, .25, 'triangle', .12);
      if (LINES.lab_vault_open) Voice.play('lab_vault_open');
      if (v4) { v4.addScore(20); v4.floatText('+20 ⭐', hero.pos.x, hero.pos.y + 1.9, hero.pos.z); }
    } else if (id === 'C' && !vaultCOpen) {
      vaultCOpen = true;
      tone(200, 400, .28, 'triangle', .12);
      if (LINES.lab_vault_cold) Voice.play('lab_vault_cold');
      if (v4) { v4.addScore(20); v4.floatText('+20 ⭐', hero.pos.x, hero.pos.y + 1.9, hero.pos.z); }
    }
  }
  function openVaultLockGame() {
    activeGame = 'vaultlock';
    const ICONS = ['☣️', '🧪', '🔒', '❄️', '🔬', '⭐'];
    const target = ICONS[Math.floor(Math.random() * 3)];
    const choices = [target, ...ICONS.filter(i => i !== target).sort(() => Math.random() - .5).slice(0, 2)]
      .sort(() => Math.random() - .5);
    if (LINES.lab_vault_lock) Voice.play('lab_vault_lock');
    stageEl.innerHTML = '<div style="font-size:54px;margin:4px 0">' + target + '</div><div class="vault-row" id="vlock-row"></div>';
    const row = $('#vlock-row');
    choices.forEach((ic) => {
      const b = document.createElement('button');
      b.className = 'vault-pic';
      b.textContent = ic;
      b.setAttribute('aria-label', 'Match picture');
      b.addEventListener('click', () => {
        if (activeGame !== 'vaultlock') return;
        if (ic === target) {
          b.classList.add('pick');
          sndWin();
          setTimeout(() => {
            closeGame();
            vaultBOpen = true;
            if (LINES.lab_vault_open) Voice.play('lab_vault_open');
            if (v4) { v4.addScore(30); v4.floatText('+30 ⭐', hero.pos.x, hero.pos.y + 1.9, hero.pos.z); }
          }, 350);
        } else {
          b.classList.add('wrong');
          sndOops();
          setTimeout(() => b.classList.remove('wrong'), 400);
        }
      });
      row.appendChild(b);
    });
    labOv.classList.add('on');
  }
  function openJarScanGame() {
    activeGame = 'jarscan';
    const cells = [];
    for (let i = 0; i < 9; i++) cells.push(Math.random() < .45);
    if (!cells.some(Boolean)) cells[4] = true;
    const need = cells.filter(Boolean).length;
    let got = 0;
    if (LINES.lab_jar_scan) Voice.play('lab_jar_scan');
    stageEl.innerHTML = '<div class="jar-grid" id="jar-grid"></div><div class="soil-res" id="jar-res">✨</div>';
    const grid = $('#jar-grid'), res = $('#jar-res');
    cells.forEach((glow, i) => {
      const c = document.createElement('button');
      c.className = 'jar-cell' + (glow ? ' glow' : '');
      c.textContent = glow ? '🧪' : '📦';
      c.setAttribute('aria-label', glow ? 'Glowing jar' : 'Box');
      c.addEventListener('click', () => {
        if (activeGame !== 'jarscan' || c.classList.contains('picked')) return;
        if (!glow) { sndOops(); return; }
        c.classList.add('picked');
        got++;
        sndBubble(1 + got * .08);
        res.textContent = '✨'.repeat(got);
        if (got >= need) {
          award(25, 'lab_jar_done');
          setTimeout(() => closeGame(), 700);
        }
      });
      grid.appendChild(c);
    });
    labOv.classList.add('on');
  }

  function openStation(id) {
    if (activeGame) return;
    if (id === 'soil') openSoilGame();
    else if (id === 'scope') openScopeGame();
    else if (id === 'mix') openMixGame();
    else if (id === 'vaultA') openVault('A');
    else if (id === 'vaultB') openVaultLockGame();
    else if (id === 'vaultC') openVault('C');
    else if (id === 'jarscan') openJarScanGame();
  }

  // ---------- action & tap hooks ----------
  function onAction() {
    if (!inLab && nearDoorway && (!v2 || v2.mode() === 'foot')) { enter(); return true; }
    if (inLab && nearVault) { openStation(nearVault.id); return true; }
    if (inLab && nearStation) { openStation(nearStation.id); return true; }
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

    // Animate station rings, badges, drips, steam, doors
    scanRing.rotation.z = t * 1.8;
    centerFlask.position.y = .98 + Math.sin(t * 2.5) * .02;
    for (const sr of stationRings) {
      sr.ring.scale.setScalar(1 + .1 * Math.sin(t * 2.8));
      sr.badge.position.y = 2.52 + Math.sin(t * 2.2 + sr.st.x) * .12;
    }
    for (const d of dripDrops) {
      if (!d.mesh) continue;
      const cy = (t * 1.6 + d.phase) % 2.4;
      d.mesh.position.y = ROOM_H - .55 - cy * 1.35;
      d.mesh.material.opacity = cy < 2.1 ? .65 : 0;
    }
    for (const s of steamPuffs) {
      s.position.y = 1.05 + Math.sin(t * 1.3 + s.position.x) * .25;
      s.material.opacity = .08 + Math.sin(t * 2 + s.position.z) * .05;
      s.scale.setScalar(1 + .2 * Math.sin(t * 1.1 + s.position.x));
    }
    for (const b of blinkLights) {
      b.material.emissiveIntensity = (Math.sin(t * 5) > 0) ? 2.8 : 0.25;
    }
    for (const a of floorArrows) {
      a.children.forEach((ch, i) => { ch.material.opacity = .55 + .35 * Math.sin(t * 3 + i); });
    }
    slideDoor(vaultADoor, vaultAOpen, dt);
    slideDoor(vaultBDoor, vaultBOpen, dt);
    slideDoor(vaultCDoor, vaultCOpen, dt);
    if (vaultBeaconA) vaultBeaconA.scale.setScalar(1 + .12 * Math.sin(t * 3));
    if (vaultBeaconB) vaultBeaconB.scale.setScalar(1 + .12 * Math.sin(t * 3 + 1));
    if (vaultBeaconC) vaultBeaconC.scale.setScalar(1 + .12 * Math.sin(t * 3 + 2));

    // Keep camera smoothly inside the lab walls & ceiling
    camera.position.x = clamp(camera.position.x, LAB_X + CAM_X0 + .5, LAB_X + CAM_X1 - .5);
    camera.position.y = clamp(camera.position.y, LAB_Y + .7, LAB_Y + ROOM_H - .55);
    camera.position.z = clamp(camera.position.z, LAB_Z + CAM_Z0 + .6, LAB_Z + CAM_Z1 - .4);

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

    // Check nearest station / vault prompt
    nearStation = null;
    nearVault = null;
    let bestD = 3.2;
    const lx = hero.pos.x - LAB_X, lz = hero.pos.z - LAB_Z;
    for (const st of STATIONS) {
      const d = Math.hypot(lx - st.x, lz - st.z);
      if (d < bestD) { bestD = d; nearStation = st; }
    }
    // Vault door prompts
    const vaultHints = [];
    if (!vaultAOpen) vaultHints.push({ id: 'vaultA', icon: 'lab_vault', x: hallCX, z: -23.0 });
    else if (!jarScanDone && lx > VA_X0 && lx < VA_X1 && lz > VA_Z0 && lz < VA_Z1)
      vaultHints.push({ id: 'jarscan', icon: 'lab_scanjar', x: vaCX, z: vaCZ - 1 });
    if (!vaultBOpen) vaultHints.push({ id: 'vaultB', icon: 'lab_unlock', x: whCX, z: -23.0 });
    else if (!jarScanDone && lx > VB_X0 && lx < VB_X1 && lz > VB_Z0 && lz < VB_Z1)
      vaultHints.push({ id: 'jarscan', icon: 'lab_scanjar', x: vbCX, z: vbCZ + 1.5 });
    if (!vaultCOpen) vaultHints.push({ id: 'vaultC', icon: 'lab_vault', x: -1.6, z: -13.6 });
    let bestV = 5.2;
    for (const v of vaultHints) {
      const d = Math.hypot(lx - v.x, lz - v.z);
      if (d < bestV) { bestV = d; nearVault = v; }
    }
    if (nearVault && (nearVault.id === 'vaultA' || nearVault.id === 'vaultB' || nearVault.id === 'vaultC') && !vaultFindPlayed) {
      vaultFindPlayed = true;
      if (LINES.lab_vault_find) Voice.play('lab_vault_find');
    }

    // Check front exit stairs — Exit works from anywhere via #exitbtn; walk-up only near stairs
    nearLabExit = playing && Math.abs(lx) < 3.4 && lz > 6.8;
    if (playing && !transitioning && !activeGame && Math.abs(lx) < 2.2 && lz > 9.4) {
      exit();
      return;
    }

    labBtn.classList.remove('on');
    const prompting = !!(nearStation || nearVault);
    exitB.classList.toggle('on', playing && !activeGame && !prompting);
    exitB.dataset.icon = 'labexit';
    const showSt = !!(playing && prompting && !activeGame);
    actionEl.classList.toggle('on', showSt);
    if (showSt) {
      if (nearVault) actionEl.dataset.icon = nearVault.icon;
      else actionEl.dataset.icon = nearStation.icon;
    }
    const pname = placeName();
    if (pname === 'Wash Station' && !deconPlayed && LINES.lab_decon) {
      deconPlayed = true;
      Voice.play('lab_decon');
    }
    const pl = $('#place');
    if (pl) { pl.textContent = pname; pl.classList.add('on'); }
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
    debug: () => ({ inLab, nearDoorway, nearLabExit, nearStation: nearStation && nearStation.id, nearVault, vaultAOpen, vaultBOpen, vaultCOpen, activeGame, benches: 5, stations: STATIONS.map(s => s.id) }),
  };
}
