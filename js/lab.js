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
const VA_X0 = 4.0, VA_X1 = 13.0, VA_Z0 = -36.0, VA_Z1 = -24.0;   // Vault A (easy)
const VB_X0 = -14.0, VB_X1 = -4.2, VB_Z0 = -40.0, VB_Z1 = -24.0; // Vault B (picture lock)
const VC_X0 = -4.0, VC_X1 = 3.8, VC_Z0 = -34.0, VC_Z1 = -22.5;   // Vault C (cold storage via blast)
const DE_X0 = -14.0, DE_X1 = -4.2, DE_Z0 = -28.5, DE_Z1 = -24.0; // decon alcove
const CAM_X0 = -14.5, CAM_X1 = 13.4, CAM_Z0 = -40.5, CAM_Z1 = 11.0;

// ---------- procedural 512px PBR canvas textures (albedo + bump + roughness) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTex(canvas, isColor = true, repX = 1, repY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.anisotropy = 4;
  return t;
}

function makeConcreteTex(base = '#2e3438', grit = 18, grid = false) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), rng = mulberry32(101);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const v = (rng() - .5) * grit * 2;
    g.fillStyle = v > 0 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)';
    g.fillRect(rng() * 512, rng() * 512, 2 + rng() * 7, 2 + rng() * 7);
  }
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2;
  if (grid) {
    for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  } else {
    for (let i = 0; i <= 512; i += 256) { g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); }
  }
  return makeTex(c, true, 1, 1);
}

// Board-formed damp bunker concrete wall (matching concept art)
function makeConcreteWallSet(repX = 4, repY = 1) {
  const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = 512;
  const g = c.getContext('2d'), gb = b.getContext('2d'), gr = r.getContext('2d');
  const rng = mulberry32(204);

  g.fillStyle = '#3a4146'; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#c8c8c8'; gr.fillRect(0, 0, 512, 512);

  // Horizontal board formwork planks
  const rows = 8, rh = 512 / rows;
  for (let i = 0; i < rows; i++) {
    const shade = Math.floor((rng() - .5) * 18);
    g.fillStyle = `rgb(${58 + shade},${64 + shade},${68 + shade})`;
    g.fillRect(0, i * rh, 512, rh - 2);
    g.fillStyle = 'rgba(10,14,18,.52)'; g.fillRect(0, i * rh + rh - 2, 512, 3);
    gb.fillStyle = '#353535'; gb.fillRect(0, i * rh + rh - 2, 512, 3);
    // Vertical panel joints
    const vx = Math.floor(rng() * 3 + 1) * 128;
    g.fillStyle = 'rgba(8,12,16,.38)'; g.fillRect(vx, i * rh, 2, rh);
    gb.fillStyle = '#404040'; gb.fillRect(vx, i * rh, 2, rh);
    // Tie-rod dimples
    for (let tx = 64; tx < 512; tx += 128) {
      g.fillStyle = 'rgba(12,16,20,.55)'; g.beginPath(); g.arc(tx, i * rh + rh * .5, 4.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(160,175,185,.18)'; g.beginPath(); g.arc(tx - 1, i * rh + rh * .5 - 1, 2, 0, Math.PI * 2); g.fill();
      gb.fillStyle = '#242424'; gb.beginPath(); gb.arc(tx, i * rh + rh * .5, 5, 0, Math.PI * 2); gb.fill();
      // Subtle damp rust bleed below tie hole
      const bleed = g.createLinearGradient(0, i * rh + rh * .5, 0, i * rh + rh * .5 + 38);
      bleed.addColorStop(0, 'rgba(65,38,22,.32)'); bleed.addColorStop(1, 'rgba(65,38,22,0)');
      g.fillStyle = bleed; g.fillRect(tx - 4, i * rh + rh * .5, 8, 38);
    }
  }
  // Fine concrete speckle & pitting
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 512, y = rng() * 512, sz = 1 + rng() * 4;
    const d = rng() > .5;
    g.fillStyle = d ? 'rgba(220,232,240,.032)' : 'rgba(6,10,14,.065)';
    g.fillRect(x, y, sz, sz);
    gb.fillStyle = d ? 'rgba(200,200,200,.06)' : 'rgba(40,40,40,.08)';
    gb.fillRect(x, y, sz, sz);
  }
  // Damp moisture gradient at floor & ceiling (baked AO + dampness!)
  const botGrad = g.createLinearGradient(0, 340, 0, 512);
  botGrad.addColorStop(0, 'rgba(10,16,20,0)'); botGrad.addColorStop(1, 'rgba(8,14,18,.68)');
  g.fillStyle = botGrad; g.fillRect(0, 340, 512, 172);
  const topGrad = g.createLinearGradient(0, 0, 0, 120);
  topGrad.addColorStop(0, 'rgba(8,12,16,.55)'); topGrad.addColorStop(1, 'rgba(8,12,16,0)');
  g.fillStyle = topGrad; g.fillRect(0, 0, 512, 120);
  // Glossy vertical damp streaks in roughnessMap
  for (let i = 0; i < 24; i++) {
    const sx = rng() * 512, sy = rng() * 140, h = 180 + rng() * 320, w = 4 + rng() * 14;
    const wg = g.createLinearGradient(0, sy, 0, sy + h);
    wg.addColorStop(0, 'rgba(14,22,28,.22)'); wg.addColorStop(1, 'rgba(14,22,28,0)');
    g.fillStyle = wg; g.fillRect(sx, sy, w, h);
    gr.fillStyle = 'rgba(45,45,45,.55)'; gr.fillRect(sx, sy, w, h);
  }
  // Floor damp band shiny in roughness
  const rgBot = gr.createLinearGradient(0, 380, 0, 512);
  rgBot.addColorStop(0, 'rgba(40,40,40,0)'); rgBot.addColorStop(1, 'rgba(40,40,40,.75)');
  gr.fillStyle = rgBot; gr.fillRect(0, 380, 512, 132);

  return {
    map: makeTex(c, true, repX, repY),
    bumpMap: makeTex(b, false, repX, repY),
    roughnessMap: makeTex(r, false, repX, repY),
  };
}

// Heavy wet riveted industrial steel walls (corridors & vaults)
function makeWetMetalSet(repX = 4, repY = 1) {
  const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = 512;
  const g = c.getContext('2d'), gb = b.getContext('2d'), gr = r.getContext('2d');
  const rng = mulberry32(309);

  g.fillStyle = '#2b333a'; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#9e9e9e'; gr.fillRect(0, 0, 512, 512);

  // Irregular heavy armor plate grid (4x2 plates per tile)
  const pw = 128, ph = 256;
  for (let py = 0; py < 512; py += ph) {
    for (let px = 0; px < 512; px += pw) {
      const sh = Math.floor((rng() - .5) * 18);
      const warm = rng() > .65 ? 5 : 0;
      g.fillStyle = `rgb(${42 + sh + warm},${50 + sh},${56 + sh - warm})`;
      g.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      // Subtle bevel highlight & shadow
      g.strokeStyle = 'rgba(180,205,220,.11)'; g.lineWidth = 2;
      g.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
      g.strokeStyle = 'rgba(6,10,14,.75)'; g.lineWidth = 4;
      g.strokeRect(px, py, pw, ph);
      gb.strokeStyle = '#202020'; gb.lineWidth = 5; gb.strokeRect(px, py, pw, ph);
      gb.strokeStyle = '#a8a8a8'; gb.lineWidth = 2; gb.strokeRect(px + 4, py + 4, pw - 8, ph - 8);

      // Horizontal weld rib midway
      g.fillStyle = 'rgba(10,14,18,.35)'; g.fillRect(px + 6, py + ph / 2 - 2, pw - 12, 4);
      gb.fillStyle = '#b4b4b4'; gb.fillRect(px + 6, py + ph / 2 - 1, pw - 12, 3);

      // Perimeter rivets with rust trails
      const pts = [];
      for (let rx = px + 14; rx <= px + pw - 14; rx += 32) { pts.push([rx, py + 14]); pts.push([rx, py + ph - 14]); }
      for (let ry = py + 46; ry <= py + ph - 46; ry += 42) { pts.push([px + 14, ry]); pts.push([px + pw - 14, ry]); }
      for (const [rx, ry] of pts) {
        g.fillStyle = 'rgba(10,14,18,.78)'; g.beginPath(); g.arc(rx + 1, ry + 1.5, 4.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#4e5a64'; g.beginPath(); g.arc(rx, ry, 3.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(210,228,240,.35)'; g.beginPath(); g.arc(rx - 1, ry - 1, 1.3, 0, Math.PI * 2); g.fill();
        gb.fillStyle = '#e0e0e0'; gb.beginPath(); gb.arc(rx, ry, 3.8, 0, Math.PI * 2); gb.fill();
        if (rng() < .58) {
          const rh2 = 16 + rng() * 52;
          const rg = g.createLinearGradient(0, ry, 0, ry + rh2);
          rg.addColorStop(0, 'rgba(116,56,26,.46)'); rg.addColorStop(1, 'rgba(116,56,26,0)');
          g.fillStyle = rg; g.fillRect(rx - 3, ry + 2, 6, rh2);
          gr.fillStyle = 'rgba(215,215,215,.45)'; gr.fillRect(rx - 3, ry + 2, 6, rh2);
        }
      }
    }
  }
  // Scratches, brushed metal grain & rust blotches
  for (let i = 0; i < 3600; i++) {
    const x = rng() * 512, y = rng() * 512;
    g.fillStyle = rng() > .5 ? 'rgba(200,220,235,.025)' : 'rgba(6,10,14,.055)';
    g.fillRect(x, y, 1 + rng() * 6, 1 + rng() * 2);
  }
  for (let i = 0; i < 28; i++) {
    const rx = rng() * 512, ry = rng() * 512, rad = 14 + rng() * 38;
    const rg = g.createRadialGradient(rx, ry, 2, rx, ry, rad);
    rg.addColorStop(0, 'rgba(98,46,20,.28)'); rg.addColorStop(1, 'rgba(98,46,20,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(rx, ry, rad, 0, Math.PI * 2); g.fill();
    gr.fillStyle = 'rgba(225,225,225,.35)'; gr.beginPath(); gr.arc(rx, ry, rad * .8, 0, Math.PI * 2); gr.fill();
  }
  // Glossy condensation runoff streaks (low roughness!)
  for (let i = 0; i < 36; i++) {
    const sx = rng() * 512, sy = rng() * 120, sh = 160 + rng() * 350, sw = 2 + rng() * 8;
    const wg = g.createLinearGradient(0, sy, 0, sy + sh);
    wg.addColorStop(0, 'rgba(18,32,42,.3)'); wg.addColorStop(1, 'rgba(18,32,42,0)');
    g.fillStyle = wg; g.fillRect(sx, sy, sw, sh);
    gr.fillStyle = 'rgba(24,24,24,.72)'; gr.fillRect(sx, sy, sw, sh);
  }
  // Heavy floor & ceiling grime AO bands
  const bAO = g.createLinearGradient(0, 355, 0, 512);
  bAO.addColorStop(0, 'rgba(6,10,14,0)'); bAO.addColorStop(1, 'rgba(6,10,14,.74)');
  g.fillStyle = bAO; g.fillRect(0, 355, 512, 157);
  const tAO = g.createLinearGradient(0, 0, 0, 110);
  tAO.addColorStop(0, 'rgba(6,10,14,.62)'); tAO.addColorStop(1, 'rgba(6,10,14,0)');
  g.fillStyle = tAO; g.fillRect(0, 0, 512, 110);

  return {
    map: makeTex(c, true, repX, repY),
    bumpMap: makeTex(b, false, repX, repY),
    roughnessMap: makeTex(r, false, repX, repY),
  };
}

// Industrial steel catwalk grating (corridors, vaults, decon — matching unsplash-pipes)
function makeGrateFloorSet(repX = 6, repY = 6) {
  const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = 512;
  const g = c.getContext('2d'), gb = b.getContext('2d'), gr = r.getContext('2d');
  const rng = mulberry32(417);

  // Deep dark sump underneath
  g.fillStyle = '#05080b'; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#141414'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#383838'; gr.fillRect(0, 0, 512, 512); // damp sump sheen

  // Grating mesh bars
  const cell = 32;
  for (let y = 0; y < 512; y += cell) {
    g.fillStyle = '#1f272e'; g.fillRect(0, y, 512, 6);
    g.fillStyle = 'rgba(190,215,230,.18)'; g.fillRect(0, y, 512, 2);
    gb.fillStyle = '#d4d4d4'; gb.fillRect(0, y, 512, 6);
    gr.fillStyle = '#848484'; gr.fillRect(0, y, 512, 6);
  }
  for (let x = 0; x < 512; x += cell) {
    g.fillStyle = '#192026'; g.fillRect(x, 0, 5, 512);
    g.fillStyle = 'rgba(170,195,215,.14)'; g.fillRect(x, 0, 1.5, 512);
    gb.fillStyle = '#b8b8b8'; gb.fillRect(x, 0, 5, 512);
    gr.fillStyle = '#909090'; gr.fillRect(x, 0, 5, 512);
  }
  // Heavy steel panel border frames (2x2 per 512 tile)
  for (let i = 0; i <= 512; i += 256) {
    g.fillStyle = '#262f37'; g.fillRect(0, i - 6, 512, 12); g.fillRect(i - 6, 0, 12, 512);
    g.fillStyle = 'rgba(200,220,235,.15)'; g.fillRect(0, i - 6, 512, 2);
    gb.fillStyle = '#f0f0f0'; gb.fillRect(0, i - 6, 512, 12); gb.fillRect(i - 6, 0, 12, 512);
  }
  // Rust flecks & glossy wet puddles on bars
  for (let i = 0; i < 24; i++) {
    const px = rng() * 512, py = rng() * 512, pr = 18 + rng() * 44;
    const rg = g.createRadialGradient(px, py, 2, px, py, pr);
    rg.addColorStop(0, 'rgba(95,46,20,.26)'); rg.addColorStop(1, 'rgba(95,46,20,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 18; i++) {
    const px = rng() * 512, py = rng() * 512, rad = 32 + rng() * 75;
    const rg = gr.createRadialGradient(px, py, 2, px, py, rad);
    rg.addColorStop(0, 'rgba(55,55,55,.45)'); rg.addColorStop(1, 'rgba(55,55,55,0)');
    gr.fillStyle = rg; gr.beginPath(); gr.arc(px, py, rad, 0, Math.PI * 2); gr.fill();
  }

  return {
    map: makeTex(c, true, repX, repY),
    bumpMap: makeTex(b, false, repX, repY),
    roughnessMap: makeTex(r, false, repX, repY),
  };
}

// Dark satin-sealed poured concrete floor for Main Lab Hub (matching concept art!)
function makeHubFloorSet(repX = 5, repY = 6) {
  const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = 512;
  const g = c.getContext('2d'), gb = b.getContext('2d'), gr = r.getContext('2d');
  const rng = mulberry32(523);

  g.fillStyle = '#171d22'; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#888888'; gr.fillRect(0, 0, 512, 512);

  // Soft organic concrete mottling & damp sheen (zero hard-edged circles!)
  for (let i = 0; i < 55; i++) {
    const x = rng() * 512, y = rng() * 512, rad = 40 + rng() * 110;
    const grd = g.createRadialGradient(x, y, 2, x, y, rad);
    grd.addColorStop(0, rng() > .5 ? 'rgba(48,62,72,.12)' : 'rgba(6,10,14,.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    const rgrd = gr.createRadialGradient(x, y, 2, x, y, rad);
    rgrd.addColorStop(0, rng() > .5 ? 'rgba(72,72,72,.28)' : 'rgba(165,165,165,.22)');
    rgrd.addColorStop(1, 'rgba(136,136,136,0)');
    gr.fillStyle = rgrd; gr.beginPath(); gr.arc(x, y, rad, 0, Math.PI * 2); gr.fill();
  }
  for (let i = 0; i < 3800; i++) {
    const x = rng() * 512, y = rng() * 512;
    g.fillStyle = rng() > .5 ? 'rgba(200,220,235,.024)' : 'rgba(6,10,14,.048)';
    g.fillRect(x, y, 2 + rng() * 4, 2 + rng() * 4);
  }
  // Expansion joint lines
  g.strokeStyle = 'rgba(8,12,16,.58)'; g.lineWidth = 3;
  gb.strokeStyle = '#303030'; gb.lineWidth = 4;
  for (const p of [0, 256]) {
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke();
    gb.beginPath(); gb.moveTo(p, 0); gb.lineTo(p, 512); gb.stroke();
    gb.beginPath(); gb.moveTo(0, p); gb.lineTo(512, p); gb.stroke();
  }
  return {
    map: makeTex(c, true, repX, repY),
    bumpMap: makeTex(b, false, repX, repY),
    roughnessMap: makeTex(r, false, repX, repY),
  };
}

function makeScreenTex(variant = 0) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 300;
  const g = c.getContext('2d');
  g.fillStyle = '#06101a'; g.fillRect(0, 0, 512, 300);
  g.strokeStyle = 'rgba(56,190,220,.14)'; g.lineWidth = 1;
  for (let x = 24; x < 500; x += 28) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x, 276); g.stroke(); }
  for (let y = 24; y < 280; y += 28) { g.beginPath(); g.moveTo(22, y); g.lineTo(490, y); g.stroke(); }
  const cols = ['#32c8ee', '#3cd88c', '#e6bd3c', '#9d62e8', '#4294e8', '#46d8b4'];
  const bars = variant === 0 ? 14 : 20;
  const maxW = variant === 0 ? 250 : 440;
  for (let i = 0; i < bars; i++) {
    const h = 38 + Math.abs(Math.sin(i * 1.15 + variant * 2.1)) * 155;
    const x = 34 + i * (maxW / bars);
    g.fillStyle = cols[i % cols.length];
    g.fillRect(x, 258 - h, (maxW / bars) * .68, h);
  }
  const waves = [['#42e0bc', .9, 130], ['#a866f0', 1.4, 155], ['#ecc642', .65, 175]];
  for (const [col, freq, base] of waves) {
    g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
    const x0 = variant === 0 ? 305 : 34, x1 = 480;
    for (let x = x0; x <= x1; x += 6) {
      const y = base + Math.sin((x - x0) * .045 * freq + variant) * 34 + Math.cos((x - x0) * .02) * 18;
      if (x === x0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.strokeStyle = '#2da8be'; g.lineWidth = 4; g.strokeRect(8, 8, 496, 284);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeExitSignTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#092a1c'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#48dc8c'; g.lineWidth = 7; g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#ffd648'; g.beginPath(); g.arc(72, 64, 24, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffd648'; g.lineWidth = 5;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(72 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); g.lineTo(72 + Math.cos(a) * 40, 64 + Math.sin(a) * 40); g.stroke(); }
  g.fillStyle = '#48dc8c';
  g.beginPath(); g.moveTo(182, 24); g.lineTo(216, 64); g.lineTo(195, 64); g.lineTo(195, 102); g.lineTo(169, 102); g.lineTo(169, 64); g.lineTo(148, 64); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeStationBadgeTex(emoji, bg) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(12,20,28,.86)'; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
  g.strokeStyle = bg; g.lineWidth = 7; g.stroke();
  g.font = '58px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeHazardStripeTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'), rng = mulberry32(611);
  g.fillStyle = '#14171a'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#c99418';
  for (let i = -64; i < 280; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 48, 64); g.lineTo(i + 32, 64); g.closePath(); g.fill();
  }
  for (let i = 0; i < 320; i++) {
    g.fillStyle = rng() > .4 ? 'rgba(12,14,16,.28)' : 'rgba(92,46,18,.22)';
    g.fillRect(rng() * 256, rng() * 64, 2 + rng() * 7, 2 + rng() * 5);
  }
  return makeTex(c, true, 4, 1);
}

function makeBioSignTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), rng = mulberry32(701);
  g.fillStyle = '#c49216'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#14171a'; g.lineWidth = 14; g.strokeRect(10, 10, 236, 236);
  g.strokeStyle = '#14171a'; g.lineWidth = 16;
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 - Math.PI / 2;
    g.beginPath(); g.arc(128 + Math.cos(a) * 34, 134 + Math.sin(a) * 34, 38, 0, Math.PI * 2); g.stroke();
  }
  g.fillStyle = '#c49216'; g.beginPath(); g.arc(128, 134, 26, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#14171a'; g.lineWidth = 8; g.beginPath(); g.arc(128, 134, 18, 0, Math.PI * 2); g.stroke();
  // Weathering scuffs & corner bolts
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rng() > .5 ? 'rgba(20,16,12,.16)' : 'rgba(95,45,18,.18)';
    g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 8, 2 + rng() * 6);
  }
  for (const [bx2, by2] of [[28, 28], [228, 28], [28, 228], [228, 228]]) {
    g.fillStyle = '#2a3036'; g.beginPath(); g.arc(bx2, by2, 7, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makePadlockTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0c1620'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#3cb8d4'; g.lineWidth = 6; g.strokeRect(8, 8, 112, 112);
  g.strokeStyle = '#e6b838'; g.lineWidth = 10; g.lineCap = 'round';
  g.beginPath(); g.arc(64, 48, 22, Math.PI, 0); g.stroke();
  g.fillStyle = '#e6b838'; g.fillRect(36, 48, 56, 48);
  g.fillStyle = '#0c1620'; g.beginPath(); g.arc(64, 70, 8, 0, Math.PI * 2); g.fill();
  g.fillRect(60, 70, 8, 16);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeTempReadoutTex(temp = '-80°C', accent = '#58e8ff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#07121a'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#2b404e'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
  g.fillStyle = accent; g.font = 'bold 54px monospace';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(temp, 128, 58);
  g.fillStyle = 'rgba(130,220,245,.65)'; g.font = 'bold 18px monospace';
  g.fillText('CRYO SEALED', 128, 102);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeGaugeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2228'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#c8c4b4'; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a3238'; g.lineWidth = 7; g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 1.2 + i * (Math.PI * 1.4 / 11);
    g.strokeStyle = i >= 9 ? '#a82820' : '#22262a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36);
    g.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.stroke();
  }
  g.strokeStyle = '#a82820'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(64, 64); g.lineTo(94, 42); g.stroke();
  g.fillStyle = '#1c2024'; g.beginPath(); g.arc(64, 64, 7, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makePlaqueTex(title, sub, accent = '#d4a028') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#182026'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(5, 5, 246, 86);
  g.fillStyle = accent; g.font = 'bold 34px monospace';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, 128, 38);
  g.fillStyle = '#a8b8c4'; g.font = 'bold 17px monospace'; g.fillText(sub, 128, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeMistTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  grd.addColorStop(0, 'rgba(185,220,238,.42)');
  grd.addColorStop(.45, 'rgba(150,195,220,.18)');
  grd.addColorStop(1, 'rgba(120,170,200,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeShadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 18, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,.78)'); grd.addColorStop(.7, 'rgba(0,0,0,.42)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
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

  const labFog = new THREE.FogExp2(0x090e13, 0.022);
  const labBg = new THREE.Color(0x090e13);

  // ---------- build the stocked underground wet-metal bunker facility ----------
  const root = new THREE.Group();
  root.name = 'underground-lab';
  root.position.set(LAB_X, LAB_Y, LAB_Z);
  root.visible = false;
  scene.add(root);

  const labSolids = []; // { x0, x1, z0, z1 } in lab-local coords
  function addSolidBox(cx, cz, w, d) {
    labSolids.push({ x0: cx - w / 2 - .45, x1: cx + w / 2 + .45, z0: cz - d / 2 - .45, z1: cz + d / 2 + .45 });
  }

  const wallSet = makeWetMetalSet(4, 1);
  const hubWallSet = makeConcreteWallSet(6, 1.5);
  const grateSet = makeGrateFloorSet(6, 7);
  const hubFloorSet = makeHubFloorSet(5, 6);
  const ceilTex = makeConcreteTex('#1e2428', 22, true); ceilTex.repeat.set(6, 6);
  const hazardTex = makeHazardStripeTex();
  const bioSignMap = makeBioSignTex();
  const padlockMap = makePadlockTex();
  const gaugeMap = makeGaugeTex();
  const shadowMap = makeShadowTex();
  const mistMap = makeMistTex();
  const tempMap80 = makeTempReadoutTex('-80°C', '#5ce8ff');
  const tempMap196 = makeTempReadoutTex('-196°C', '#4ef0b8');

  const MAT = {
    wall: new THREE.MeshStandardMaterial({ map: wallSet.map, bumpMap: wallSet.bumpMap, bumpScale: .045, roughnessMap: wallSet.roughnessMap, roughness: .72, metalness: .68 }),
    hubWall: new THREE.MeshStandardMaterial({ map: hubWallSet.map, bumpMap: hubWallSet.bumpMap, bumpScale: .05, roughnessMap: hubWallSet.roughnessMap, roughness: .88, metalness: .16 }),
    floor: new THREE.MeshStandardMaterial({ map: grateSet.map, bumpMap: grateSet.bumpMap, bumpScale: .048, roughnessMap: grateSet.roughnessMap, roughness: .88, metalness: .44 }),
    hubFloor: new THREE.MeshStandardMaterial({ map: hubFloorSet.map, bumpMap: hubFloorSet.bumpMap, bumpScale: .028, roughnessMap: hubFloorSet.roughnessMap, roughness: .82, metalness: .14 }),
    ceil: new THREE.MeshStandardMaterial({ map: ceilTex, roughness: .92, metalness: .18 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: .42, metalness: .82 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: .48, metalness: .84 }),
    steelRust: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: .68, metalness: .55 }),
    galvanized: new THREE.MeshStandardMaterial({ color: 0x626e78, roughness: .36, metalness: .86 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xaab6c0, roughness: .18, metalness: .94 }),
    hazard: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: .62, metalness: .22 }),
    wetPuddle: new THREE.MeshStandardMaterial({ color: 0x0c1c26, roughness: .06, metalness: .92, transparent: true, opacity: .48 }),
    steam: new THREE.MeshStandardMaterial({ color: 0x9ab8ca, transparent: true, opacity: .09, depthWrite: false }),
    amberLight: new THREE.MeshStandardMaterial({ color: 0xffc060, emissive: 0xff8c1a, emissiveIntensity: 2.2 }),
    redBlink: new THREE.MeshStandardMaterial({ color: 0xff3a3a, emissive: 0xff1e1e, emissiveIntensity: 2.4 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x4ef0e8, emissive: 0x1ec8cc, emissiveIntensity: 1.8 }),
    emeraldGlow: new THREE.MeshStandardMaterial({ color: 0x40f0a0, emissive: 0x1cd47c, emissiveIntensity: 1.6 }),
    freezerBody: new THREE.MeshStandardMaterial({ color: 0x48545e, roughness: .38, metalness: .76 }),
    freezerDoor: new THREE.MeshStandardMaterial({ color: 0x5c6a74, roughness: .34, metalness: .72 }),
    freezerFrost: new THREE.MeshStandardMaterial({ color: 0x8ad8f0, emissive: 0x38a8d8, emissiveIntensity: .65, roughness: .22, transparent: true, opacity: .78 }),
    benchTop: new THREE.MeshStandardMaterial({ color: 0x2c343c, roughness: .34, metalness: .32 }),
    benchBody: new THREE.MeshStandardMaterial({ color: 0x3a434b, roughness: .52, metalness: .55 }),
    cabFrame: new THREE.MeshStandardMaterial({ color: 0x2e373f, roughness: .46, metalness: .68 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x8ce8ff, roughness: .08, metalness: .15, transparent: true, opacity: .28 }),
    cabGlow: new THREE.MeshStandardMaterial({ color: 0x36c8c4, emissive: 0x1ca8a8, emissiveIntensity: .95 }),
    lightStrip: new THREE.MeshStandardMaterial({ color: 0xe6f8ff, emissive: 0xc8eeff, emissiveIntensity: 1.85 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x283036, roughness: .44, metalness: .84 }),
    pipeRust: new THREE.MeshStandardMaterial({ color: 0x5b3b2a, roughness: .62, metalness: .58 }),
    valveRed: new THREE.MeshStandardMaterial({ color: 0x8e261e, roughness: .44, metalness: .62 }),
    valveBrass: new THREE.MeshStandardMaterial({ color: 0x886c36, roughness: .38, metalness: .78 }),
    microBody: new THREE.MeshStandardMaterial({ color: 0xc8d0d4, roughness: .34, metalness: .28 }),
    microDark: new THREE.MeshStandardMaterial({ color: 0x161b20, roughness: .42, metalness: .68 }),
    tray: new THREE.MeshStandardMaterial({ color: 0x626c74, roughness: .38, metalness: .62 }),
    petri: new THREE.MeshStandardMaterial({ color: 0xc8f0ff, roughness: .12, transparent: true, opacity: .5 }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xffdf9a, emissive: 0xffc65a, emissiveIntensity: 1.85 }),
    sporeJar: new THREE.MeshStandardMaterial({ color: 0x34f09e, emissive: 0x18d87e, emissiveIntensity: 1.55, roughness: .15, metalness: .06, transparent: true, opacity: .9 }),
    sporeAmber: new THREE.MeshStandardMaterial({ color: 0xf8b438, emissive: 0xe68418, emissiveIntensity: 1.45, roughness: .15, metalness: .06, transparent: true, opacity: .9 }),
    contactShadow: new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: .62, depthWrite: false }),
  };

  const LIQ_COLORS = [0x9d4edd, 0x22d3ee, 0x38d97c, 0xffd43b, 0xff7b42, 0x4dabf7];
  const LIQ_MATS = LIQ_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .62, roughness: .18, metalness: .05 }));

  function bx(w, h, d, m, x, y, z, parent = root) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); parent.add(o); return o;
  }
  function cyl(rt, rb, h, seg, m, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o;
  }
  function addContactShadow(cx, cz, w, d) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w + .7, d + .7), MAT.contactShadow);
    p.rotation.x = -Math.PI / 2; p.position.set(cx, .012, cz); root.add(p);
  }

  // ---------- wet-metal bunker facility state & architectural builders ----------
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

  function addRoomBox(x0, x1, z0, z1, floorMat = MAT.floor) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    bx(w + .4, .3, d + .4, floorMat, cx, -.15, cz);
    bx(w + .4, .3, d + .4, MAT.ceil, cx, ROOM_H + .15, cz);
  }
  function wallX(x, z0, z1, m = MAT.wall) {
    const d = z1 - z0, cz = (z0 + z1) / 2;
    bx(.4, ROOM_H, d, m, x, ROOM_H / 2, cz);
    // Steel floor baseboard curb
    bx(.5, .22, d, MAT.steelDark, x, .11, cz);
  }
  function wallZ(z, x0, x1, m = MAT.wall) {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    bx(w, ROOM_H, .4, m, cx, ROOM_H / 2, z);
    bx(w, .22, .5, MAT.steelDark, cx, .11, z);
  }

  // Heavy I-beam structural arch rib framing corridors & vaults
  function addArchRib(x0, x1, z) {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    bx(.32, ROOM_H, .36, MAT.steelDark, x0 + .16, ROOM_H / 2, z);
    bx(.32, ROOM_H, .36, MAT.steelDark, x1 - .16, ROOM_H / 2, z);
    bx(w, .38, .38, MAT.steelDark, cx, ROOM_H - .19, z);
    // Chamfered steel gussets at top corners
    for (const [sx, rot] of [[x0 + .42, Math.PI / 4], [x1 - .42, -Math.PI / 4]]) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(.65, .26, .28), MAT.steel);
      g.position.set(sx, ROOM_H - .52, z); g.rotation.z = rot; root.add(g);
    }
  }

  // 3D spoked cast-iron valve handwheel (Sonnenberg / unsplash-pipes style)
  function makeValveWheel(radius = .28, mat = MAT.valveRed) {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * .13, 8, 18), mat);
    g.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * .24, radius * .26, .12, 10), MAT.steelDark);
    hub.rotation.x = Math.PI / 2; g.add(hub);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(radius * .075, radius * .075, radius * 1.9, 6), mat);
      sp.rotation.z = i * Math.PI / 2; g.add(sp);
    }
    // Bolted stem flange behind wheel
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(radius * .16, radius * .2, .22, 8), MAT.steelRust);
    stem.rotation.x = Math.PI / 2; stem.position.z = -.12; g.add(stem);
    return g;
  }

  // Dense industrial pipe manifold + vertical risers + valve row along a wall (side: +1 faces +X, -1 faces -X)
  function addCorridorPipeBank(wx, side, z0, z1, withValves = true) {
    const len = z1 - z0, cz = (z0 + z1) / 2;
    const ox = wx + side * .28;
    // Main horizontal manifold + lower secondary pipe
    cyl(.13, .13, len, 10, MAT.pipe, ox, 1.18, cz, Math.PI / 2, 0, 0);
    cyl(.065, .065, len, 8, MAT.pipeRust, ox - side * .04, .58, cz, Math.PI / 2, 0, 0);
    // Riveted nameplate rail above valves
    bx(.06, .18, len, MAT.galvanized, wx + side * .12, 2.05, cz);
    // Overhead galvanized HVAC duct + hanger straps
    cyl(.2, .2, len, 12, MAT.galvanized, ox + side * .12, ROOM_H - .46, cz, Math.PI / 2, 0, 0);
    // Cable tray & bundle
    bx(.18, .05, len, MAT.steelDark, ox + side * .06, ROOM_H - .92, cz);
    cyl(.035, .035, len, 6, MAT.steelDark, ox + side * .04, ROOM_H - .87, cz, Math.PI / 2, 0, 0);

    const step = 1.65;
    let idx = 0;
    for (let z = z0 + .9; z <= z1 - .7; z += step) {
      // Bolted pipe flange collar
      cyl(.17, .17, .08, 10, MAT.steelRust, ox, 1.18, z, Math.PI / 2, 0, 0);
      // Duct band & ceiling hanger
      cyl(.22, .22, .07, 12, MAT.steelDark, ox + side * .12, ROOM_H - .46, z, Math.PI / 2, 0, 0);
      bx(.04, .35, .06, MAT.steel, ox + side * .12, ROOM_H - .18, z);
      // Vertical riser pipe branching upward
      cyl(.075, .075, ROOM_H - 1.55, 8, idx % 2 ? MAT.pipe : MAT.pipeRust, ox - side * .04, 1.18 + (ROOM_H - 1.55) / 2, z);
      // Spoked valve wheel protruding into corridor
      if (withValves) {
        const vw = makeValveWheel(idx % 3 === 0 ? .27 : .22, idx % 3 === 0 ? MAT.valveRed : (idx % 3 === 1 ? MAT.galvanized : MAT.valveBrass));
        vw.position.set(ox + side * .22, 1.52, z);
        vw.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.add(vw);
      }
      // Small dark plaque on nameplate rail
      bx(.03, .13, .28, MAT.steelDark, wx + side * .15, 2.05, z);
      if (idx % 2 === 1) {
        const gm = new THREE.Mesh(new THREE.CircleGeometry(.14, 14), new THREE.MeshBasicMaterial({ map: gaugeMap }));
        gm.position.set(wx + side * .16, 2.52, z);
        gm.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.add(gm);
      }
      idx++;
    }
    dripDrops.push({ x: ox + side * .18, z: cz, phase: Math.abs(wx + cz) % 7, mesh: null });
  }

  // Overhead pipe bundle for vaults & rooms
  function addPipes(cx, cz, lenX, lenZ) {
    if (lenX > .5) {
      cyl(.09, .09, lenX, 8, MAT.pipe, cx, ROOM_H - .32, cz, 0, 0, Math.PI / 2);
      cyl(.06, .06, lenX, 8, MAT.pipeRust, cx, ROOM_H - .48, cz + .22, 0, 0, Math.PI / 2);
    }
    if (lenZ > .5) {
      cyl(.11, .11, lenZ, 10, MAT.galvanized, cx + .55, ROOM_H - .38, cz, Math.PI / 2, 0, 0);
    }
    const vw = makeValveWheel(.22, MAT.valveRed);
    vw.position.set(cx - lenX * .18, ROOM_H - .56, cz);
    root.add(vw);
    dripDrops.push({ x: cx - lenX * .18, z: cz + .25, phase: (Math.abs(cx) + Math.abs(cz)) % 8, mesh: null });
  }

  // Caged industrial bulkhead wall sconce
  function addWallSconce(x, y, z, rotY, glowMat = MAT.amberLight) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; root.add(g);
    bx(.28, .44, .12, MAT.steelDark, 0, 0, .06, g);
    cyl(.09, .09, .26, 10, glowMat, 0, 0, .18, 0, 0, 0, g);
    // Protective steel cage rings
    for (const cy of [-.12, 0, .12]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.11, .016, 6, 12), MAT.steelDark);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, cy, .18); g.add(ring);
    }
  }

  // Subtle organic dark wet puddle (not a bright blue disc!)
  function addWetPuddle(x, z, sx = 1.4, sz = .75) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 20), MAT.wetPuddle);
    p.rotation.x = -Math.PI / 2; p.position.set(x, .018, z); p.scale.set(sx, sz, 1); root.add(p);
    const p2 = new THREE.Mesh(new THREE.CircleGeometry(1, 16), MAT.wetPuddle);
    p2.rotation.x = -Math.PI / 2; p2.position.set(x + sx * .35, .019, z + sz * .25); p2.scale.set(sx * .55, sz * .5, 1); root.add(p2);
  }
  function addFloorArrow(x, z, rotY, col = 0x4ef0a8) {
    const g = new THREE.Group(); g.position.set(x, .028, z); g.rotation.y = rotY; root.add(g);
    const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .68, depthWrite: false });
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(.28, .92), m); shaft.rotation.x = -Math.PI / 2; shaft.position.z = .28; g.add(shaft);
    const head = new THREE.Mesh(new THREE.CircleGeometry(.36, 3), m); head.rotation.x = -Math.PI / 2; head.rotation.z = Math.PI; head.position.z = -.24; g.add(head);
    floorArrows.push(g);
  }
  function addSteam(x, z) {
    const mat = new THREE.SpriteMaterial({ map: mistMap, transparent: true, opacity: .28, depthWrite: false });
    const s = new THREE.Sprite(mat);
    s.position.set(x, 1.1, z); s.scale.set(1.9, 1.5, 1); root.add(s); steamPuffs.push(s);
  }
  function addBeaconRing(x, z, col = 0xff9a3c) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.68, .92, 28),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .78, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, .032, z); root.add(ring);
    return ring;
  }

  // Detailed industrial Cryo-Freezer (no more blank white cubes!)
  function makeCryoFreezer(x, z, rotY = 0, tempMap = tempMap80) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    // Dark steel plinth base + main insulated cabinet
    bx(1.88, .18, 1.04, MAT.steelDark, 0, .09, 0, g);
    bx(1.84, 2.38, .98, MAT.freezerBody, 0, 1.37, 0, g);
    // Top compressor hood with louvered vent slats
    bx(1.86, .34, 1.0, MAT.steelDark, 0, 2.72, 0, g);
    for (let i = 0; i < 4; i++) {
      bx(1.52, .035, .06, MAT.galvanized, 0, 2.61 + i * .065, .51, g);
    }
    // Insulated cryo pipe rising from compressor into ceiling
    cyl(.065, .065, ROOM_H - 2.9, 8, MAT.galvanized, -.45, 2.9 + (ROOM_H - 2.9) / 2, -.15, 0, 0, 0, g);
    cyl(.045, .045, ROOM_H - 2.9, 8, MAT.pipeRust, .45, 2.9 + (ROOM_H - 2.9) / 2, -.15, 0, 0, 0, g);
    // Twin split insulated doors with recessed dark gasket seam
    bx(.86, 2.18, .09, MAT.freezerDoor, -.45, 1.38, .51, g);
    bx(.86, 2.18, .09, MAT.freezerDoor,  .45, 1.38, .51, g);
    bx(.05, 2.22, .11, MAT.steelDark, 0, 1.38, .52, g); // vertical center seal
    // Horizontal frost rim & kickplate at bottom
    bx(1.76, .16, .06, MAT.steelDark, 0, .26, .54, g);
    bx(1.72, .06, .04, MAT.freezerFrost, 0, .37, .55, g);
    // Heavy chrome vertical latch handles
    for (const hx of [-.12, .12]) {
      bx(.045, .58, .09, MAT.chrome, hx, 1.38, .59, g);
      bx(.07, .07, .08, MAT.steelDark, hx, 1.66, .56, g);
      bx(.07, .07, .08, MAT.steelDark, hx, 1.1, .56, g);
    }
    // Side hinges
    for (const hy of [.55, 1.38, 2.18]) {
      bx(.08, .12, .08, MAT.steelDark, -.9, hy, .52, g);
      bx(.08, .12, .08, MAT.steelDark,  .9, hy, .52, g);
    }
    // Narrow frosted glass viewport slits showing cold interior glow
    bx(.22, .95, .04, MAT.steelDark, -.52, 1.52, .56, g);
    bx(.16, .88, .03, MAT.freezerFrost, -.52, 1.52, .575, g);
    // Digital temperature display bezel
    bx(.54, .28, .06, MAT.steelDark, .45, 2.08, .56, g);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(.46, .22), new THREE.MeshBasicMaterial({ map: tempMap }));
    disp.position.set(.45, 2.08, .595); g.add(disp);
    // Small hazard strip along bottom edge
    bx(1.78, .1, .03, MAT.hazard, 0, .14, .54, g);

    const isRot = Math.abs(Math.sin(rotY)) > .5;
    addSolidBox(x, z, isRot ? 1.15 : 1.95, isRot ? 1.95 : 1.15);
    addContactShadow(x, z, isRot ? 1.2 : 2.0, isRot ? 2.0 : 1.2);
    return g;
  }

  // Detailed sealed glowing specimen jar (outer glass + inner liquid + spore core + machined aluminum crimp lid)
  function addSealedJar(parent, x, y, z, amber = false, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale);
    // Inner glowing specimen fluid
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(.078, .084, .25, 10), amber ? MAT.sporeAmber : MAT.sporeJar);
    liq.position.y = .15; g.add(liq);
    // Outer thick glass shell
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(.096, .102, .34, 12), MAT.glass);
    gl.position.y = .18; g.add(gl);
    // Rubber gasket ring + machined aluminum crimp lid
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(.098, .098, .035, 10), MAT.steelDark);
    seal.position.y = .355; g.add(seal);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(.104, .104, .055, 10), MAT.chrome);
    lid.position.y = .395; g.add(lid);
    parent.add(g);
  }

  // Full heavy steel specimen rack (3 shelves, corner posts, under-shelf LED bar, sealed glowing jars)
  function addSpecimenRack(x, z, rotY = 0, cols = 6) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    const w = cols * .44 + .36;
    // 4 heavy corner angle-iron posts
    for (const px of [-w / 2 + .05, w / 2 - .05]) for (const pz of [-.24, .24]) {
      bx(.07, 2.55, .07, MAT.steelDark, px, 1.275, pz, g);
    }
    // Top cap + back X-brace
    bx(w, .08, .54, MAT.steel, 0, 2.52, 0, g);
    bx(w, .14, .54, MAT.steelDark, 0, .07, 0, g);
    for (const sy of [.78, 1.44, 2.08]) {
      bx(w, .06, .52, MAT.steel, 0, sy, 0, g);
      bx(w - .14, .025, .04, MAT.emeraldGlow, 0, sy - .04, -.16, g);
      for (let i = 0; i < cols; i++) {
        const jx = -(cols - 1) * .21 + i * .42;
        addSealedJar(g, jx, sy + .03, .02, (i + Math.round(sy * 3)) % 3 === 0, 1.0);
      }
    }
    const isRot = Math.abs(Math.sin(rotY)) > .5;
    addSolidBox(x, z, isRot ? .7 : w, isRot ? w : .7);
    addContactShadow(x, z, isRot ? .75 : w, isRot ? w : .75);
    return g;
  }

  // Thick heavy sliding vault door with fixed bulkhead frame, overhead track, bolts & locking wheel
  function makeSlidingVaultDoor(cx, cz, rotY = 0, code = 'VAULT-A', slideDir = 1) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = rotY; root.add(g);

    // Fixed outer bulkhead frame & overhead steel track (stays put when leaf slides!)
    bx(.55, 4.35, .68, MAT.steelDark, -2.05, 2.175, 0, g);
    bx(.55, 4.35, .68, MAT.steelDark,  2.05, 2.175, 0, g);
    bx(4.8, .55, .72, MAT.steelDark, 0, 4.18, 0, g);
    bx(7.2, .22, .36, MAT.steel, 1.4, 3.92, .22, g); // overhead slide rail
    // Wall-mounted status strobe cage + plaque on fixed frame
    bx(.36, .56, .22, MAT.steelDark, 2.15, 2.95, .36, g);
    const blink = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .22, 10), MAT.redBlink.clone());
    blink.position.set(2.15, 2.98, .44); g.add(blink); blinkLights.push(blink);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .42), new THREE.MeshBasicMaterial({ map: makePlaqueTex(code, 'SEALED SAMPLES') }));
    plaque.position.set(0, 4.18, .38); g.add(plaque);

    // Heavy sliding door leaf (0.46m thick multi-layered armor slab!)
    const leaf = new THREE.Group(); g.add(leaf);
    bx(3.65, 3.88, .42, MAT.steelDark, 0, 1.94, 0, leaf);
    bx(3.25, 3.46, .48, MAT.steel, 0, 1.92, .04, leaf);
    // Deep recessed inner armor panels
    bx(2.55, 1.28, .22, MAT.steelDark, 0, 2.66, .2, leaf);
    bx(2.55, 1.28, .22, MAT.steelDark, 0, 1.18, .2, leaf);
    // Structural horizontal & vertical reinforcement ribs
    bx(3.35, .22, .54, MAT.steelRust, 0, 1.92, .05, leaf);
    bx(.22, 3.55, .52, MAT.steelRust, 0, 1.92, .05, leaf);
    // 3D perimeter bolts
    for (let bx2 = -1.48; bx2 <= 1.5; bx2 += .49) {
      bx(.09, .09, .08, MAT.galvanized, bx2, 3.56, .29, leaf);
      bx(.09, .09, .08, MAT.galvanized, bx2, .34, .29, leaf);
    }
    for (let by2 = .75; by2 <= 3.2; by2 += .6) {
      bx(.09, .09, .08, MAT.galvanized, -1.5, by2, .29, leaf);
      bx(.09, .09, .08, MAT.galvanized,  1.5, by2, .29, leaf);
    }
    // Overhead roller carriages riding on track
    for (const rx of [-1.25, 1.25]) bx(.36, .34, .32, MAT.steelRust, rx, 3.88, .2, leaf);
    // Heavy central spoked locking wheel
    const wheel = makeValveWheel(.42, MAT.galvanized);
    wheel.position.set(0, 1.92, .38); leaf.add(wheel);
    // Weathered hazard kickplate + top trim
    bx(3.45, .22, .06, MAT.hazard, 0, .2, .29, leaf);
    // Padlock & Biohazard stencil signs
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(.58, .58), new THREE.MeshBasicMaterial({ map: padlockMap }));
    pad.position.set(-.92, 2.66, .33); leaf.add(pad);
    const bio = new THREE.Mesh(new THREE.PlaneGeometry(.58, .58), new THREE.MeshBasicMaterial({ map: bioSignMap }));
    bio.position.set(.92, 2.66, .33); leaf.add(bio);

    g.userData.leaf = leaf;
    g.userData.openX = 0;
    g.userData.slideDir = slideDir;
    return g;
  }

  // ---------- MAIN LAB HUB (board-formed damp concrete + dark wet concrete floor) ----------
  addRoomBox(-ROOM_W / 2, ROOM_W / 2, -14.5, 11.5, MAT.hubFloor);
  wallX(-ROOM_W / 2 - .2, -14.5, 11.5, MAT.hubWall);
  wallX( ROOM_W / 2 + .2, -14.5, 11.5, MAT.hubWall);
  wallZ(11.5, -ROOM_W / 2, -2.4, MAT.hubWall);
  wallZ(11.5, 2.4, ROOM_W / 2, MAT.hubWall);
  bx(4.8, 1.4, .4, MAT.hubWall, 0, ROOM_H - .7, 11.5);
  // Back bulkhead wall segments: west hall [-10.6,-4.2], blast [-3.7,0.5], east hall [4.2,10.6]
  wallZ(-14.5, -ROOM_W / 2 - .2, -10.6, MAT.hubWall);
  wallZ(-14.5, -4.2, -3.7, MAT.hubWall);
  wallZ(-14.5, 0.5, 4.2, MAT.hubWall);
  wallZ(-14.5, 10.6, ROOM_W / 2 + .2, MAT.hubWall);
  bx(6.4, 1.0, .44, MAT.hubWall, -7.4, ROOM_H - .5, -14.5);
  bx(6.4, 1.0, .44, MAT.hubWall,  7.4, ROOM_H - .5, -14.5);
  bx(4.2, 1.0, .44, MAT.hubWall, -1.6, ROOM_H - .5, -14.5);
  // Weathered hazard base trim along hub back & front walls
  bx(ROOM_W - 1, .16, .08, MAT.hazard, 0, .28, -14.25);
  bx(8.6, .16, .08, MAT.hazard, -6.7, .28, 11.25);
  bx(8.6, .16, .08, MAT.hazard,  6.7, .28, 11.25);
  // Sector plaques over east & west corridor entrances
  const pEast = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .52), new THREE.MeshBasicMaterial({ map: makePlaqueTex('EAST WING', 'VAULT A SAMPLES', '#f0a438') }));
  pEast.position.set(7.4, 4.65, -14.24); root.add(pEast);
  const pWest = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .52), new THREE.MeshBasicMaterial({ map: makePlaqueTex('WEST WING', 'DECON + ARCHIVE B', '#4ed0f0') }));
  pWest.position.set(-7.4, 4.65, -14.24); root.add(pWest);

  addWetPuddle(-6.5, 7.5, 1.6, .7);
  addWetPuddle(7.2, -8.5, 1.3, .8);
  addWetPuddle(0.5, -6.0, 1.1, .6);
  addSteam(-9.5, 8.5);
  addSteam(9.2, -11.5);

  // ---------- EAST CORRIDOR -> Vault A (Sonnenberg pipe/valve gallery!) ----------
  const hallCX = (HALL_X0 + HALL_X1) / 2, hallCZ = (HALL_Z0 + HALL_Z1) / 2;
  addRoomBox(HALL_X0, HALL_X1, HALL_Z0, HALL_Z1, MAT.floor);
  wallX(HALL_X0 - .2, HALL_Z0, HALL_Z1, MAT.wall);
  wallX(HALL_X1 + .2, HALL_Z0, HALL_Z1, MAT.wall);
  addArchRib(HALL_X0, HALL_X1, -15.4);
  addArchRib(HALL_X0, HALL_X1, -18.8);
  addArchRib(HALL_X0, HALL_X1, -22.2);
  addCorridorPipeBank(HALL_X0, +1, HALL_Z0 + .6, HALL_Z1 - .5, true);
  addCorridorPipeBank(HALL_X1, -1, HALL_Z0 + .6, HALL_Z1 - .5, false);
  addWallSconce(HALL_X1 - .1, 2.75, -17.0, -Math.PI / 2, MAT.amberLight);
  addWallSconce(HALL_X1 - .1, 2.75, -20.8, -Math.PI / 2, MAT.amberLight);
  addWetPuddle(hallCX, -19.5, 1.3, .6);
  addFloorArrow(hallCX, -16.5, Math.PI, 0xff9a3c);
  addFloorArrow(7.4, -12.5, Math.PI, 0xff9a3c);

  // ---------- WEST CORRIDOR -> Vault B + Decon ----------
  const whCX = (WH_X0 + WH_X1) / 2, whCZ = (WH_Z0 + WH_Z1) / 2;
  addRoomBox(WH_X0, WH_X1, WH_Z0, WH_Z1, MAT.floor);
  wallX(WH_X0 - .2, WH_Z0, WH_Z1, MAT.wall);
  wallX(WH_X1 + .2, WH_Z0, WH_Z1, MAT.wall);
  addArchRib(WH_X0, WH_X1, -15.4);
  addArchRib(WH_X0, WH_X1, -18.8);
  addArchRib(WH_X0, WH_X1, -22.2);
  addCorridorPipeBank(WH_X0, +1, WH_Z0 + .6, WH_Z1 - .5, true);
  addCorridorPipeBank(WH_X1, -1, WH_Z0 + .6, WH_Z1 - .5, false);
  addWallSconce(WH_X1 - .1, 2.75, -17.0, -Math.PI / 2, MAT.amberLight);
  addWallSconce(WH_X1 - .1, 2.75, -20.8, -Math.PI / 2, MAT.cyanGlow);
  addWetPuddle(whCX, -19.0, 1.4, .6);
  addSteam(whCX - 1.5, -17.5);
  addFloorArrow(whCX, -16.2, Math.PI, 0x58e6ff);
  addFloorArrow(-7.4, -12.5, Math.PI, 0x58e6ff);

  // ---------- DECON WASH STATION (stainless industrial shower bay + open archway into Vault B) ----------
  addRoomBox(DE_X0, DE_X1, DE_Z0, DE_Z1, MAT.floor);
  wallX(DE_X0 - .2, DE_Z0, DE_Z1, MAT.wall);
  // Partial bulkhead on west side only — keeps center walkway open into Vault B Archive!
  wallZ(DE_Z0 - .2, DE_X0, -10.4, MAT.wall);
  addArchRib(DE_X0, -4.2, -28.4);
  // Stainless drainage curb & grated wash sump
  bx(3.8, .12, 3.2, MAT.steelDark, -11.9, .06, -26.2);
  bx(3.5, .06, 2.9, MAT.floor, -11.9, .12, -26.2);
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0x7ce4ff, transparent: true, opacity: .16, depthWrite: false });
  for (const sx of [-13.0, -11.8, -10.6]) {
    dripDrops.push({ x: sx, z: -26.2, phase: Math.abs(sx) * .7, mesh: null });
    cyl(.06, .34, 2.8, 10, sprayMat, sx, 1.6, -26.2);
  }
  bx(3.8, .14, .08, MAT.hazard, -11.9, .16, -24.55);
  // Overhead stainless shower manifold + 3 industrial shower rose nozzles
  cyl(.06, .06, 3.4, 8, MAT.galvanized, -11.8, 3.45, -26.2, 0, 0, Math.PI / 2);
  for (const sx of [-13.0, -11.8, -10.6]) {
    cyl(.035, .035, .36, 8, MAT.chrome, sx, 3.25, -26.2);
    cyl(.08, .16, .12, 10, MAT.chrome, sx, 3.05, -26.2); // shower rose cone
    // Vertical wall supply pipe on back decon wall
    cyl(.04, .04, 3.2, 8, MAT.pipe, sx, 1.75, -28.15);
  }
  // Translucent vinyl splash curtain strips along front of shower bay
  bx(3.6, .05, .05, MAT.chrome, -11.8, 3.02, -24.85);
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x56a8c8, roughness: .22, metalness: .1, transparent: true, opacity: .24 });
  for (let i = 0; i < 6; i++) {
    bx(.48, 2.45, .03, curtainMat, -13.2 + i * .56, 1.78, -24.85);
  }
  // Emergency eyewash pedestal + DECON wall sign + valve wheel
  cyl(.05, .06, 1.05, 8, MAT.valveRed, -13.4, .52, -25.2);
  cyl(.24, .14, .12, 12, MAT.chrome, -13.4, 1.08, -25.2);
  const deconSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .48), new THREE.MeshBasicMaterial({ map: makePlaqueTex('WASH BAY', 'DECON SHOWER', '#58d8ff') }));
  deconSign.position.set(-12.2, 3.35, -28.35); root.add(deconSign);
  const deconWheel = makeValveWheel(.22, MAT.valveRed);
  deconWheel.position.set(-13.7, 1.5, -26.4); deconWheel.rotation.y = Math.PI / 2; root.add(deconWheel);
  addWallSconce(-13.75, 2.75, -26.2, Math.PI / 2, MAT.cyanGlow);
  addWetPuddle(-10.5, -26.0, 2.0, 1.0);
  addSteam(-11.5, -26.3);

  // ---------- VAULT A (Easy Open — unobstructed central aisle to glowing spore racks!) ----------
  const vaCX = (VA_X0 + VA_X1) / 2, vaCZ = (VA_Z0 + VA_Z1) / 2;
  addRoomBox(VA_X0, VA_X1, VA_Z0, VA_Z1, MAT.floor);
  wallX(VA_X0 - .2, VA_Z0, VA_Z1, MAT.wall);
  wallX(VA_X1 + .2, VA_Z0, VA_Z1, MAT.wall);
  wallZ(VA_Z0 - .2, VA_X0, VA_X1, MAT.wall);
  wallZ(VA_Z1, VA_X0, hallCX - 1.85, MAT.wall);
  wallZ(VA_Z1, hallCX + 1.85, VA_X1, MAT.wall);
  bx(4.0, ROOM_H - 4.05, .44, MAT.wall, hallCX, 4.05 + (ROOM_H - 4.05) / 2, VA_Z1);
  addArchRib(VA_X0, VA_X1, -28.0);
  addArchRib(VA_X0, VA_X1, -32.2);
  vaultADoor = makeSlidingVaultDoor(hallCX, VA_Z1 - .05, 0, 'VAULT A-01', +1);
  vaultBeaconA = addBeaconRing(hallCX, -23.2, 0xff9a3c);

  // Twin glowing specimen racks along the north back wall (hero sightline when door opens!)
  addSpecimenRack(vaCX - 2.1, VA_Z0 + .75, 0, 6);
  addSpecimenRack(vaCX + 2.1, VA_Z0 + .75, 0, 6);
  // Cryo-freezers tucked cleanly along west & east walls (NEVER blocking the entrance or camera!)
  makeCryoFreezer(VA_X0 + .95, vaCZ - 1.6, Math.PI / 2, tempMap80);
  makeCryoFreezer(VA_X0 + .95, vaCZ + 1.4, Math.PI / 2, tempMap196);
  makeCryoFreezer(VA_X1 - .95, vaCZ - 1.6, -Math.PI / 2, tempMap80);
  addCorridorPipeBank(VA_X1, -1, vaCZ + .2, VA_Z1 - .6, true);
  const bioA = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioA.position.set(vaCX, 3.65, VA_Z0 + .22); root.add(bioA);
  addWallSconce(VA_X0 + .15, 2.85, vaCZ, Math.PI / 2, MAT.emeraldGlow);
  addWallSconce(VA_X1 - .15, 2.85, vaCZ, -Math.PI / 2, MAT.emeraldGlow);
  addPipes(vaCX, vaCZ, 8, 8);
  addWetPuddle(vaCX, vaCZ - 1, 1.5, .7);
  addSteam(VA_X0 + 1.8, vaCZ - 1.5);

  // ---------- VAULT B (Picture Lock — Top-Secret Archive with Master Specimen Pedestal) ----------
  const vbCX = (VB_X0 + VB_X1) / 2, vbCZ = (VB_Z0 + VB_Z1) / 2;
  addRoomBox(VB_X0, VB_X1, VB_Z0, VB_Z1, MAT.floor);
  wallX(VB_X0 - .2, VB_Z0, DE_Z0, MAT.wall);
  wallX(VB_X1 + .2, VB_Z0, VB_Z1, MAT.wall);
  wallZ(VB_Z0 - .2, VB_X0, VB_X1, MAT.wall);
  wallZ(VB_Z1, VB_X0, whCX - 1.85, MAT.wall);
  wallZ(VB_Z1, whCX + 1.85, VB_X1, MAT.wall);
  bx(4.0, ROOM_H - 4.05, .44, MAT.wall, whCX, 4.05 + (ROOM_H - 4.05) / 2, VB_Z1);
  addArchRib(VB_X0, VB_X1, -32.2);
  addArchRib(VB_X0, VB_X1, -36.5);
  vaultBDoor = makeSlidingVaultDoor(whCX, VB_Z1 - .05, 0, 'ARCHIVE B-02', -1);
  vaultBeaconB = addBeaconRing(whCX, -23.2, 0x58e6ff);
  // Wall picture-lock console beside Vault B door
  bx(.18, 1.15, .72, MAT.steelDark, WH_X1 - .48, 1.52, -23.5);
  bx(.12, .86, .52, MAT.cyanGlow, WH_X1 - .4, 1.52, -23.5);

  // Specimen racks along north & east walls
  addSpecimenRack(vbCX - 2.2, VB_Z0 + .75, 0, 6);
  addSpecimenRack(vbCX + 2.2, VB_Z0 + .75, 0, 6);
  addSpecimenRack(VB_X1 - .75, -34.2, -Math.PI / 2, 5);
  // Cryo-freezers along west archive wall (clear of decon!)
  makeCryoFreezer(VB_X0 + .95, -32.2, Math.PI / 2, tempMap196);
  makeCryoFreezer(VB_X0 + .95, -35.6, Math.PI / 2, tempMap80);

  // Hero centerpiece: Heavy octagonal containment pedestal with glowing Master Spore Jar
  const pedX = vbCX, pedZ = -33.6;
  cyl(.95, 1.08, .22, 8, MAT.steelDark, pedX, .11, pedZ);
  cyl(.76, .84, .78, 8, MAT.steel, pedX, .61, pedZ);
  cyl(.88, .88, .1, 8, MAT.galvanized, pedX, 1.03, pedZ);
  const bigLiq = new THREE.Mesh(new THREE.CylinderGeometry(.24, .27, .58, 14), MAT.sporeJar);
  bigLiq.position.set(pedX, 1.42, pedZ); root.add(bigLiq);
  const bigGlass = new THREE.Mesh(new THREE.CylinderGeometry(.32, .34, .78, 16), MAT.glass);
  bigGlass.position.set(pedX, 1.48, pedZ); root.add(bigGlass);
  cyl(.36, .36, .1, 14, MAT.chrome, pedX, 1.9, pedZ);
  // 4 protective steel cage struts around master jar
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    cyl(.03, .03, .92, 6, MAT.steelDark, pedX + Math.cos(a) * .42, 1.52, pedZ + Math.sin(a) * .42);
  }
  cyl(.44, .44, .06, 8, MAT.steelDark, pedX, 1.98, pedZ);
  addSolidBox(pedX, pedZ, 1.65, 1.65);
  addContactShadow(pedX, pedZ, 2.0, 2.0);
  const bioB = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioB.position.set(vbCX, 3.65, VB_Z0 + .22); root.add(bioB);
  addWallSconce(VB_X1 - .15, 2.85, -34.0, -Math.PI / 2, MAT.cyanGlow);
  addPipes(vbCX, -34.0, 9, 9);
  addWetPuddle(vbCX + 1.8, -31.5, 1.4, .8);
  addSteam(VB_X0 + 1.8, -34.0);

  // ---------- VAULT C (Cold Sample Storage behind monumental Hub Blast Door!) ----------
  const vcCX = (VC_X0 + VC_X1) / 2, vcCZ = (VC_Z0 + VC_Z1) / 2;
  addRoomBox(VC_X0, VC_X1, VC_Z0, VC_Z1, MAT.floor);
  wallX(VC_X0 - .2, VC_Z0, VC_Z1, MAT.wall);
  wallX(VC_X1 + .2, VC_Z0, VC_Z1, MAT.wall);
  wallZ(VC_Z0 - .2, VC_X0, VC_X1, MAT.wall);
  wallZ(-22.5, VC_X0, -3.7, MAT.wall);
  wallZ(-22.5, 0.5, VC_X1, MAT.wall);
  // Blast tunnel connecting Hub to Cold Storage
  addRoomBox(-3.7, 0.5, -22.5, -14.5, MAT.floor);
  wallX(-3.9, -22.5, -14.5, MAT.wall);
  wallX( 0.7, -22.5, -14.5, MAT.wall);
  addArchRib(-3.7, 0.5, -16.8);
  addArchRib(-3.7, 0.5, -20.4);
  addCorridorPipeBank(-3.7, +1, -22.0, -15.0, true);
  addWallSconce(0.5, 2.75, -18.5, -Math.PI / 2, MAT.amberLight);
  addPipes(-1.6, -18.5, 2, 6);
  addFloorArrow(-1.6, -16.0, Math.PI, 0xffd84a);

  // Monumental Chamfered Bunker Blast Door (underground-lab.jpg + missile-bunker.jpg!)
  const doorG = new THREE.Group(); doorG.position.set(-1.6, 0, -14.22); root.add(doorG);
  // Fixed thick concrete/steel surround & chamfered corners
  bx(.65, 4.45, .75, MAT.steelDark, -2.35, 2.225, 0, doorG);
  bx(.65, 4.45, .75, MAT.steelDark,  2.35, 2.225, 0, doorG);
  bx(5.35, .62, .78, MAT.steelDark, 0, 4.25, 0, doorG);
  for (const [cx2, rot] of [[-1.85, Math.PI / 4], [1.85, -Math.PI / 4]]) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(.95, .42, .8), MAT.steelDark);
    ch.position.set(cx2, 3.75, 0); ch.rotation.z = rot; doorG.add(ch);
  }
  bx(.56, .84, .24, MAT.steelDark, 2.82, 1.88, .12, doorG);
  const blastBlink = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .22, 10), MAT.redBlink.clone());
  blastBlink.position.set(2.82, 2.12, .26); doorG.add(blastBlink); blinkLights.push(blastBlink);
  const blastPlaque = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .52), new THREE.MeshBasicMaterial({ map: makePlaqueTex('CRYO VAULT C', 'BLAST DOOR — COLD STORAGE', '#ffd84a') }));
  blastPlaque.position.set(0, 4.25, .42); doorG.add(blastPlaque);

  const blastLeaf = new THREE.Group(); doorG.add(blastLeaf);
  bx(4.15, 3.98, .48, MAT.steelDark, 0, 1.99, 0, blastLeaf);
  bx(3.75, 3.58, .54, MAT.steel, 0, 1.96, .04, blastLeaf);
  // Twin deeply recessed blast armor bays
  bx(1.38, 2.75, .24, MAT.steelDark, -.88, 1.96, .24, blastLeaf);
  bx(1.38, 2.75, .24, MAT.steelDark,  .88, 1.96, .24, blastLeaf);
  // Central vertical locking bar + heavy spoked blast wheel
  bx(.26, 3.55, .6, MAT.steelRust, 0, 1.96, .06, blastLeaf);
  const blastWheel = makeValveWheel(.48, MAT.galvanized);
  blastWheel.position.set(0, 1.96, .42); blastLeaf.add(blastWheel);
  // Massive hinge/bolt blocks along door perimeter
  for (const bx2 of [-1.62, 1.62]) for (const by2 of [.65, 1.96, 3.28]) {
    bx(.34, .34, .18, MAT.steelRust, bx2, by2, .3, blastLeaf);
    bx(.12, .12, .22, MAT.galvanized, bx2, by2, .32, blastLeaf);
  }
  bx(3.95, .22, .08, MAT.hazard, 0, .2, .32, blastLeaf);
  vaultCDoor = doorG; doorG.userData.leaf = blastLeaf; doorG.userData.openX = 0;
  vaultBeaconC = addBeaconRing(-1.6, -13.5, 0xffd84a);

  // Cold Sample Storage interior: 3 detailed Cryo-Freezers facing south + twin specimen racks
  addArchRib(VC_X0, VC_X1, -26.5);
  addArchRib(VC_X0, VC_X1, -30.5);
  makeCryoFreezer(vcCX - 2.1, VC_Z0 + .95, 0, tempMap80);
  makeCryoFreezer(vcCX,       VC_Z0 + .95, 0, tempMap196);
  makeCryoFreezer(vcCX + 2.1, VC_Z0 + .95, 0, tempMap80);
  addSpecimenRack(VC_X0 + .68, -26.8, Math.PI / 2, 5);
  addSpecimenRack(VC_X1 - .68, -26.8, -Math.PI / 2, 5);
  const bioC = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioC.position.set(vcCX, 3.85, VC_Z0 + .22); root.add(bioC);
  addWallSconce(VC_X0 + .15, 2.85, vcCZ - 2.0, Math.PI / 2, MAT.cyanGlow);
  addWallSconce(VC_X1 - .15, 2.85, vcCZ - 2.0, -Math.PI / 2, MAT.cyanGlow);
  addPipes(vcCX, vcCZ, 8, 8);
  addWetPuddle(vcCX, vcCZ, 1.4, .7);
  addSteam(vcCX + 2.6, vcCZ - 2.0);
  addSteam(vcCX - 2.6, vcCZ - 2.0);

  // ---------- HUB STRUCTURAL PILASTERS, OVERHEAD CONDUITS & DRIPS ----------
  for (const z of [-10, -4, 2, 8]) {
    bx(.55, ROOM_H, .55, MAT.steelDark, -ROOM_W / 2 + .25, ROOM_H / 2, z);
    bx(.55, ROOM_H, .55, MAT.steelDark,  ROOM_W / 2 - .25, ROOM_H / 2, z);
    bx(ROOM_W - .5, .28, .32, MAT.steelDark, 0, ROOM_H - .14, z);
  }
  for (const x of [-7.5, -2.5, 2.5, 7.5]) {
    cyl(.09, .09, ROOM_D - 1, 8, MAT.pipe, x, ROOM_H - .32, -1.5, Math.PI / 2, 0, 0);
  }
  for (const x of [-9.4, 9.4]) {
    cyl(.24, .24, ROOM_D - 1.5, 12, MAT.galvanized, x, ROOM_H - .52, -1.5, Math.PI / 2, 0, 0);
    for (const z of [-10, -4, 2, 8]) cyl(.27, .27, .08, 12, MAT.steelDark, x, ROOM_H - .52, z, Math.PI / 2, 0, 0);
  }
  for (const z of [-11, -5, 1, 7]) {
    cyl(.1, .1, ROOM_W - 1, 8, MAT.galvanized, 0, ROOM_H - .46, z, 0, 0, Math.PI / 2);
  }
  for (const d of dripDrops) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(.038, 6, 6), new THREE.MeshBasicMaterial({ color: 0x7ab8d8, transparent: true, opacity: .65 }));
    drop.position.set(d.x, ROOM_H - .5, d.z); root.add(drop); d.mesh = drop;
  }

  // ---------- MOODY INDUSTRIAL LIGHTING (real contrast: warm amber pools + cool cyan accents!) ----------
  const lightCoords = [
    [-5.5, -9], [0, -9], [5.5, -9], [-5.5, -2], [0, -2], [5.5, -2], [-5.5, 5], [5.5, 5],
    [hallCX, -18.5], [whCX, -18.5], [vaCX, vaCZ], [vbCX, -34.0], [vcCX, vcCZ], [-11.5, -26.2],
  ];
  for (const [lx, lz] of lightCoords) {
    bx(2.2, .12, .42, MAT.steelDark, lx, ROOM_H - .09, lz);
    bx(1.96, .05, .22, MAT.lightStrip, lx, ROOM_H - .16, lz);
  }
  // Caged amber corner sconces in Hub
  for (const [lx, lz, rot] of [[-11.25, 9.5, Math.PI / 2], [11.25, 9.5, -Math.PI / 2], [-11.25, -13.0, Math.PI / 2], [11.25, -13.0, -Math.PI / 2]]) {
    addWallSconce(lx, 3.1, lz, rot, MAT.amberLight);
  }

  const labHemi = new THREE.HemisphereLight(0x6c8ca4, 0x0c1116, 0.30);
  root.add(labHemi);
  const labDir = new THREE.DirectionalLight(0x90b4cc, 0.24);
  labDir.position.set(5, 9, 6);
  root.add(labDir);

  for (const [lx, lz, col, intensity, dist, decay] of [
    // Hub clinical bench pools (controlled intensity so floor & walls keep shadow depth!)
    [-4.8,  3.2, 0xc4e8f8, 5.5, 13, 1.8],
    [-4.8, -4.4, 0xd8eef8, 5.2, 13, 1.8],
    [ 4.8, -0.5, 0xcce4f8, 5.2, 13, 1.8],
    // Warm amber accent pools near back bunker bulkhead & corridors
    [-1.6, -12.5, 0xffa448, 3.8, 10, 1.9],
    [hallCX, -17.2, 0xffa042, 4.4, 9.5, 1.9],
    [hallCX, -21.8, 0xffa84c, 3.6, 8.5, 2.0],
    [whCX,   -17.2, 0xffa042, 4.4, 9.5, 1.9],
    [whCX,   -21.8, 0x58c8f0, 3.8, 8.5, 2.0],
    // Vault A: moody emerald-cyan specimen glow
    [vaCX, VA_Z0 + 1.6, 0x2ce898, 4.6, 9.5, 1.9],
    [vaCX, vaCZ, 0x4ad8c4, 3.4, 11, 1.9],
    [vaCX, vaCZ + 2.5, 0xffa64a, 2.8,  9, 2.0],
    // Vault B: cool archival cyan + emerald master pedestal uplight
    [vbCX, -33.6, 0x3ef0a8, 5.2, 11, 1.8],
    [vbCX, -37.8, 0x4eb8ff, 4.6, 11, 1.8],
    // Decon Wash Station: cool mist cyan
    [-11.2, -26.2, 0x58d4f8, 4.8, 9.5, 1.9],
    // Vault C Cold Storage: icy cyan cryo-glow + amber blast tunnel rim
    [-1.6, -18.5, 0xffa244, 3.8, 9.0, 2.0],
    [vcCX, vcCZ - 1.5, 0x62d0ff, 5.8, 12.5, 1.8],
  ]) {
    const pl = new THREE.PointLight(col, intensity, dist, decay);
    pl.position.set(lx, ROOM_H - .85, lz);
    root.add(pl);
  }

  // Entry / Exit Stairwell at front wall (z = +11.5 going up to open warm sunlight!)
  const stairG = new THREE.Group(); stairG.position.set(0, 0, 11.5); root.add(stairG);
  bx(.4, 4.4, 5.4, MAT.hubWall, -2.15, 2.2, 2.7, stairG); // left stairwell wall
  bx(.4, 4.4, 5.4, MAT.hubWall,  2.15, 2.2, 2.7, stairG); // right stairwell wall
  bx(4.6, .35, 5.4, MAT.ceil, 0, 4.35, 2.7, stairG);      // stairwell ceiling
  bx(.26, 4.2, .35, MAT.steelDark, -1.96, 2.1, .05, stairG);
  bx(.26, 4.2, .35, MAT.steelDark,  1.96, 2.1, .05, stairG);
  for (let i = 0; i < 10; i++) {
    bx(3.7, .26, .48, MAT.steel, 0, .13 + i * .26, .45 + i * .44, stairG);
    bx(3.66, .04, .06, MAT.hazard, 0, .27 + i * .26, .23 + i * .44, stairG);
  }
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 5.0, 8), MAT.galvanized);
    rail.rotation.x = Math.PI / 2 - .52; rail.position.set(sx * 1.78, 2.05, 2.35); stairG.add(rail);
    for (const sz of [0.6, 2.2, 3.8]) {
      cyl(.03, .03, 1.0, 6, MAT.steelDark, sx * 1.78, .65 + (sz - .4) * .55, sz, 0, 0, 0, stairG);
    }
  }
  bx(3.9, 3.5, .14, MAT.warmGlow, 0, 2.9, 5.1, stairG);
  const exitLight = new THREE.PointLight(0xffcf70, 5.8, 11, 1.9);
  exitLight.position.set(0, 3.5, 2.8); stairG.add(exitLight);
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
    bx(2.8, .16, .75, MAT.steelDark, 0, .08, 0, g);
    bx(.12, 2.6, .75, MAT.cabFrame, -1.34, 1.3, 0, g);
    bx(.12, 2.6, .75, MAT.cabFrame,  1.34, 1.3, 0, g);
    bx(2.52, 2.32, .05, MAT.cabGlow, 0, 1.32, -.24, g);
    for (let s = 0; s < 3; s++) {
      const sy = .55 + s * .72;
      bx(2.55, .06, .62, MAT.steel, 0, sy, .04, g);
      for (let b = 0; b < 6; b++) {
        const m = LIQ_MATS[(b + s * 2) % LIQ_MATS.length];
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .28, 8), m);
        jar.position.set(-1.0 + b * .4, sy + .17, .1); g.add(jar);
      }
    }
    bx(2.6, 2.3, .04, MAT.glass, 0, 1.35, .36, g);
    addSolidBox(x, z, rotY ? .85 : 2.8, rotY ? 2.8 : .85);
    addContactShadow(x, z, rotY ? .9 : 2.8, rotY ? 2.8 : .9);
  }
  buildCabinet(-ROOM_W / 2 + .55, -6.5, Math.PI / 2);
  buildCabinet(-ROOM_W / 2 + .55, -10.5, Math.PI / 2);
  buildCabinet( ROOM_W / 2 - .55,  4.8, -Math.PI / 2);
  buildCabinet( ROOM_W / 2 - .55, -8.5, -Math.PI / 2);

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
    bx(.66, .04, .18, MAT.steel, 0, .02, 0, g);
    bx(.66, .03, .16, MAT.steel, 0, .18, 0, g);
    bx(.04, .2, .16, MAT.steelDark, -.31, .1, 0, g);
    bx(.04, .2, .16, MAT.steelDark,  .31, .1, 0, g);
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
    bx(.32, .05, .32, MAT.microDark, 0, .26, .04, g);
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
    bx(w - .22, .12, d - .22, MAT.steelDark, 0, .06, 0, g); // recessed dark kickplate
    bx(w - .14, .76, d - .14, MAT.benchBody, 0, .50, 0, g);
    bx(w, .1, d, MAT.benchTop, 0, .93, 0, g);
    // Steel edge trim
    bx(w + .02, .03, d + .02, MAT.galvanized, 0, .88, 0, g);
    const drawers = Math.max(2, Math.floor(w / 1.1));
    for (let i = 0; i < drawers; i++) {
      const dx = -w / 2 + .55 + i * ((w - 1.1) / Math.max(1, drawers - 1));
      bx(.44, .045, .05, MAT.chrome, dx, .68, d / 2 - .05, g);
      bx(.44, .045, .05, MAT.chrome, dx, .38, d / 2 - .05, g);
    }
    addSolidBox(cx, cz, w, d);
    addContactShadow(cx, cz, w, d);
    return g;
  }

  // ---------- 5 stocked lab benches ----------
  const bScope = makeBench(-4.8, 3.2, 4.4, 1.8);
  addMicroscope(bScope, -1.0, .98, .1, .35);
  addPetriTray(bScope, .2, .98, .2, .05);
  addPetriTray(bScope, 1.3, .98, -.15, -.1);
  addFlask(bScope, -1.75, .98, -.25, 0, 1.3);
  addFlask(bScope, -1.45, .98, .45, 1, 1.15);
  addTestTubeRack(bScope, .65, .98, -.5, .1);
  addBeaker(bScope, 1.75, .98, .4, 3, 1.1);

  const bSoil = makeBench(-4.8, -4.4, 4.4, 1.8);
  const mach = new THREE.Group(); mach.position.set(0, .98, -.05); bSoil.add(mach);
  bx(1.35, .95, .95, MAT.steel, 0, .475, 0, mach);
  bx(1.15, .62, .12, MAT.steelDark, 0, .52, .45, mach);
  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(.24, .04, 10, 24), MAT.cabGlow);
  scanRing.position.set(0, .52, .52); mach.add(scanRing);
  addFlask(mach, 0, .28, .48, 2, .85);
  addFlask(bSoil, -1.5, .98, .2, 2, 1.35);
  addFlask(bSoil, -1.1, .98, -.3, 3, 1.1);
  addPetriTray(bSoil, 1.35, .98, .15, 0);
  addTestTubeRack(bSoil, -1.5, .98, -.45, -.2);
  addBeaker(bSoil, 1.8, .98, -.35, 1, 1.0);

  const bMix = makeBench(4.8, -.5, 4.4, 1.8);
  addBeaker(bMix, -1.5, .98, .2, 0, 1.45);
  addBeaker(bMix, -.85, .98, .25, 1, 1.45);
  addBeaker(bMix,  .85, .98, .25, 3, 1.45);
  addBeaker(bMix,  1.5, .98, .2, 2, 1.45);
  const centerFlask = addFlask(bMix, 0, .98, .15, 1, 1.85);
  addTestTubeRack(bMix, -1.2, .98, -.45, .15);
  addTestTubeRack(bMix,  1.2, .98, -.45, -.15);
  addMicroscope(bMix, 1.75, .98, -.3, -.5);

  const bBack = makeBench(-6.4, -10.5, 4.2, 1.6);
  addMicroscope(bBack, -1.3, .98, 0, .2);
  addPetriTray(bBack, -.1, .98, .1, 0);
  addTestTubeRack(bBack, 1.1, .98, -.2, 0);
  addFlask(bBack, 1.65, .98, .2, 4, 1.25);
  addFlask(bBack, 1.3, .98, .35, 0, 1.05);
  addBeaker(bBack, -1.7, .98, .35, 5, 1.1);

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
      new THREE.RingGeometry(.85, 1.1, 28),
      new THREE.MeshBasicMaterial({ color: st.col, transparent: true, opacity: .74, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.x, .032, st.z);
    root.add(ring);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStationBadgeTex(st.emoji, '#' + st.col.toString(16).padStart(6, '0')), transparent: true, depthWrite: false }));
    badge.scale.set(.92, .92, 1);
    badge.position.set(st.benchX, 2.48, st.benchZ);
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
    const dir = door.userData.slideDir || 1;
    const target = open ? 3.65 * dir : 0;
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
    renderer.toneMappingExposure = 0.96;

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
      s.position.y = 1.15 + Math.sin(t * 1.1 + s.position.x) * .22;
      s.material.opacity = .18 + Math.sin(t * 1.6 + s.position.z) * .07;
      const sc = 1.7 + .25 * Math.sin(t * .9 + s.position.x);
      s.scale.set(sc * 1.25, sc, 1);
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
