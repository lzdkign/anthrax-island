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

  // Deep dark non-reflective subfloor trench underneath
  g.fillStyle = '#020406'; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#0c0c0c'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#d4d4d4'; gr.fillRect(0, 0, 512, 512); // matte dark trench (no white glare!)

  // Dry industrial steel grating bars (roughness ~0.58-0.70)
  const cell = 32;
  for (let y = 0; y < 512; y += cell) {
    g.fillStyle = '#1d242a'; g.fillRect(0, y, 512, 6);
    g.fillStyle = 'rgba(170,192,208,.12)'; g.fillRect(0, y, 512, 1.5);
    gb.fillStyle = '#d4d4d4'; gb.fillRect(0, y, 512, 6);
    gr.fillStyle = '#9e9e9e'; gr.fillRect(0, y, 512, 6);
  }
  for (let x = 0; x < 512; x += cell) {
    g.fillStyle = '#171d22'; g.fillRect(x, 0, 5, 512);
    g.fillStyle = 'rgba(155,178,195,.10)'; g.fillRect(x, 0, 1.5, 512);
    gb.fillStyle = '#b8b8b8'; gb.fillRect(x, 0, 5, 512);
    gr.fillStyle = '#acacac'; gr.fillRect(x, 0, 5, 512);
  }
  // Heavy steel panel border frames (2x2 per 512 tile)
  for (let i = 0; i <= 512; i += 256) {
    g.fillStyle = '#232b32'; g.fillRect(0, i - 6, 512, 12); g.fillRect(i - 6, 0, 12, 512);
    g.fillStyle = 'rgba(180,200,215,.11)'; g.fillRect(0, i - 6, 512, 2);
    gb.fillStyle = '#f0f0f0'; gb.fillRect(0, i - 6, 512, 12); gb.fillRect(i - 6, 0, 12, 512);
    gr.fillStyle = '#969696'; gr.fillRect(0, i - 6, 512, 12); gr.fillRect(i - 6, 0, 12, 512);
  }
  // Subtle rust flecks & grime on grating bars (no puddles on grating!)
  for (let i = 0; i < 28; i++) {
    const px = rng() * 512, py = rng() * 512, pr = 14 + rng() * 36;
    const rg = g.createRadialGradient(px, py, 2, px, py, pr);
    rg.addColorStop(0, 'rgba(88,42,18,.28)'); rg.addColorStop(1, 'rgba(88,42,18,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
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


function makeBlastDoorSet() {
  const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = 512;
  const g = c.getContext('2d'), gb = b.getContext('2d'), gr = r.getContext('2d');
  const rng = mulberry32(911);

  g.fillStyle = '#31393d'; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#9a9a9a'; gr.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 90; i++) {
    const x = rng() * 512, y = rng() * 512, w = 24 + rng() * 90, h = 16 + rng() * 70;
    const v = 42 + Math.floor(rng() * 24);
    g.fillStyle = `rgba(${v},${v + 6},${v + 4},.24)`;
    g.fillRect(x, y, w, h);
    const rv = 120 + Math.floor(rng() * 65);
    gr.fillStyle = `rgba(${rv},${rv},${rv},.25)`;
    gr.fillRect(x, y, w, h);
  }
  g.strokeStyle = 'rgba(12,16,18,.65)'; g.lineWidth = 3;
  gb.strokeStyle = '#303030'; gb.lineWidth = 4;
  for (const y of [128, 256, 384]) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
    gb.beginPath(); gb.moveTo(0, y); gb.lineTo(512, y); gb.stroke();
  }
  for (let i = 0; i < 75; i++) {
    const px = rng() * 512, py = rng() * 512, rw = 5 + rng() * 26, rh = 4 + rng() * 18;
    g.fillStyle = rng() > .42 ? 'rgba(98,46,20,.65)' : 'rgba(24,28,32,.72)';
    g.beginPath(); g.ellipse(px, py, rw * .5, rh * .5, rng() * Math.PI, 0, Math.PI * 2); g.fill();
    gb.fillStyle = '#4a4a4a';
    gb.beginPath(); gb.ellipse(px, py, rw * .5, rh * .5, 0, 0, Math.PI * 2); gb.fill();
    gr.fillStyle = '#dcdcdc';
    gr.beginPath(); gr.ellipse(px, py, rw * .5, rh * .5, 0, 0, Math.PI * 2); gr.fill();
  }
  for (let i = 0; i < 36; i++) {
    const sx = (i < 12) ? (220 + rng() * 72) : (rng() * 512);
    const sy = (i < 12) ? (230 + rng() * 40) : (rng() * 260);
    const sh = 45 + rng() * 170, sw = 2 + rng() * 6;
    const rg = g.createLinearGradient(sx, sy, sx, sy + sh);
    rg.addColorStop(0, 'rgba(116,52,20,.58)');
    rg.addColorStop(.55, 'rgba(84,38,16,.28)');
    rg.addColorStop(1, 'rgba(84,38,16,0)');
    g.fillStyle = rg; g.fillRect(sx - sw / 2, sy, sw, sh);
  }
  const kg = g.createLinearGradient(0, 410, 0, 512);
  kg.addColorStop(0, 'rgba(18,15,12,0)');
  kg.addColorStop(1, 'rgba(14,11,8,.78)');
  g.fillStyle = kg; g.fillRect(0, 410, 512, 102);
  gr.fillStyle = '#e0e0e0'; gr.fillRect(0, 430, 512, 82);

  g.strokeStyle = 'rgba(195,210,220,.18)'; g.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    const x0 = rng() * 512, y0 = rng() * 512;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (rng() - .5) * 44, y0 + (rng() - .5) * 28); g.stroke();
  }
  return {
    map: makeTex(c, true, 1, 1),
    bumpMap: makeTex(b, false, 1, 1),
    roughnessMap: makeTex(r, false, 1, 1),
  };
}

function makeDiamondPlateTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#252c32'; g.fillRect(0, 0, 256, 256);
  for (let y = 8; y < 256; y += 24) {
    for (let x = 8; x < 256; x += 24) {
      g.save();
      g.translate(x, y);
      g.rotate(((x + y) / 24) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      g.fillStyle = '#4a5560'; g.fillRect(-7, -2.5, 14, 5);
      g.fillStyle = '#12161a'; g.fillRect(-7, 2, 14, 1.5);
      g.restore();
    }
  }
  g.fillStyle = '#9a7418'; g.fillRect(0, 212, 256, 44);
  g.fillStyle = '#15181c';
  for (let x = -44; x < 300; x += 32) {
    g.beginPath(); g.moveTo(x, 212); g.lineTo(x + 16, 212); g.lineTo(x + 4, 256); g.lineTo(x - 12, 256); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(20,18,16,.38)';
  for (let i = 0; i < 18; i++) g.fillRect((i * 47) % 240, 214 + (i * 11) % 36, 18, 6);
  return makeTex(c, true, 3, 1);
}

function makeEnamelSet(baseHex = '#48545e', seed = 701) {
  const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = 512;
  const g = c.getContext('2d'), gb = b.getContext('2d'), gr = r.getContext('2d');
  const rng = mulberry32(seed);
  g.fillStyle = baseHex; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 512);
  gr.fillStyle = '#6c6c6c'; gr.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 2) {
    const a = (rng() - .5) * .08;
    g.fillStyle = a > 0 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${(-a).toFixed(3)})`;
    g.fillRect(x, 0, 2, 512);
  }
  for (let i = 0; i < 45; i++) {
    const px = rng() * 512, py = rng() * 512, w = 8 + rng() * 34, h = 4 + rng() * 14;
    g.fillStyle = rng() > .5 ? 'rgba(20,26,30,.24)' : 'rgba(210,226,236,.12)';
    g.fillRect(px, py, w, h);
    gr.fillStyle = 'rgba(180,180,180,.35)';
    gr.fillRect(px, py, w, h);
  }
  const bg = g.createLinearGradient(0, 420, 0, 512);
  bg.addColorStop(0, 'rgba(15,18,22,0)'); bg.addColorStop(1, 'rgba(12,15,18,.52)');
  g.fillStyle = bg; g.fillRect(0, 420, 512, 92);
  return {
    map: makeTex(c, true, 1, 1),
    bumpMap: makeTex(b, false, 1, 1),
    roughnessMap: makeTex(r, false, 1, 1),
  };
}

function makeFrostViewportTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#102836'); bg.addColorStop(.5, '#1d4d66'); bg.addColorStop(1, '#123040');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 256);
  g.fillStyle = 'rgba(8,18,24,.72)';
  for (const sy of [64, 128, 192]) {
    g.fillRect(8, sy, 112, 6);
    for (let x = 18; x < 105; x += 22) g.fillRect(x, sy - 22, 12, 22);
  }
  const rg = g.createRadialGradient(64, 128, 18, 64, 128, 115);
  rg.addColorStop(0, 'rgba(190,235,250,.08)');
  rg.addColorStop(.68, 'rgba(185,232,248,.34)');
  rg.addColorStop(1, 'rgba(220,245,255,.78)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 256);
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.beginPath(); g.moveTo(14, 0); g.lineTo(42, 0); g.lineTo(0, 96); g.lineTo(0, 56); g.closePath(); g.fill();
  return makeTex(c, true, 1, 1);
}

function makePuddleTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(128, 128, 16, 128, 128, 118);
  rg.addColorStop(0, 'rgba(10,18,24,.74)');
  rg.addColorStop(.62, 'rgba(8,14,18,.58)');
  rg.addColorStop(.82, 'rgba(5,9,12,.38)');
  rg.addColorStop(1, 'rgba(5,9,12,0)');
  g.fillStyle = rg;
  g.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rad = 104 + Math.sin(a * 3) * 10 + Math.cos(a * 5 + 1.2) * 7;
    const px = 128 + Math.cos(a) * rad, py = 128 + Math.sin(a) * rad * .86;
    i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
  }
  g.closePath(); g.fill();
  const rf = g.createLinearGradient(72, 92, 184, 152);
  rf.addColorStop(0, 'rgba(150,205,230,0)');
  rf.addColorStop(.45, 'rgba(150,205,230,.15)');
  rf.addColorStop(.55, 'rgba(255,215,150,.11)');
  rf.addColorStop(1, 'rgba(150,205,230,0)');
  g.fillStyle = rf;
  g.beginPath(); g.ellipse(126, 122, 62, 18, -.28, 0, Math.PI * 2); g.fill();
  return makeTex(c, true, 1, 1);
}

function makeHatchSkyTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#5f87a8');
  bg.addColorStop(.42, '#9ab8cc');
  bg.addColorStop(.76, '#e2d7bd');
  bg.addColorStop(.93, '#f0d8a2');
  bg.addColorStop(1, '#4a5156');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  const sg = g.createRadialGradient(162, 172, 8, 162, 172, 110);
  sg.addColorStop(0, 'rgba(255,244,205,.72)');
  sg.addColorStop(.5, 'rgba(255,228,165,.26)');
  sg.addColorStop(1, 'rgba(255,228,165,0)');
  g.fillStyle = sg; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(245,248,252,.18)';
  g.beginPath(); g.ellipse(78, 72, 64, 16, -.08, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(185, 56, 52, 12, .06, 0, Math.PI * 2); g.fill();
  return makeTex(c, true, 1, 1);
}

function makeSunbeamTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const vg = g.createLinearGradient(0, 0, 0, 256);
  vg.addColorStop(0, 'rgba(255,232,175,.52)');
  vg.addColorStop(.45, 'rgba(255,224,160,.22)');
  vg.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = vg; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'destination-in';
  const hg = g.createLinearGradient(0, 0, 256, 0);
  hg.addColorStop(0, 'rgba(0,0,0,0)');
  hg.addColorStop(.25, 'rgba(0,0,0,1)');
  hg.addColorStop(.75, 'rgba(0,0,0,1)');
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg; g.fillRect(0, 0, 256, 256);
  return makeTex(c, true, 1, 1);
}

function makeWaterStreakTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const rng = mulberry32(319);
  for (let i = 0; i < 28; i++) {
    const x = 18 + rng() * 92;
    const y0 = rng() * 110;
    const h = 48 + rng() * 130;
    const lg = g.createLinearGradient(x, y0, x, y0 + h);
    lg.addColorStop(0, 'rgba(170,235,255,0)');
    lg.addColorStop(.3, 'rgba(185,240,255,.55)');
    lg.addColorStop(.75, 'rgba(150,225,250,.32)');
    lg.addColorStop(1, 'rgba(150,225,250,0)');
    g.fillStyle = lg;
    g.fillRect(x, y0, 1.5 + rng() * 1.5, h);
  }
  return makeTex(c, true, 1, 1);
}

function makeEyewashSignTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#156a3e'; g.fillRect(0, 0, 256, 192);
  g.strokeStyle = '#e4f0e8'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 176);
  g.fillStyle = '#e4f0e8';
  g.fillRect(46, 36, 18, 56); g.fillRect(27, 55, 56, 18);
  g.strokeStyle = '#e4f0e8'; g.lineWidth = 5;
  g.beginPath(); g.ellipse(168, 64, 42, 20, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#e4f0e8'; g.beginPath(); g.arc(168, 64, 9, 0, Math.PI * 2); g.fill();
  g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.fillStyle = '#eef6f0';
  g.fillText('EYEWASH', 128, 146);
  g.font = 'bold 14px monospace'; g.fillStyle = '#b4dfc4';
  g.fillText('EMERGENCY FLUSH', 128, 168);
  return makeTex(c, true, 1, 1);
}

function makeCabinetGlassTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(130,200,220,.08)'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(220,245,255,.16)';
  g.beginPath(); g.moveTo(28, 0); g.lineTo(74, 0); g.lineTo(0, 118); g.lineTo(0, 68); g.closePath(); g.fill();
  g.fillStyle = 'rgba(220,245,255,.09)';
  g.beginPath(); g.moveTo(148, 0); g.lineTo(174, 0); g.lineTo(42, 256); g.lineTo(16, 256); g.closePath(); g.fill();
  const bg = g.createLinearGradient(0, 210, 0, 256);
  bg.addColorStop(0, 'rgba(15,25,30,0)'); bg.addColorStop(1, 'rgba(15,25,30,.22)');
  g.fillStyle = bg; g.fillRect(0, 210, 256, 46);
  return makeTex(c, true, 1, 1);
}

function makePipeLabelTex(code = 'V-01', name = 'COOLANT') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#14191d'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#6e7c85'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 88);
  g.fillStyle = '#d4dee4'; g.font = 'bold 28px monospace'; g.textAlign = 'center';
  g.fillText(code, 128, 42);
  g.fillStyle = '#9aaab4'; g.font = 'bold 18px monospace';
  g.fillText(name, 128, 74);
  return makeTex(c, true, 1, 1);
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
  const blastSet = makeBlastDoorSet();
  const diamondTex = makeDiamondPlateTex();
  const enamel0 = makeEnamelSet('#46525c', 701);
  const enamel1 = makeEnamelSet('#384654', 709);
  const enamel2 = makeEnamelSet('#545a5c', 719);
  const frostViewMap = makeFrostViewportTex();
  const puddleMap = makePuddleTex();
  const hatchSkyMap = makeHatchSkyTex();
  const sunbeamMap = makeSunbeamTex();
  const waterStreakMap = makeWaterStreakTex();
  const eyewashSignMap = makeEyewashSignTex();
  const cabGlassMap = makeCabinetGlassTex();
  const pipeLabels = [
    makePipeLabelTex('V-01', 'COOLANT'),
    makePipeLabelTex('V-02', 'DECON H2O'),
    makePipeLabelTex('V-03', 'CRYO N2'),
    makePipeLabelTex('V-04', 'AIR RETURN'),
  ];

  const MAT = {
    wall: new THREE.MeshStandardMaterial({ map: wallSet.map, bumpMap: wallSet.bumpMap, bumpScale: .045, roughnessMap: wallSet.roughnessMap, roughness: .72, metalness: .68 }),
    hubWall: new THREE.MeshStandardMaterial({ map: hubWallSet.map, bumpMap: hubWallSet.bumpMap, bumpScale: .05, roughnessMap: hubWallSet.roughnessMap, roughness: .88, metalness: .16 }),
    floor: new THREE.MeshStandardMaterial({ map: grateSet.map, bumpMap: grateSet.bumpMap, bumpScale: .052, roughnessMap: grateSet.roughnessMap, roughness: .94, metalness: .36 }),
    hubFloor: new THREE.MeshStandardMaterial({ map: hubFloorSet.map, color: 0xbac4cc, bumpMap: hubFloorSet.bumpMap, bumpScale: .032, roughnessMap: hubFloorSet.roughnessMap, roughness: .92, metalness: .08 }),
    ceil: new THREE.MeshStandardMaterial({ map: ceilTex, roughness: .92, metalness: .18 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: .46, metalness: .78 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: .52, metalness: .82 }),
    steelRust: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: .72, metalness: .48 }),
    blastArmor: new THREE.MeshStandardMaterial({ map: blastSet.map, bumpMap: blastSet.bumpMap, bumpScale: .055, roughnessMap: blastSet.roughnessMap, roughness: .82, metalness: .62 }),
    blastRecess: new THREE.MeshStandardMaterial({ map: blastSet.map, color: 0x6c747a, bumpMap: blastSet.bumpMap, bumpScale: .04, roughness: .84, metalness: .64 }),
    diamondPlate: new THREE.MeshStandardMaterial({ map: diamondTex, roughness: .58, metalness: .68 }),
    galvanized: new THREE.MeshStandardMaterial({ color: 0x5c6872, roughness: .42, metalness: .82 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xaab6c0, roughness: .18, metalness: .94 }),
    hazard: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: .68, metalness: .18 }),
    wetPuddle: new THREE.MeshStandardMaterial({ map: puddleMap, color: 0x3a4852, roughness: .10, metalness: .22, transparent: true, opacity: .92, depthWrite: false }),
    steam: new THREE.MeshStandardMaterial({ color: 0x9ab8ca, transparent: true, opacity: .09, depthWrite: false }),
    amberLight: new THREE.MeshStandardMaterial({ color: 0xffc060, emissive: 0xff8c1a, emissiveIntensity: 2.2 }),
    redBlink: new THREE.MeshStandardMaterial({ color: 0xff3a3a, emissive: 0xff1e1e, emissiveIntensity: 2.4 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x4ef0e8, emissive: 0x1ec8cc, emissiveIntensity: 1.8 }),
    emeraldGlow: new THREE.MeshStandardMaterial({ color: 0x40f0a0, emissive: 0x1cd47c, emissiveIntensity: 1.6 }),
    rubberGasket: new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: .9, metalness: .06 }),
    freezerBody: new THREE.MeshStandardMaterial({ map: enamel0.map, bumpMap: enamel0.bumpMap, bumpScale: .02, roughnessMap: enamel0.roughnessMap, roughness: .55, metalness: .52 }),
    freezerBody1: new THREE.MeshStandardMaterial({ map: enamel1.map, bumpMap: enamel1.bumpMap, bumpScale: .02, roughnessMap: enamel1.roughnessMap, roughness: .52, metalness: .58 }),
    freezerBody2: new THREE.MeshStandardMaterial({ map: enamel2.map, bumpMap: enamel2.bumpMap, bumpScale: .022, roughnessMap: enamel2.roughnessMap, roughness: .60, metalness: .44 }),
    freezerDoor: new THREE.MeshStandardMaterial({ map: enamel0.map, color: 0xd4dde2, bumpMap: enamel0.bumpMap, bumpScale: .018, roughnessMap: enamel0.roughnessMap, roughness: .48, metalness: .56 }),
    freezerFrost: new THREE.MeshStandardMaterial({ color: 0xaadcf0, emissive: 0x2c7ea8, emissiveIntensity: .28, roughness: .48, transparent: true, opacity: .72 }),
    frostView: new THREE.MeshStandardMaterial({ map: frostViewMap, emissive: 0x1d5e7a, emissiveIntensity: .55, roughness: .24, metalness: .1 }),
    benchTop: new THREE.MeshStandardMaterial({ color: 0x2a323a, roughness: .38, metalness: .28 }),
    benchBody: new THREE.MeshStandardMaterial({ color: 0x363f47, roughness: .56, metalness: .50 }),
    cabFrame: new THREE.MeshStandardMaterial({ color: 0x283038, roughness: .50, metalness: .64 }),
    cabInterior: new THREE.MeshStandardMaterial({ color: 0x11171c, roughness: .88, metalness: .22 }),
    cabLed: new THREE.MeshStandardMaterial({ color: 0x1e8c92, emissive: 0x127880, emissiveIntensity: .85 }),
    cabGlass: new THREE.MeshStandardMaterial({ map: cabGlassMap, color: 0xcceeff, roughness: .08, metalness: .14, transparent: true, opacity: .65, depthWrite: false }),
    glass: new THREE.MeshStandardMaterial({ color: 0xd8f0f8, roughness: .08, metalness: .12, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }),
    cabGlow: new THREE.MeshStandardMaterial({ color: 0x229898, emissive: 0x14787c, emissiveIntensity: .55 }),
    lightStrip: new THREE.MeshStandardMaterial({ color: 0xe6f8ff, emissive: 0xc8eeff, emissiveIntensity: 1.65 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x262e34, roughness: .48, metalness: .80 }),
    pipeRust: new THREE.MeshStandardMaterial({ color: 0x563826, roughness: .68, metalness: .52 }),
    valveRed: new THREE.MeshStandardMaterial({ color: 0x6e241c, roughness: .62, metalness: .44 }),
    valveOxide: new THREE.MeshStandardMaterial({ color: 0x3f464c, roughness: .72, metalness: .62 }),
    valveBrass: new THREE.MeshStandardMaterial({ color: 0x6d582e, roughness: .54, metalness: .66 }),
    microBody: new THREE.MeshStandardMaterial({ color: 0xc0c8cc, roughness: .38, metalness: .24 }),
    microDark: new THREE.MeshStandardMaterial({ color: 0x161b20, roughness: .46, metalness: .66 }),
    tray: new THREE.MeshStandardMaterial({ color: 0x58626a, roughness: .42, metalness: .58 }),
    petri: new THREE.MeshStandardMaterial({ color: 0xc8e8f4, roughness: .10, transparent: true, opacity: .34, depthWrite: false }),
    warmGlow: new THREE.MeshBasicMaterial({ map: hatchSkyMap }),
    sporeJar: new THREE.MeshStandardMaterial({ color: 0x2c8c6c, emissive: 0x147856, emissiveIntensity: .36, roughness: .16, metalness: .04, transparent: true, opacity: .86 }),
    sporeAmber: new THREE.MeshStandardMaterial({ color: 0x9c7228, emissive: 0x7c4e12, emissiveIntensity: .32, roughness: .16, metalness: .04, transparent: true, opacity: .86 }),
    meniscus: new THREE.MeshStandardMaterial({ color: 0xc8f4ea, emissive: 0x4aa896, emissiveIntensity: .22, roughness: .08, metalness: .1, transparent: true, opacity: .68 }),
    contactShadow: new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: .62, depthWrite: false }),
  };

  const LIQ_COLORS = [0x3d6e82, 0x2e7a6a, 0x625480, 0x8a7234, 0x824c38, 0x3a5b82];
  const LIQ_MATS = LIQ_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .14, roughness: .14, metalness: .04, transparent: true, opacity: .86 }));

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
  const waterStreaks = [];
  let vaultBSpecimen = null;
  let vaultAOpen = false, vaultBOpen = false, vaultCOpen = false;
  let vaultADoor = null, vaultBDoor = null, vaultCDoor = null;
  let nearVault = null;
  let vaultBeaconA = null, vaultBeaconB = null, vaultBeaconC = null;
  let jarScanDone = false;
  let vaultFindPlayed = false;
  let deconPlayed = false;
  let lastPlaceName = '';
  let placeToastTimer = null;
  function showPlaceToast(name) {
    const pl = $('#place');
    if (!pl || !name) return;
    if (name === lastPlaceName) return;
    lastPlaceName = name;
    pl.textContent = name;
    pl.classList.add('on');
    clearTimeout(placeToastTimer);
    placeToastTimer = setTimeout(() => { pl.classList.remove('on'); }, 2500);
  }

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

  // Weathered 3D spoked cast-iron valve handwheel + bonnet & hex-bolt flange (unsplash-pipes.jpg!)
  function makeValveWheel(radius = .28, mat = MAT.valveOxide, withBonnet = true) {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * .14, 8, 18), mat);
    g.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * .24, radius * .28, .12, 10), MAT.steelDark);
    hub.rotation.x = Math.PI / 2; g.add(hub);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(radius * .14, radius * .14, .06, 6), MAT.steelRust);
    nut.rotation.x = Math.PI / 2; nut.position.z = .07; g.add(nut);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(radius * .075, radius * .075, radius * 1.9, 6), mat);
      sp.rotation.z = i * Math.PI / 2 + .25; g.add(sp);
    }
    if (withBonnet) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(radius * .11, radius * .11, .16, 8), MAT.galvanized);
      stem.rotation.x = Math.PI / 2; stem.position.z = -.08; g.add(stem);
      const gland = new THREE.Mesh(new THREE.CylinderGeometry(radius * .2, radius * .2, .08, 6), MAT.valveBrass);
      gland.rotation.x = Math.PI / 2; gland.position.z = -.14; g.add(gland);
      const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(radius * .22, radius * .36, .18, 10), MAT.steelRust);
      bonnet.rotation.x = Math.PI / 2; bonnet.position.z = -.24; g.add(bonnet);
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(radius * .46, radius * .46, .06, 8), MAT.steelDark);
      flange.rotation.x = Math.PI / 2; flange.position.z = -.34; g.add(flange);
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .08, 6), MAT.galvanized);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(Math.cos(ba) * radius * .36, Math.sin(ba) * radius * .36, -.33);
        g.add(bolt);
      }
    }
    return g;
  }

  // Dense industrial pipe manifold + vertical risers + weathered valve row + unistrut & banded HVAC (unsplash-pipes.jpg)
  function addCorridorPipeBank(wx, side, z0, z1, withValves = true) {
    const len = z1 - z0, cz = (z0 + z1) / 2;
    const ox = wx + side * .30;
    cyl(.135, .135, len, 12, MAT.pipe, ox, 1.18, cz, Math.PI / 2, 0, 0);
    cyl(.065, .065, len, 8, MAT.pipeRust, ox - side * .05, .56, cz, Math.PI / 2, 0, 0);
    // Unistrut C-channel rail above valves
    bx(.06, .18, len, MAT.galvanized, wx + side * .12, 2.08, cz);
    bx(.08, .03, len, MAT.steelDark, wx + side * .14, 2.17, cz);
    bx(.08, .03, len, MAT.steelDark, wx + side * .14, 1.99, cz);
    // Banded overhead galvanized HVAC duct + cable tray
    cyl(.21, .21, len, 14, MAT.galvanized, ox + side * .14, ROOM_H - .46, cz, Math.PI / 2, 0, 0);
    bx(.18, .05, len, MAT.steelDark, ox + side * .06, ROOM_H - .92, cz);
    cyl(.035, .035, len, 6, MAT.steelDark, ox + side * .04, ROOM_H - .87, cz, Math.PI / 2, 0, 0);

    const step = 1.55;
    let idx = 0;
    const valveMats = [MAT.valveOxide, MAT.valveRed, MAT.valveBrass];
    for (let z = z0 + .85; z <= z1 - .65; z += step) {
      // Bolted hex-bolt pipe flange collar on main manifold
      cyl(.185, .185, .09, 10, MAT.steelRust, ox, 1.18, z, Math.PI / 2, 0, 0);
      for (let hb = 0; hb < 6; hb++) {
        const ha = (hb / 6) * Math.PI * 2;
        cyl(.018, .018, .12, 6, MAT.galvanized, ox + Math.cos(ha) * .155, 1.18 + Math.sin(ha) * .155, z, Math.PI / 2, 0, 0);
      }
      // HVAC duct seam band + twin threaded ceiling hanger rods & U-clamp
      cyl(.232, .232, .06, 14, MAT.steelDark, ox + side * .14, ROOM_H - .46, z, Math.PI / 2, 0, 0);
      cyl(.014, .014, .44, 6, MAT.galvanized, ox + side * .14 - .16, ROOM_H - .22, z);
      cyl(.014, .014, .44, 6, MAT.galvanized, ox + side * .14 + .16, ROOM_H - .22, z);
      bx(.36, .035, .05, MAT.steel, ox + side * .14, ROOM_H - .03, z);
      // Vertical riser pipe branching upward with wall unistrut clamp
      cyl(.078, .078, ROOM_H - 1.55, 8, idx % 2 ? MAT.pipe : MAT.pipeRust, ox - side * .04, 1.18 + (ROOM_H - 1.55) / 2, z);
      bx(.18, .07, .18, MAT.steelDark, ox - side * .04, 2.08, z);
      if (withValves) {
        const vw = makeValveWheel(idx % 3 === 0 ? .27 : .22, valveMats[idx % 3], true);
        vw.position.set(ox + side * .28, 1.52, z);
        vw.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.add(vw);
      }
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(.34, .13), new THREE.MeshBasicMaterial({ map: pipeLabels[idx % pipeLabels.length] }));
      lbl.position.set(wx + side * .165, 2.08, z + .38);
      lbl.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(lbl);
      if (idx % 2 === 1) {
        const gm = new THREE.Mesh(new THREE.CircleGeometry(.14, 14), new THREE.MeshBasicMaterial({ map: gaugeMap }));
        gm.position.set(wx + side * .17, 2.55, z);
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

  // Organic dark-edged wet concrete puddle with baked reflection strip (ONLY for solid concrete floors!)
  function addWetPuddle(x, z, sx = 1.4, sz = .85) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(sx * 2.1, sz * 2.1), MAT.wetPuddle);
    p.rotation.x = -Math.PI / 2; p.rotation.z = (x * .7 + z * .3) % Math.PI;
    p.position.set(x, .016, z); root.add(p);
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

  // Detailed industrial Cryo-Freezer with brushed enamel, rubber gaskets, frosted viewport, condenser grilles & variants
  function makeCryoFreezer(x, z, rotY = 0, tempMap = tempMap80, variant = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    const bodyMat = variant === 1 ? MAT.freezerBody1 : (variant === 2 ? MAT.freezerBody2 : MAT.freezerBody);
    const hExtra = variant === 1 ? .14 : 0;
    bx(1.90, .28, 1.06, MAT.steelDark, 0, .14, 0, g);
    for (let i = 0; i < 3; i++) bx(1.56, .025, .04, MAT.steel, 0, .09 + i * .06, .53, g);
    bx(1.86, 2.28 + hExtra, 1.0, bodyMat, 0, 1.42 + hExtra / 2, 0, g);
    bx(1.78, 2.06 + hExtra, .06, MAT.rubberGasket, 0, 1.44 + hExtra / 2, .50, g);
    const hoodY = 2.74 + hExtra;
    bx(1.88, .36, 1.02, MAT.steelDark, 0, hoodY, 0, g);
    bx(1.62, .26, .04, MAT.rubberGasket, 0, hoodY, .50, g);
    for (let i = 0; i < 5; i++) {
      bx(1.54, .028, .05, MAT.galvanized, 0, hoodY - .10 + i * .05, .52, g);
    }
    const pipeTop = hoodY + .18;
    const pipeH = ROOM_H - pipeTop;
    cyl(.068, .068, pipeH, 10, MAT.galvanized, -.48, pipeTop + pipeH / 2, -.16, 0, 0, 0, g);
    cyl(.048, .048, pipeH, 8, MAT.pipeRust, .48, pipeTop + pipeH / 2, -.16, 0, 0, 0, g);
    for (const py of [pipeTop + .35, pipeTop + 1.05]) {
      cyl(.085, .085, .05, 10, MAT.steelDark, -.48, py, -.16, 0, 0, 0, g);
      cyl(.065, .065, .05, 8, MAT.steelDark, .48, py, -.16, 0, 0, 0, g);
    }
    cyl(.055, .055, .42, 8, MAT.galvanized, -.48, pipeTop + .55, -.36, Math.PI / 2, 0, 0, g);

    const doorH = 1.98 + hExtra;
    const doorY = 1.44 + hExtra / 2;
    bx(.84, doorH, .08, bodyMat, -.45, doorY, .52, g);
    bx(.84, doorH, .08, bodyMat,  .45, doorY, .52, g);
    bx(.05, doorH + .04, .10, MAT.rubberGasket, 0, doorY, .525, g);
    bx(.78, .05, .025, MAT.freezerFrost, -.45, .48, .565, g);
    bx(.64, .04, .025, MAT.freezerFrost,  .42, .48, .565, g);
    if (variant === 1) {
      bx(.04, .85, .025, MAT.freezerFrost, 0, 1.05, .575, g);
    }
    for (const hx of [-.12, .12]) {
      bx(.08, .22, .05, MAT.steelDark, hx, doorY, .57, g);
      bx(.038, .44, .05, MAT.chrome, hx, doorY - .06, .61, g);
      bx(.06, .04, .06, MAT.galvanized, hx, doorY + .12, .59, g);
    }
    for (const hy of [.64, doorY, doorY + doorH * .42]) {
      bx(.10, .11, .09, MAT.steelDark, -.91, hy, .52, g);
      bx(.10, .11, .09, MAT.steelDark,  .91, hy, .52, g);
    }
    const vpW = variant === 2 ? .32 : .24;
    const vpH = variant === 1 ? 1.02 : .88;
    const vpX = variant === 2 ? -.46 : -.50;
    bx(vpW + .07, vpH + .07, .05, MAT.rubberGasket, vpX, doorY + .10, .56, g);
    const vp = new THREE.Mesh(new THREE.PlaneGeometry(vpW, vpH), MAT.frostView);
    vp.position.set(vpX, doorY + .10, .59); g.add(vp);

    bx(.54, .28, .06, MAT.steelDark, .45, doorY + .62, .56, g);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(.46, .22), new THREE.MeshBasicMaterial({ map: tempMap }));
    disp.position.set(.45, doorY + .62, .595); g.add(disp);

    if (variant === 1) {
      const gm = new THREE.Mesh(new THREE.CircleGeometry(.11, 12), new THREE.MeshBasicMaterial({ map: gaugeMap }));
      gm.position.set(-.45, doorY + .72, .57); g.add(gm);
      bx(.06, .06, .04, MAT.cyanGlow, .74, hoodY, .53, g);
    } else if (variant === 2) {
      bx(.32, .42, .03, MAT.steelRust, .46, doorY - .15, .57, g);
      bx(.26, .34, .035, MAT.microBody, .46, doorY - .16, .575, g);
      bx(.12, .04, .04, MAT.chrome, .46, doorY + .04, .585, g);
    } else {
      bx(.24, .12, .02, MAT.hazard, .45, doorY + .32, .565, g);
      bx(.05, .05, .04, MAT.emeraldGlow, -.76, hoodY, .53, g);
    }
    bx(1.80, .09, .03, MAT.hazard, 0, .28, .54, g);

    const isRot = Math.abs(Math.sin(rotY)) > .5;
    addSolidBox(x, z, isRot ? 1.15 : 1.95, isRot ? 1.95 : 1.15);
    addContactShadow(x, z, isRot ? 1.2 : 2.0, isRot ? 2.0 : 1.2);
    return g;
  }

  // Realistic sealed specimen jar: LatheGeometry clear glass + inner liquid + meniscus + crimped aluminum cap (cold-storage.jpg)
  const jarGlassGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.102, 0.025),
    new THREE.Vector2(0.102, 0.255),
    new THREE.Vector2(0.092, 0.295),
    new THREE.Vector2(0.068, 0.325),
    new THREE.Vector2(0.068, 0.365),
    new THREE.Vector2(0.074, 0.375),
  ], 14);
  const jarLiqGeo = new THREE.CylinderGeometry(.088, .090, .195, 12);
  const jarMenGeo = new THREE.CylinderGeometry(.089, .089, .008, 12);
  const jarCapGeo = new THREE.CylinderGeometry(.078, .080, .052, 14);
  const jarSeptumGeo = new THREE.CylinderGeometry(.044, .044, .012, 12);

  function addSealedJar(parent, x, y, z, amber = false, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale);
    const liq = new THREE.Mesh(jarLiqGeo, amber ? MAT.sporeAmber : MAT.sporeJar);
    liq.position.y = .125; g.add(liq);
    const men = new THREE.Mesh(jarMenGeo, MAT.meniscus);
    men.position.y = .224; g.add(men);
    const gl = new THREE.Mesh(jarGlassGeo, MAT.glass);
    g.add(gl);
    const cap = new THREE.Mesh(jarCapGeo, MAT.chrome);
    cap.position.y = .395; g.add(cap);
    const sep = new THREE.Mesh(jarSeptumGeo, MAT.rubberGasket);
    sep.position.y = .422; g.add(sep);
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

  // Heavy weathered sliding blast door: >=0.38m slab, inset panels, I-beam ribs, cylindrical locking bolts, track rollers, diamond-plate sill (missile-bunker.jpg!)
  function makeSlidingVaultDoor(cx, cz, rotY = 0, code = 'VAULT-A', slideDir = 1) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = rotY; root.add(g);

    bx(.58, 4.35, .74, MAT.steelDark, -2.06, 2.175, 0, g);
    bx(.58, 4.35, .74, MAT.steelDark,  2.06, 2.175, 0, g);
    bx(4.8, .58, .78, MAT.steelDark, 0, 4.18, 0, g);
    bx(7.2, .18, .22, MAT.steel, 1.3 * slideDir, 3.88, .26, g);
    bx(7.2, .05, .36, MAT.steelRust, 1.3 * slideDir, 3.98, .26, g);
    bx(7.2, .05, .36, MAT.steelRust, 1.3 * slideDir, 3.78, .26, g);
    // Raised diamond-plate threshold sill with worn hazard front lip
    bx(4.1, .08, .88, MAT.diamondPlate, 0, .04, .06, g);
    bx(4.1, .08, .08, MAT.hazard, 0, .045, .51, g);

    bx(.36, .56, .22, MAT.steelDark, 2.15, 2.85, .38, g);
    const blink = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .22, 10), MAT.redBlink.clone());
    blink.position.set(2.15, 2.88, .46); g.add(blink); blinkLights.push(blink);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.18, .40), new THREE.MeshBasicMaterial({ map: makePlaqueTex(code, 'SEALED SAMPLES') }));
    plaque.position.set(0, 4.22, .42); g.add(plaque);

    const leaf = new THREE.Group(); g.add(leaf);
    bx(3.62, 3.78, .30, MAT.blastRecess, 0, 1.94, -.04, leaf);
    bx(3.68, .44, .44, MAT.blastArmor, 0, 3.58, .04, leaf);
    bx(3.68, .44, .44, MAT.blastArmor, 0, .30, .04, leaf);
    bx(.44, 3.68, .44, MAT.blastArmor, -1.62, 1.94, .04, leaf);
    bx(.44, 3.68, .44, MAT.blastArmor,  1.62, 1.94, .04, leaf);
    bx(3.48, .22, .46, MAT.blastArmor, 0, 1.94, .05, leaf);
    bx(3.52, .12, .52, MAT.steelRust,  0, 1.94, .06, leaf);
    bx(.22, 3.48, .46, MAT.blastArmor, 0, 1.94, .05, leaf);
    bx(.12, 3.52, .52, MAT.steelRust,  0, 1.94, .06, leaf);

    for (const bx2 of [-1.62, 1.62]) {
      for (const by2 of [.68, 1.48, 2.40, 3.20]) {
        bx(.28, .22, .08, MAT.steelRust, bx2, by2, .27, leaf);
        cyl(.065, .065, .14, 12, MAT.galvanized, bx2, by2, .31, Math.PI / 2, 0, 0, leaf);
        cyl(.035, .035, .16, 6, MAT.steelDark, bx2, by2, .32, Math.PI / 2, 0, 0, leaf);
      }
    }
    for (const bx2 of [-1.05, -.45, .45, 1.05]) {
      cyl(.045, .045, .09, 6, MAT.galvanized, bx2, 3.58, .28, Math.PI / 2, 0, 0, leaf);
      cyl(.045, .045, .09, 6, MAT.galvanized, bx2, .30, .28, Math.PI / 2, 0, 0, leaf);
    }
    for (const rx of [-1.22, 1.22]) {
      bx(.40, .28, .12, MAT.steelRust, rx, 3.74, .28, leaf);
      cyl(.13, .13, .10, 14, MAT.galvanized, rx, 3.88, .31, Math.PI / 2, 0, 0, leaf);
      cyl(.045, .045, .14, 8, MAT.steelDark, rx, 3.88, .32, Math.PI / 2, 0, 0, leaf);
    }
    cyl(.26, .28, .12, 12, MAT.steelDark, 0, 1.94, .30, Math.PI / 2, 0, 0, leaf);
    const wheel = makeValveWheel(.44, MAT.valveOxide, false);
    wheel.position.set(0, 1.94, .41); leaf.add(wheel);

    const pad = new THREE.Mesh(new THREE.PlaneGeometry(.56, .56), new THREE.MeshBasicMaterial({ map: padlockMap }));
    pad.position.set(-.84, 2.74, .125); leaf.add(pad);
    const bio = new THREE.Mesh(new THREE.PlaneGeometry(.56, .56), new THREE.MeshBasicMaterial({ map: bioSignMap }));
    bio.position.set(.84, 2.74, .125); leaf.add(bio);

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
  addSteam(whCX - 1.5, -17.5);
  addFloorArrow(whCX, -16.2, Math.PI, 0x58e6ff);
  addFloorArrow(-7.4, -12.5, Math.PI, 0x58e6ff);

  // ---------- DECON WASH STATION (stainless industrial shower bay + open archway into Vault B) ----------
  addRoomBox(DE_X0, DE_X1, DE_Z0, DE_Z1, MAT.floor);
  wallX(DE_X0 - .2, DE_Z0, DE_Z1, MAT.wall);
  // Partial bulkhead on west side only — keeps center walkway open into Vault B Archive!
  wallZ(DE_Z0 - .2, DE_X0, -10.4, MAT.wall);
  addArchRib(DE_X0, -4.2, -28.4);
  // Wet concrete decon catch pan + recessed slatted stainless drain trench
  bx(3.9, .11, 3.3, MAT.steelDark, -11.9, .055, -26.2);
  bx(3.66, .06, 3.06, MAT.hubFloor, -11.9, .10, -26.2);
  bx(3.1, .03, .46, MAT.rubberGasket, -11.9, .125, -26.2);
  for (let gx = -13.35; gx <= -10.45; gx += .14) {
    bx(.06, .025, .42, MAT.galvanized, gx, .136, -26.2);
  }
  const panPuddle = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), MAT.wetPuddle);
  panPuddle.rotation.x = -Math.PI / 2; panPuddle.position.set(-11.8, .138, -26.2); root.add(panPuddle);

  // Vertical AdditiveBlending water-streak sprites + low floor mist pool (NO ConeGeometry!)
  for (const sx of [-13.0, -11.8, -10.6]) {
    dripDrops.push({ x: sx, z: -26.2, phase: Math.abs(sx) * .7, mesh: null });
    for (const [dy, scx, scy, op] of [[2.15, .58, 1.75, .36], [1.15, .72, 1.65, .32]]) {
      const sm = new THREE.SpriteMaterial({ map: waterStreakMap, color: 0x8ee8ff, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
      const sp = new THREE.Sprite(sm);
      sp.position.set(sx, dy, -26.2);
      sp.scale.set(scx, scy, 1);
      root.add(sp);
      waterStreaks.push({ sp, baseY: dy, phase: Math.abs(sx) * 1.7 + dy });
    }
  }
  for (const mx of [-12.6, -11.3]) {
    const mm = new THREE.SpriteMaterial({ map: mistMap, color: 0x9ce2f8, transparent: true, opacity: .24, blending: THREE.AdditiveBlending, depthWrite: false });
    const ms = new THREE.Sprite(mm);
    ms.position.set(mx, .38, -26.15); ms.scale.set(2.3, .75, 1); root.add(ms);
  }

  bx(3.9, .14, .08, MAT.hazard, -11.9, .15, -24.52);
  cyl(.06, .06, 3.4, 8, MAT.galvanized, -11.8, 3.45, -26.2, 0, 0, Math.PI / 2);
  for (const sx of [-13.0, -11.8, -10.6]) {
    cyl(.035, .035, .36, 8, MAT.chrome, sx, 3.25, -26.2);
    cyl(.07, .15, .11, 12, MAT.chrome, sx, 3.05, -26.2);
    cyl(.04, .04, 3.2, 8, MAT.pipe, sx, 1.75, -28.15);
  }
  // Curtain rod with wall mounting flanges + chrome curtain rings
  cyl(.026, .026, 3.65, 10, MAT.chrome, -11.85, 3.02, -24.85, 0, 0, Math.PI / 2);
  cyl(.085, .085, .05, 12, MAT.galvanized, -13.72, 3.02, -24.85, 0, 0, Math.PI / 2);
  cyl(.085, .085, .05, 12, MAT.galvanized, -10.02, 3.02, -24.85, 0, 0, Math.PI / 2);
  cyl(.022, .022, .55, 8, MAT.galvanized, -10.02, 3.30, -24.85);
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x5ca8c4, roughness: .26, metalness: .08, transparent: true, opacity: .26 });
  for (let i = 0; i < 6; i++) {
    const cx2 = -13.2 + i * .54;
    bx(.46, 2.42, .022, curtainMat, cx2, 1.76, -24.85);
    for (const rx of [-.14, .14]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.042, .009, 6, 12), MAT.chrome);
      ring.position.set(cx2 + rx, 3.01, -24.85); ring.rotation.y = Math.PI / 2; root.add(ring);
    }
  }

  // Rebuilt Emergency Eyewash Station: LatheGeometry stainless bowl, twin chrome nozzles, push paddle, wall pipe & safety placard
  const ewX = -13.42, ewZ = -25.35;
  const ewBowlGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.21, 0.06),
    new THREE.Vector2(0.24, 0.13),
    new THREE.Vector2(0.255, 0.145),
    new THREE.Vector2(0.22, 0.145),
    new THREE.Vector2(0.18, 0.055),
    new THREE.Vector2(0.0, 0.025),
  ], 16);
  const ewBowl = new THREE.Mesh(ewBowlGeo, MAT.chrome);
  ewBowl.position.set(ewX, 1.02, ewZ); root.add(ewBowl);
  cyl(.038, .042, 1.02, 10, MAT.galvanized, ewX, .51, ewZ);
  cyl(.11, .12, .04, 12, MAT.steelDark, ewX, .14, ewZ);
  cyl(.026, .026, .42, 8, MAT.pipe, ewX - .21, .92, ewZ, 0, 0, Math.PI / 2);
  cyl(.026, .026, .92, 8, MAT.pipe, -13.78, .50, ewZ);
  for (const nz of [-.085, .085]) {
    cyl(.014, .016, .12, 8, MAT.chrome, ewX, 1.11, ewZ + nz, nz > 0 ? -.25 : .25, 0, 0);
    cyl(.022, .022, .026, 8, MAT.hazard, ewX, 1.17, ewZ + nz * .82);
  }
  bx(.04, .18, .14, MAT.emeraldGlow, ewX + .06, 1.14, ewZ + .24);
  cyl(.012, .012, .12, 6, MAT.chrome, ewX + .04, 1.06, ewZ + .20, Math.PI / 2, 0, 0);
  const ewSign = new THREE.Mesh(new THREE.PlaneGeometry(.62, .46), new THREE.MeshBasicMaterial({ map: eyewashSignMap }));
  ewSign.position.set(-13.78, 1.88, ewZ); ewSign.rotation.y = Math.PI / 2; root.add(ewSign);

  const deconSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .48), new THREE.MeshBasicMaterial({ map: makePlaqueTex('WASH BAY', 'DECON SHOWER', '#58d8ff') }));
  deconSign.position.set(-12.2, 3.35, -28.35); root.add(deconSign);
  const deconWheel = makeValveWheel(.22, MAT.valveRed, true);
  deconWheel.position.set(-13.68, 1.5, -26.55); deconWheel.rotation.y = Math.PI / 2; root.add(deconWheel);
  addWallSconce(-13.75, 2.75, -26.2, Math.PI / 2, MAT.cyanGlow);
  addWallSconce(-13.75, 2.75, -24.4, Math.PI / 2, MAT.amberLight);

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

  // Hero centerpiece: Industrial containment tank with bolted flanges, 6 guard ribs, pressure gauges & suspended specimen silhouette
  const pedX = vbCX, pedZ = -33.6;
  cyl(.98, 1.12, .22, 12, MAT.steelDark, pedX, .11, pedZ);
  cyl(.78, .86, .76, 12, MAT.blastArmor, pedX, .60, pedZ);
  cyl(.64, .68, .12, 16, MAT.galvanized, pedX, 1.04, pedZ);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cyl(.026, .026, .08, 6, MAT.steelDark, pedX + Math.cos(a) * .56, 1.11, pedZ + Math.sin(a) * .56);
    cyl(.026, .026, .08, 6, MAT.steelDark, pedX + Math.cos(a) * .52, 2.09, pedZ + Math.sin(a) * .52);
  }
  const tankFluidMat = new THREE.MeshStandardMaterial({ color: 0x2a8868, emissive: 0x12664a, emissiveIntensity: .28, roughness: .14, metalness: .04, transparent: true, opacity: .40, depthWrite: false });
  const bigLiq = new THREE.Mesh(new THREE.CylinderGeometry(.32, .34, .74, 18), tankFluidMat);
  bigLiq.position.set(pedX, 1.50, pedZ); root.add(bigLiq);
  const bigMen = new THREE.Mesh(new THREE.CylinderGeometry(.325, .325, .014, 18), MAT.meniscus);
  bigMen.position.set(pedX, 1.875, pedZ); root.add(bigMen);
  vaultBSpecimen = new THREE.Group();
  vaultBSpecimen.position.set(pedX, 1.50, pedZ);
  const specCoreMat = new THREE.MeshStandardMaterial({ color: 0x10382e, emissive: 0x186e54, emissiveIntensity: .45, roughness: .42 });
  const specCore = new THREE.Mesh(new THREE.IcosahedronGeometry(.13, 1), specCoreMat);
  specCore.scale.set(.85, 1.35, .85); vaultBSpecimen.add(specCore);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.SphereGeometry(.048 + (i % 2) * .018, 10, 8), specCoreMat);
    node.position.set(Math.cos(a) * .11, (i % 3 - 1) * .12, Math.sin(a) * .11);
    vaultBSpecimen.add(node);
  }
  root.add(vaultBSpecimen);

  const bigGlass = new THREE.Mesh(new THREE.CylinderGeometry(.40, .40, .94, 20), MAT.glass);
  bigGlass.position.set(pedX, 1.57, pedZ); root.add(bigGlass);
  cyl(.58, .58, .12, 16, MAT.galvanized, pedX, 2.04, pedZ);
  cyl(.30, .36, .14, 12, MAT.steelDark, pedX, 2.16, pedZ);
  cyl(.08, .08, .16, 10, MAT.valveBrass, pedX, 2.28, pedZ);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    bx(.055, 1.02, .085, MAT.steelDark, pedX + Math.cos(a) * .47, 1.56, pedZ + Math.sin(a) * .47);
  }
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(.48, .024, 8, 24), MAT.steelRust);
  midRing.rotation.x = Math.PI / 2; midRing.position.set(pedX, 1.56, pedZ); root.add(midRing);
  for (const gx of [-.34, .34]) {
    cyl(.022, .022, .16, 8, MAT.valveBrass, pedX + gx, .84, pedZ + .84, Math.PI / 2, 0, 0);
    cyl(.13, .13, .05, 14, MAT.steelDark, pedX + gx, .84, pedZ + .92, Math.PI / 2, 0, 0);
    const pg = new THREE.Mesh(new THREE.CircleGeometry(.11, 14), new THREE.MeshBasicMaterial({ map: gaugeMap }));
    pg.position.set(pedX + gx, .84, pedZ + .952); root.add(pg);
  }
  addSolidBox(pedX, pedZ, 1.65, 1.65);
  addContactShadow(pedX, pedZ, 2.0, 2.0);
  const bioB = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioB.position.set(vbCX, 3.65, VB_Z0 + .22); root.add(bioB);
  addWallSconce(VB_X1 - .15, 2.85, -34.0, -Math.PI / 2, MAT.cyanGlow);
  addPipes(vbCX, -34.0, 9, 9);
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

  // Monumental Weathered Chamfered Bunker Blast Door (underground-lab.jpg + missile-bunker.jpg!)
  const doorG = new THREE.Group(); doorG.position.set(-1.6, 0, -14.22); root.add(doorG);
  bx(.68, 4.45, .82, MAT.steelDark, -2.35, 2.225, 0, doorG);
  bx(.68, 4.45, .82, MAT.steelDark,  2.35, 2.225, 0, doorG);
  bx(5.40, .64, .84, MAT.steelDark, 0, 4.25, 0, doorG);
  for (const [cx2, rot] of [[-1.85, Math.PI / 4], [1.85, -Math.PI / 4]]) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(.95, .42, .84), MAT.steelDark);
    ch.position.set(cx2, 3.75, 0); ch.rotation.z = rot; doorG.add(ch);
  }
  bx(6.8, .18, .24, MAT.steel, 1.2, 3.96, .34, doorG);
  bx(6.8, .05, .38, MAT.steelRust, 1.2, 4.06, .34, doorG);
  bx(4.55, .09, .92, MAT.diamondPlate, 0, .045, .08, doorG);
  bx(4.55, .09, .08, MAT.hazard, 0, .05, .55, doorG);

  bx(.56, .84, .24, MAT.steelDark, 2.84, 1.88, .16, doorG);
  const blastBlink = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .22, 10), MAT.redBlink.clone());
  blastBlink.position.set(2.84, 2.12, .30); doorG.add(blastBlink); blinkLights.push(blastBlink);
  const blastPlaque = new THREE.Mesh(new THREE.PlaneGeometry(1.54, .48), new THREE.MeshBasicMaterial({ map: makePlaqueTex('CRYO VAULT C', 'COLD STORAGE', '#ffd84a') }));
  blastPlaque.position.set(0, 4.28, .45); doorG.add(blastPlaque);

  const blastLeaf = new THREE.Group(); doorG.add(blastLeaf);
  bx(4.06, 3.88, .34, MAT.blastRecess, 0, 1.98, -.02, blastLeaf);
  bx(4.12, .46, .50, MAT.blastArmor, 0, 3.68, .05, blastLeaf);
  bx(4.12, .46, .50, MAT.blastArmor, 0, .30, .05, blastLeaf);
  bx(.48, 3.76, .50, MAT.blastArmor, -1.82, 1.98, .05, blastLeaf);
  bx(.48, 3.76, .50, MAT.blastArmor,  1.82, 1.98, .05, blastLeaf);
  bx(.28, 3.60, .52, MAT.blastArmor, 0, 1.98, .06, blastLeaf);
  bx(.14, 3.64, .58, MAT.steelRust,  0, 1.98, .07, blastLeaf);
  bx(3.72, .22, .50, MAT.blastArmor, 0, 1.98, .06, blastLeaf);
  bx(3.76, .11, .56, MAT.steelRust,  0, 1.98, .07, blastLeaf);
  for (const bx2 of [-1.80, 1.80]) for (const by2 of [.70, 1.56, 2.42, 3.28]) {
    bx(.34, .26, .10, MAT.steelRust, bx2, by2, .32, blastLeaf);
    cyl(.08, .08, .18, 12, MAT.galvanized, bx2, by2, .36, Math.PI / 2, 0, 0, blastLeaf);
    cyl(.04, .04, .20, 6, MAT.steelDark, bx2, by2, .38, Math.PI / 2, 0, 0, blastLeaf);
  }
  for (const rx of [-1.35, 1.35]) {
    bx(.44, .30, .14, MAT.steelRust, rx, 3.82, .32, blastLeaf);
    cyl(.14, .14, .11, 14, MAT.galvanized, rx, 3.96, .35, Math.PI / 2, 0, 0, blastLeaf);
  }
  cyl(.30, .34, .14, 14, MAT.steelDark, 0, 1.98, .35, Math.PI / 2, 0, 0, blastLeaf);
  const blastWheel = makeValveWheel(.50, MAT.valveOxide, false);
  blastWheel.position.set(0, 1.98, .47); blastLeaf.add(blastWheel);

  vaultCDoor = doorG; doorG.userData.leaf = blastLeaf; doorG.userData.openX = 0;
  vaultBeaconC = addBeaconRing(-1.6, -13.5, 0xffd84a);

  // Cold Sample Storage interior: 3 varied Cryo-Freezers (variants 0, 1, 2)
  addArchRib(VC_X0, VC_X1, -26.5);
  addArchRib(VC_X0, VC_X1, -30.5);
  makeCryoFreezer(vcCX - 2.1, VC_Z0 + .95, 0, tempMap80, 0);
  makeCryoFreezer(vcCX,       VC_Z0 + .95, 0, tempMap196, 1);
  makeCryoFreezer(vcCX + 2.1, VC_Z0 + .95, 0, tempMap80, 2);
  addSpecimenRack(VC_X0 + .68, -26.8, Math.PI / 2, 5);
  addSpecimenRack(VC_X1 - .68, -26.8, -Math.PI / 2, 5);
  const bioC = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), new THREE.MeshBasicMaterial({ map: bioSignMap }));
  bioC.position.set(vcCX, 3.85, VC_Z0 + .22); root.add(bioC);
  addWallSconce(VC_X0 + .15, 2.85, vcCZ - 2.0, Math.PI / 2, MAT.cyanGlow);
  addWallSconce(VC_X1 - .15, 2.85, vcCZ - 2.0, -Math.PI / 2, MAT.cyanGlow);
  addPipes(vcCX, vcCZ, 8, 8);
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

  const labHemi = new THREE.HemisphereLight(0x64849c, 0x0a0f14, 0.28);
  root.add(labHemi);
  const labDir = new THREE.DirectionalLight(0x88acc4, 0.20);
  labDir.position.set(5, 9, 6);
  root.add(labDir);

  for (const [lx, lz, col, intensity, dist, decay] of [
    // Hub clinical bench pools (lower intensity + higher decay so concrete floor NEVER blows white!)
    [-4.8,  3.2, 0xc4e8f8, 3.1, 11, 2.15],
    [-4.8, -4.4, 0xd4eaf6, 2.9, 11, 2.15],
    [ 4.8, -0.5, 0xcce4f6, 2.9, 11, 2.15],
    // Warm amber accent pools near back bunker bulkhead & corridors
    [-1.6, -12.5, 0xffa042, 2.8, 9.0, 2.15],
    [hallCX, -17.2, 0xff9c3c, 2.8, 8.5, 2.2],
    [hallCX, -21.8, 0xffa446, 2.5, 8.0, 2.25],
    [whCX,   -17.2, 0xff9c3c, 2.8, 8.5, 2.2],
    [whCX,   -21.8, 0x52c2ea, 2.6, 8.0, 2.25],
    // Vault A: moody emerald-cyan specimen glow
    [vaCX, VA_Z0 + 1.6, 0x2ae092, 2.9, 9.0, 2.15],
    [vaCX, vaCZ, 0x44cbb8, 2.3, 10, 2.2],
    [vaCX, vaCZ + 2.5, 0xffa044, 2.1, 8.5, 2.25],
    // Vault B: cool archival cyan + emerald master pedestal uplight
    [vbCX, -33.6, 0x38e49e, 3.2, 10, 2.15],
    [vbCX, -37.8, 0x48b0f0, 2.9, 10, 2.15],
    // Decon Wash Station: cool mist cyan + dim cool fill on west/left wall (never pure black void!)
    [-11.6, -26.2, 0x52c8ee, 3.0, 9.0, 2.15],
    [-9.6,  -24.4, 0x4e84a8, 1.8, 8.0, 2.0],
    // Vault C Cold Storage: icy cyan cryo-glow + amber blast tunnel rim
    [-1.6, -18.5, 0xff9e3e, 2.5, 8.5, 2.2],
    [vcCX, vcCZ - 1.5, 0x5ac4f2, 3.4, 11, 2.15],
  ]) {
    const pl = new THREE.PointLight(col, intensity, dist, decay);
    pl.position.set(lx, ROOM_H - .85, lz);
    root.add(pl);
  }

  // Entry / Exit Stairwell at front wall: recessed concrete bulkhead, heavy open steel hatch, sky-to-sun gradient & AdditiveBlending sunbeams
  const stairG = new THREE.Group(); stairG.position.set(0, 0, 11.5); root.add(stairG);
  bx(.4, 4.4, 5.6, MAT.hubWall, -2.15, 2.2, 2.8, stairG);
  bx(.4, 4.4, 5.6, MAT.hubWall,  2.15, 2.2, 2.8, stairG);
  bx(4.6, .35, 5.6, MAT.ceil, 0, 4.35, 2.8, stairG);
  bx(.32, 4.25, .42, MAT.steelDark, -1.96, 2.12, .02, stairG);
  bx(.32, 4.25, .42, MAT.steelDark,  1.96, 2.12, .02, stairG);
  bx(4.24, .34, .46, MAT.steelDark,  0, 4.08, .02, stairG);
  for (const rz of [1.8, 3.6]) {
    bx(.18, 4.2, .22, MAT.steelDark, -1.90, 2.1, rz, stairG);
    bx(.18, 4.2, .22, MAT.steelDark,  1.90, 2.1, rz, stairG);
    bx(3.9, .18, .22, MAT.steelDark,  0, 4.15, rz, stairG);
  }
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
  // Recessed concrete top bulkhead + heavy open steel hatch frame (NO flat beige void!)
  bx(.72, 2.1, .55, MAT.hubWall, -1.62, 3.35, 4.88, stairG);
  bx(.72, 2.1, .55, MAT.hubWall,  1.62, 3.35, 4.88, stairG);
  bx(3.9, .58, .55, MAT.hubWall,  0, 4.16, 4.88, stairG);
  bx(.22, 1.68, .36, MAT.blastArmor, -1.24, 3.30, 4.78, stairG);
  bx(.22, 1.68, .36, MAT.blastArmor,  1.24, 3.30, 4.78, stairG);
  bx(2.70, .22, .36, MAT.blastArmor,  0, 4.02, 4.78, stairG);
  bx(2.70, .18, .36, MAT.diamondPlate, 0, 2.58, 4.78, stairG);
  const hatchLid = new THREE.Mesh(new THREE.BoxGeometry(2.38, .14, 1.35), MAT.blastArmor);
  hatchLid.position.set(0, 3.74, 4.14); hatchLid.rotation.x = -.32; stairG.add(hatchLid);
  for (const hx of [-1.05, 1.05]) {
    cyl(.032, .032, .92, 8, MAT.chrome, hx, 3.34, 4.46, .48, 0, 0, stairG);
  }
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.56), MAT.warmGlow);
  skyPlane.position.set(0, 3.30, 5.18); skyPlane.rotation.y = Math.PI; stairG.add(skyPlane);

  // 3 soft AdditiveBlending sunbeam planes angled down the stair treads
  for (const [bx2, op, w] of [[0, .24, 2.3], [-.6, .15, 1.35], [.6, .15, 1.35]]) {
    const bm = new THREE.MeshBasicMaterial({ map: sunbeamMap, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.8), bm);
    beam.position.set(bx2, 2.25, 2.95);
    beam.rotation.x = -1.04;
    stairG.add(beam);
  }
  const exitLight = new THREE.PointLight(0xffcb72, 2.1, 8.2, 2.35);
  exitLight.position.set(0, 3.4, 3.5); stairG.add(exitLight);
  bx(1.74, .82, .10, MAT.steelDark, 0, 3.78, -.22, stairG);
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(1.62, .72), new THREE.MeshBasicMaterial({ map: makeExitSignTex() }));
  exitSign.position.set(0, 3.78, -.28); exitSign.rotation.y = Math.PI; stairG.add(exitSign);

  // Dress flanking hub front walls (z = 11.5): pilasters, conduit runs, breaker panels, caged sconces & floor grime curb
  for (const sx of [-1, 1]) {
    for (const px of [3.3, 7.6]) {
      bx(.46, ROOM_H, .38, MAT.steelDark, sx * px, ROOM_H / 2, 11.22);
      bx(.54, .28, .44, MAT.steelRust, sx * px, .14, 11.22);
    }
    cyl(.045, .045, 7.8, 8, MAT.pipe, sx * 6.4, 3.45, 11.26, 0, 0, Math.PI / 2);
    cyl(.032, .032, 7.8, 8, MAT.galvanized, sx * 6.4, 3.22, 11.26, 0, 0, Math.PI / 2);
    cyl(.035, .035, 3.2, 8, MAT.pipeRust, sx * 5.2, 1.85, 11.26);
    bx(.26, .26, .14, MAT.steelDark, sx * 5.2, 3.34, 11.24);
    bx(.72, 1.05, .24, MAT.blastArmor, sx * 5.2, 1.65, 11.18);
    bx(.58, .88, .04, MAT.steelDark, sx * 5.2, 1.65, 11.05);
    bx(.22, .08, .04, MAT.hazard, sx * 5.2, 2.02, 11.03);
    addWallSconce(sx * 2.85, 2.85, 11.22, Math.PI, MAT.amberLight);
    bx(7.8, .18, .26, MAT.steelDark, sx * 6.4, .09, 11.15);
  }
  addWetPuddle(-2.8, 9.6, 1.1, .6);
  addWetPuddle(3.2, 9.2, 1.0, .55);

  // Giant wall monitor screens (left & right walls, matching concept art)
  const scrL = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.5), new THREE.MeshBasicMaterial({ map: makeScreenTex(0) }));
  scrL.position.set(-ROOM_W / 2 + .24, 2.95, 1.5); scrL.rotation.y = Math.PI / 2; root.add(scrL);
  bx(.16, 2.7, 4.6, MAT.steelDark, -ROOM_W / 2 + .14, 2.95, 1.5);

  const scrR = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.5), new THREE.MeshBasicMaterial({ map: makeScreenTex(1) }));
  scrR.position.set(ROOM_W / 2 - .24, 2.95, -1.5); scrR.rotation.y = -Math.PI / 2; root.add(scrR);
  bx(.16, 2.7, 4.6, MAT.steelDark, ROOM_W / 2 - .14, 2.95, -1.5);

  // ---------- reusable lab glassware & prop builders (LatheGeometry Erlenmeyer flasks + clear glass + muted 40% fill!) ----------
  const erlenGlassGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.125, 0.0),
    new THREE.Vector2(0.138, 0.025),
    new THREE.Vector2(0.044, 0.255),
    new THREE.Vector2(0.044, 0.345),
    new THREE.Vector2(0.056, 0.365),
  ], 16);
  const erlenLiqGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.008),
    new THREE.Vector2(0.118, 0.008),
    new THREE.Vector2(0.128, 0.026),
    new THREE.Vector2(0.090, 0.128),
    new THREE.Vector2(0.0, 0.128),
  ], 14);
  const erlenMenGeo = new THREE.CylinderGeometry(.090, .090, .006, 14);
  const beakerGlassGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.088, 0.0),
    new THREE.Vector2(0.094, 0.015),
    new THREE.Vector2(0.094, 0.235),
    new THREE.Vector2(0.102, 0.248),
  ], 14);
  const beakerLiqGeo = new THREE.CylinderGeometry(.084, .084, .102, 12);
  const beakerMenGeo = new THREE.CylinderGeometry(.085, .085, .006, 12);
  const tubeGlassGeo = new THREE.CylinderGeometry(.024, .024, .24, 10);
  const tubeLiqGeo = new THREE.CylinderGeometry(.019, .019, .10, 8);
  const petriGeo = new THREE.CylinderGeometry(.095, .095, .03, 12);

  function addFlask(parent, x, y, z, colorIdx, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale);
    const liq = new THREE.Mesh(erlenLiqGeo, LIQ_MATS[colorIdx % LIQ_MATS.length]);
    g.add(liq);
    const men = new THREE.Mesh(erlenMenGeo, MAT.meniscus);
    men.position.y = .129; g.add(men);
    const gl = new THREE.Mesh(erlenGlassGeo, MAT.glass);
    g.add(gl);
    parent.add(g); return g;
  }
  function addBeaker(parent, x, y, z, colorIdx, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale);
    const liq = new THREE.Mesh(beakerLiqGeo, LIQ_MATS[colorIdx % LIQ_MATS.length]);
    liq.position.y = .058; g.add(liq);
    const men = new THREE.Mesh(beakerMenGeo, MAT.meniscus);
    men.position.y = .110; g.add(men);
    const gl = new THREE.Mesh(beakerGlassGeo, MAT.glass);
    g.add(gl);
    parent.add(g); return g;
  }
  function addTestTubeRack(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
    bx(.66, .04, .18, MAT.steel, 0, .02, 0, g);
    bx(.66, .03, .16, MAT.steel, 0, .18, 0, g);
    bx(.04, .2, .16, MAT.steelDark, -.31, .1, 0, g);
    bx(.04, .2, .16, MAT.steelDark,  .31, .1, 0, g);
    for (let i = 0; i < 6; i++) {
      const tx = -.22 + i * .088;
      const fill = .75 + (i % 3) * .22;
      const liq = new THREE.Mesh(tubeLiqGeo, LIQ_MATS[i % LIQ_MATS.length]);
      liq.scale.y = fill; liq.position.set(tx, .045 + .05 * fill, 0); g.add(liq);
      const gl = new THREE.Mesh(tubeGlassGeo, MAT.glass);
      gl.position.set(tx, .16, 0); g.add(gl);
      if (i % 2 === 0) {
        cyl(.022, .018, .035, 8, MAT.rubberGasket, tx, .285, 0, 0, 0, 0, g);
      }
    }
    parent.add(g);
  }

  // Dark-interior glass-front storage cabinets with recessed shelves, dark teal under-shelf LEDs & diagonal-streak glass doors (underground-lab.jpg!)
  function buildCabinet(x, z, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    bx(2.8, 2.6, .10, MAT.cabFrame, 0, 1.3, -.32, g);
    bx(2.8, .12, .76, MAT.cabFrame, 0, 2.55, 0, g);
    bx(2.8, .18, .76, MAT.steelDark, 0, .09, 0, g);
    bx(.12, 2.6, .76, MAT.cabFrame, -1.34, 1.3, 0, g);
    bx(.12, 2.6, .76, MAT.cabFrame,  1.34, 1.3, 0, g);
    bx(2.54, 2.34, .05, MAT.cabInterior, 0, 1.32, -.24, g);
    bx(2.42, .025, .04, MAT.cabLed, 0, 2.47, -.12, g);
    for (let s = 0; s < 3; s++) {
      const sy = .56 + s * .66;
      bx(2.52, .05, .56, MAT.steelDark, 0, sy, -.02, g);
      bx(2.40, .022, .035, MAT.cabLed, 0, sy - .035, -.14, g);
      for (let b = 0; b < 6; b++) {
        const bx2 = -1.0 + b * .40;
        if ((b + s) % 2 === 0) addSealedJar(g, bx2, sy + .025, .04, (b + s) % 3 === 0, .72);
        else addFlask(g, bx2, sy + .025, .04, b + s * 2, .78);
      }
    }
    bx(.06, 2.34, .05, MAT.cabFrame, 0, 1.34, .36, g);
    const doorL = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.30), MAT.cabGlass);
    doorL.position.set(-.65, 1.34, .37); g.add(doorL);
    const doorR = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.30), MAT.cabGlass);
    doorR.position.set( .65, 1.34, .37); g.add(doorR);
    bx(.028, .36, .04, MAT.chrome, -.08, 1.34, .40, g);
    bx(.028, .36, .04, MAT.chrome,  .08, 1.34, .40, g);

    addSolidBox(x, z, rotY ? .85 : 2.8, rotY ? 2.8 : .85);
    addContactShadow(x, z, rotY ? .9 : 2.8, rotY ? 2.8 : .9);
  }
  buildCabinet(-ROOM_W / 2 + .55, -6.5, Math.PI / 2);
  buildCabinet(-ROOM_W / 2 + .55, -10.5, Math.PI / 2);
  buildCabinet( ROOM_W / 2 - .55,  4.8, -Math.PI / 2);
  buildCabinet( ROOM_W / 2 - .55, -8.5, -Math.PI / 2);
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
      lastPlaceName = '';
      showPlaceToast(placeName());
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
    for (const ws of waterStreaks) {
      const cy = (t * 2.1 + ws.phase) % 1;
      ws.sp.position.y = ws.baseY - cy * .28;
      ws.sp.material.opacity = .24 + Math.sin(cy * Math.PI) * .18;
    }
    if (vaultBSpecimen) {
      vaultBSpecimen.position.y = 1.50 + Math.sin(t * 1.4) * .045;
      vaultBSpecimen.rotation.y = t * .35;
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
    showPlaceToast(pname);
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
