// Touch controls (from the museum): analog joystick lower-left + drag anywhere to look; WASD/arrows + mouse on desktop.
// Third-person: the camera follows behind the explorer, GTA-style, and swings back behind him when he walks.
import { insideSolid } from './island.js';
import * as THREE from 'three';
import { heightAt } from './island.js';

export class Controls {
  constructor(camera, dom, stickEl, knobEl) {
    this.cam = camera; this.dom = dom; this.stick = stickEl; this.knob = knobEl;
    this.yaw = 0; this.pitch = .22; this.tYaw = 0; this.tPitch = .22; this.dist = 3.1; this.curDist = 3.1;
    this.move = new THREE.Vector2(); this.keys = {}; this.enabled = true; this.lastLook = -1e9; this.lastInput = performance.now();
    this.stickId = null; this.lookId = null; this.maxSpeed = 3.2; this.minSpeed = .55;
    const opt = { passive: false };
    stickEl.addEventListener('pointerdown', e => this.stickDown(e), opt);
    dom.addEventListener('pointerdown', e => this.lookDown(e), opt);
    window.addEventListener('pointermove', e => this.pmove(e), opt);
    window.addEventListener('pointerup', e => this.pup(e), opt);
    window.addEventListener('pointercancel', e => this.pup(e), opt);
    window.addEventListener('keydown', e => { this.keys[e.code] = true; this.lastInput = performance.now(); });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    ['gesturestart', 'gesturechange', 'touchmove'].forEach(t => document.addEventListener(t, e => { if (!e.target.closest || !e.target.closest('.scroll')) e.preventDefault(); }, opt));
    dom.addEventListener('wheel', e => { this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * .003, 2, 6); }, { passive: true });
    setInterval(() => this.stick.classList.toggle('idle', performance.now() - this.lastInput > 5000 && this.stickId === null), 500);
  }
  stickDown(e) {
    e.preventDefault(); e.stopPropagation(); if (!this.enabled) return;
    this.stickId = e.pointerId; this.stick.classList.add('active'); this.lastInput = performance.now();
    const r = this.stick.getBoundingClientRect(); this.sc = { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 };
    this.stickMove(e);
  }
  stickMove(e) {
    let dx = e.clientX - this.sc.x, dy = e.clientY - this.sc.y; const d = Math.hypot(dx, dy), R = this.sc.R * .8;
    if (d > R) { dx *= R / d; dy *= R / d; }
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = Math.min(1, d / R), dead = .12, k = m < dead ? 0 : (m - dead) / (1 - dead);
    const v = k <= 0 ? 0 : (this.minSpeed + (this.maxSpeed - this.minSpeed) * Math.pow(k, 1.6)) / this.maxSpeed;
    const ang = Math.atan2(dy, dx); this.move.set(Math.cos(ang) * v, -Math.sin(ang) * v);
  }
  lookDown(e) {
    e.preventDefault();
    if (this.lookId !== null && this.lookId !== e.pointerId) return;
    this.lookId = e.pointerId; try { this.dom.setPointerCapture(e.pointerId); } catch (err) { }
    this.lp = { x: e.clientX, y: e.clientY, t: performance.now(), last: performance.now(), moved: 0 }; this.lastInput = performance.now();
  }
  pmove(e) {
    if (e.pointerId === this.stickId) { e.preventDefault(); this.stickMove(e); this.lastInput = performance.now(); return; }
    if (e.pointerId === this.lookId) {
      e.preventDefault(); const dx = e.clientX - this.lp.x, dy = e.clientY - this.lp.y; this.lp.x = e.clientX; this.lp.y = e.clientY;
      this.lp.moved += Math.abs(dx) + Math.abs(dy);
      if (this.lp.moved > 6 && this.enabled) { const s = e.pointerType === 'mouse' ? .005 : .0075; this.tYaw -= dx * s; this.tPitch = THREE.MathUtils.clamp(this.tPitch + dy * s * .7, -.15, .95); this.lastLook = performance.now(); }
      this.lastInput = performance.now();
    }
  }
  pup(e) {
    if (e.pointerId === this.stickId) { this.stickId = null; this.move.set(0, 0); this.knob.style.transform = ''; this.stick.classList.remove('active'); }
    if (e.pointerId === this.lookId) { const tap = this.lp.moved < 10 && performance.now() - this.lp.t < 450; this.lookId = null; if (tap) { if (this.onTap) this.onTap(e.clientX, e.clientY); else if (this.onWorldTap) this.onWorldTap(e.clientX, e.clientY); } }
  }
  // desired hero velocity (world x,z) from joystick/keys, relative to where the camera looks
  wish() {
    let f = this.move.y, s = this.move.x;
    if (this.enabled) {
      const kv = (this.keys.ShiftLeft || this.keys.ShiftRight) ? 1 : .45;
      if (this.keys.KeyW || this.keys.ArrowUp) f += kv; if (this.keys.KeyS || this.keys.ArrowDown) f -= kv;
      if (this.keys.KeyA || this.keys.ArrowLeft) s -= kv; if (this.keys.KeyD || this.keys.ArrowRight) s += kv;
    } else { f = s = 0; }
    const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    // camera looks along -Z rotated by yaw; forward on screen = away from camera
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    return { x: (-sy * f + cy * s) * this.maxSpeed, z: (-cy * f - sy * s) * this.maxSpeed };
  }
  snapBehind(heading) { this.yaw = this.tYaw = heading + Math.PI; }
  update(dt, hero) {
    // auto-follow: when walking and not dragging, ease the camera round behind the explorer
    if (hero.speed > .4 && performance.now() - this.lastLook > 1400 && this.lookId === null) {
      const want = hero.heading + Math.PI; let d = want - this.tYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.tYaw += d * (1 - Math.exp(-dt * 1.4 * Math.min(1, hero.speed / 1.5)));
    }
    const la = 1 - Math.exp(-dt * 9); this.yaw += (this.tYaw - this.yaw) * la; this.pitch += (this.tPitch - this.pitch) * la;
    const tgt = new THREE.Vector3(hero.pos.x, hero.pos.y + 1.0, hero.pos.z);
    const cp = Math.cos(this.pitch), dirX = Math.sin(this.yaw) * cp, dirZ = Math.cos(this.yaw) * cp, dirY = Math.sin(this.pitch);
    // keep the camera out of buildings
    let full = this.dist;
    // pull the camera in if it would end up inside a wall / building
    for (let d = full; d > 1.1; d -= .3) { const tx = tgt.x + dirX * d, tz = tgt.z + dirZ * d; if (!insideSolid(tx, tz, .35)) { full = d; break; } if (d - .3 <= 1.1) full = 1.1; }
    const want = Math.max(1.1, full - .2); this.curDist += (want - this.curDist) * (1 - Math.exp(-dt * (want < this.curDist ? 14 : 3)));
    const cx = tgt.x + dirX * this.curDist, cz = tgt.z + dirZ * this.curDist; let cyy = tgt.y + dirY * this.curDist;
    cyy = Math.max(cyy, heightAt(cx, cz) + .35);
    this.cam.position.set(cx, cyy, cz); this.cam.lookAt(tgt.x, tgt.y + .1, tgt.z);
  }
}
