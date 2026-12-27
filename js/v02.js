// v0.2: crew follow + conversations, 4-seat ATV, raft boat, whole-team map travel.
import * as THREE from 'three';
import { heightAt, walkable, inland, SITES, solids } from './island.js';
import { buildATV, buildRaft, Particles, EngineSound } from './vehicles.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';

const $ = s => document.querySelector(s);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp = THREE.MathUtils.clamp;

export function createV2(ctx) {
  let t = 0;
  const { scene, camera, controls, hero, friends, landmarks } = ctx;
  const groundY = ctx.groundY, onDock = ctx.onDock;
  const D = landmarks.dock, DX = SITES.dock.x;

  // ---------- vehicles ----------
  const atv = { kind: 'atv', obj: buildATV(), x: 0, z: 0, h: 0, speed: 0, steer: 0, pitch: 0, roll: 0, bob: 0, solid: { x: 0, z: 0, r: 1.9 } };
  const boat = { kind: 'boat', obj: buildRaft(), x: 0, z: 0, h: 0, speed: 0, steer: 0, roll: 0 };
  scene.add(atv.obj); scene.add(boat.obj);
  solids.push(atv.solid);
  // ATV parked on the shore just west of the dock landing, raft moored on the east side of the dock
  const shoreZ = D.z0;
  function parkATV(x, z, h) { atv.x = x; atv.z = z; atv.h = h; atv.speed = 0; atv.steer = 0; syncATV(0); }
  function findSpot(cx, cz, rMin, rMax, ok) {
    for (let r = rMin; r <= rMax; r += 1) for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      if (heightAt(x, z) < 1.0 || inland(x, z) < .05) continue;
      let good = true;
      for (const [ox, oz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]) if (!walkable(x + ox, z + oz) && !(ox === 0 && oz === 0 && false)) { if (!(Math.hypot(x + ox - atv.solid.x, z + oz - atv.solid.z) < atv.solid.r && walkableIgnoringATV(x + ox, z + oz))) { good = false; break; } }
      if (good && (!ok || ok(x, z))) return { x, z };
    }
    return null;
  }
  function walkableIgnoringATV(x, z) { if (heightAt(x, z) < .35) return false; for (const s of solids) if (s !== atv.solid && Math.hypot(x - s.x, z - s.z) < s.r) return false; return true; }
  const dockATV = findSpot(DX - 9, shoreZ - 7, 0, 8) || { x: DX - 9, z: shoreZ - 8 };
  parkATV(dockATV.x, dockATV.z, Math.PI * .85);
  const BOAT_Y = .38;
  boat.x = DX + 3.45; boat.z = D.end - 4.8; boat.h = Math.PI; boatHome = { x: boat.x, z: boat.z };
  var boatHome;

  const dust = new Particles(scene, 90, { color: 0xb9a98a, size: 1.6, opacity: .55 });
  const wake = new Particles(scene, 160, { color: 0xf4fbff, size: 1.3, opacity: .7 });
  // subtle flat foam V-wake behind the outboard, only visible while the raft is moving
  const wakePlane = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    for (const sx of [-1, 1]) {
      const grd = g.createLinearGradient(0, 0, 0, 256);
      grd.addColorStop(0, 'rgba(255,255,255,.85)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = grd; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(128, 6); g.lineTo(128 + sx * 100, 250); g.stroke();
    }
    const mid = g.createLinearGradient(0, 0, 0, 256); mid.addColorStop(0, 'rgba(255,255,255,.5)'); mid.addColorStop(.7, 'rgba(255,255,255,0)');
    g.fillStyle = mid; g.beginPath(); g.moveTo(128, 6); g.lineTo(200, 250); g.lineTo(56, 250); g.closePath(); g.fill();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, .03, -5.4); m.visible = false; m.renderOrder = 2; boat.obj.add(m); return m;
  })();
  let wakeK = 0;
  function updateWakePlane(dt) {
    const sp = mode === 'boat' ? Math.abs(boat.speed) : 0;
    const want = sp > .3 ? Math.min(1, (sp - .3) / 3) : 0;
    wakeK += (want - wakeK) * (1 - Math.exp(-dt * 2.5));
    if (wakeK < .01) wakeK = 0;
    wakePlane.visible = wakeK > 0;
    wakePlane.material.opacity = .6 * wakeK;
    wakePlane.scale.set(.55 + .45 * wakeK, .35 + .65 * wakeK, 1);
    wakePlane.position.z = -1.9 - 3.5 * wakePlane.scale.y;
  }
  const sndATV = new EngineSound('atv'), sndBoat = new EngineSound('boat');

  // markers: bobbing icons above ATV and raft
  function marker(color, draw) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = color; g.stroke();
    draw(g);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: true, transparent: true, opacity: .82 })); s.scale.set(.68, .68, 1); scene.add(s); return s;
  }
  const atvMark = marker('#d9a514', g => { g.fillStyle = '#3b4326'; g.fillRect(22, 58, 84, 26); g.fillRect(36, 40, 56, 22); g.fillStyle = '#111'; g.beginPath(); g.arc(42, 88, 13, 0, 7); g.arc(86, 88, 13, 0, 7); g.fill(); });
  const boatMark = marker('#2f86d6', g => { g.fillStyle = '#233'; g.beginPath(); g.moveTo(24, 62); g.lineTo(104, 62); g.lineTo(88, 86); g.lineTo(40, 86); g.closePath(); g.fill(); g.fillStyle = '#d9a514'; g.fillRect(60, 36, 6, 28); g.beginPath(); g.moveTo(66, 36); g.lineTo(92, 50); g.lineTo(66, 56); g.fill(); });

  // contact shadows
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.55, 'rgba(0,0,0,.32)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function blob(sx, sz) { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; scene.add(m); return m; }
  const blobs = [hero, ...friends].map(() => blob(1.05, 1.05));
  const atvBlob = blob(3.0, 4.2);

  let mode = 'foot'; // foot | atv | boat | pass_atv | pass_boat
  const remoteDrivers = { atv: null, boat: null };
  const remoteSeats = new Map(); // figRoot -> { kind, seatKey }
  let myPassSeat = 'pip';
  const vehListeners = new Set();
  function emitVeh(ev) { for (const fn of vehListeners) try { fn(ev); } catch (e) {} }
  function seatTakenByRemote(kind, seatKey) {
    for (const s of remoteSeats.values()) if (s.kind === kind && s.seatKey === seatKey) return true;
    return false;
  }
  function refreshSeatVisibility(kind) {
    for (const f of friends) {
      const sk = seatOf[f.info.id];
      const taken = seatTakenByRemote(kind, sk) || (mode === 'pass_' + kind && myPassSeat === sk);
      f.fig.root.visible = !taken;
    }
  }
  function restoreCrewVisibility() { for (const f of friends) f.fig.root.visible = true; }
  // (t declared above)

  // ---------- seating ----------
  const seatOf = { james: 'james', michael: 'michael', nathan: 'nathan', pip: 'pip' };
  function seatCrew(v) {
    const seats = v.obj.userData.seats;
    const all = [[hero, 'driver', true], ...friends.map(f => [f, seatOf[f.info.id], false])];
    for (const [w, key, drv] of all) {
      const s = seats[key];
      if (w.fig.root.parent !== v.obj) v.obj.add(w.fig.root);
      // seat cushion top ~ s.y + .06; seated pelvis ~ .40 above root after sit -> root a bit lower than cushion
      w.fig.root.position.set(s[0], s[1] - .36, s[2] - .06); w.fig.root.rotation.set(0, 0, 0);
      w.seated = true; w.driver = drv;
    }
    refreshSeatVisibility(v === atv ? 'atv' : 'boat');
  }
  function unseatCrew() {
    for (const w of [hero, ...friends]) { if (w.fig.root.parent !== scene) scene.add(w.fig.root); w.seated = false; w.fig.root.rotation.set(0, w.heading, 0); }
    restoreCrewVisibility();
  }
  function enterPassenger(kind, seatKey = 'pip') {
    const v = kind === 'atv' ? atv : boat;
    myPassSeat = seatKey || 'pip';
    mode = kind === 'atv' ? 'pass_atv' : 'pass_boat';
    const s = v.obj.userData.seats[myPassSeat] || v.obj.userData.seats.pip;
    if (hero.fig.root.parent !== v.obj) v.obj.add(hero.fig.root);
    hero.fig.root.position.set(s[0], s[1] - .36, s[2] - .06); hero.fig.root.rotation.set(0, 0, 0);
    hero.seated = true; hero.driver = false;
    refreshSeatVisibility(kind);
    controls.snapBehind(v.h); controls.dist = kind === 'atv' ? 7.2 : 8;
    Voice.play(kind === 'atv' ? 'mp_ride' : 'mp_ride');
    updateButtons();
    emitVeh({ type: 'enter_pass', kind, seatKey: myPassSeat });
  }
  function exitPassenger() {
    if (mode !== 'pass_atv' && mode !== 'pass_boat') return;
    const kind = mode === 'pass_atv' ? 'atv' : 'boat';
    mode = 'foot';
    if (hero.fig.root.parent !== scene) scene.add(hero.fig.root);
    hero.seated = false; hero.driver = false; hero.fig.root.rotation.set(0, hero.heading, 0);
    restoreCrewVisibility();
    if (kind === 'atv') {
      let spot = null;
      for (const [lx, lz] of [[2.4, 0], [-2.4, 0], [0, -3.2], [0, 3.2], [2.6, -2], [-2.6, -2]]) {
        const x = atv.x + Math.cos(atv.h) * lx + Math.sin(atv.h) * lz, z = atv.z - Math.sin(atv.h) * lx + Math.cos(atv.h) * lz;
        if (walkableIgnoringATV(x, z) || onDock(x, z)) { spot = { x, z }; break; }
      }
      if (!spot) spot = { x: atv.x, z: atv.z + 3 };
      hero.place(spot.x, spot.z, atv.h + Math.PI / 2);
      Voice.play('atv_out');
    } else {
      hero.place(DX, D.end - 4, Math.PI);
      Voice.play('boat_out');
    }
    controls.snapBehind(hero.heading); controls.dist = 3.1;
    updateButtons();
    emitVeh({ type: 'exit_pass', kind });
  }
  function seatRemote(figRoot, kind, seatKey) {
    const v = kind === 'atv' ? atv : boat;
    const s = v.obj.userData.seats[seatKey] || v.obj.userData.seats.pip;
    if (figRoot.parent !== v.obj) v.obj.add(figRoot);
    figRoot.position.set(s[0], s[1] - .36, s[2] - .06); figRoot.rotation.set(0, 0, 0);
    remoteSeats.set(figRoot, { kind, seatKey });
    if (mode === kind || mode === 'pass_' + kind) refreshSeatVisibility(kind);
  }
  function unseatRemote(figRoot) {
    const prev = remoteSeats.get(figRoot);
    remoteSeats.delete(figRoot);
    if (figRoot.parent !== scene) scene.add(figRoot);
    if (prev && (mode === prev.kind || mode === 'pass_' + prev.kind)) refreshSeatVisibility(prev.kind);
  }
  function setRemoteDriver(kind, peerId) {
    remoteDrivers[kind] = peerId || null;
    if (kind === 'atv') atv.solid.r = (mode === 'atv' || remoteDrivers.atv) ? 0 : 1.9;
  }
  function setRemoteVehicle(kind, st) {
    if (!st) return;
    if (kind === 'atv' && mode !== 'atv') {
      atv.x = st.x; atv.z = st.z; atv.h = st.h; atv.speed = st.speed || 0;
      atv.solid.x = atv.x; atv.solid.z = atv.z; atv.solid.r = remoteDrivers.atv ? 0 : 1.9;
    } else if (kind === 'boat' && mode !== 'boat') {
      boat.x = st.x; boat.z = st.z; boat.h = st.h; boat.speed = st.speed || 0;
    }
  }

  // ---------- crew follow ----------
  const FORM = { james: [-2.0, -2.0], michael: [2.0, -2.0], nathan: [-1.1, -3.7], pip: [1.1, -3.7] };
  const IDLE = { james: [-2.2, .6], michael: [2.2, .5], nathan: [-1.2, 2.2], pip: [1.2, 2.2] };
  let idleT = 0;
  function slotFor(f, idle) {
    const [lx, lz] = (idle ? IDLE : FORM)[f.info.id];
    // local: +x = hero's left? heading h: forward = (sin h, cos h), right = (-cos h, sin h). Use right vector for lx
    const h = hero.heading, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    return { x: hero.pos.x + rx * lx + fx * lz, z: hero.pos.z + rz * lx + fz * lz };
  }
  function safeSpot(x, z, fallback) {
    if ((onDock(x, z) || walkable(x, z)) && !Number.isNaN(x + z)) return { x, z };
    // search around fallback (hero)
    for (let r = .6; r < 5; r += .6) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const sx = fallback.x + Math.sin(a) * r, sz = fallback.z + Math.cos(a) * r; if ((onDock(sx, sz) || walkable(sx, sz)) && Math.hypot(sx - hero.pos.x, sz - hero.pos.z) > .9) return { x: sx, z: sz }; }
    return { x: fallback.x, z: fallback.z };
  }
  function updateCrew(dt) {
    if (mode !== 'foot') return;
    idleT = hero.speed > .3 ? 0 : idleT + dt;
    const idle = idleT > 2.5;
    for (const f of friends) {
      const s0 = slotFor(f, idle); const s = safeSpot(s0.x, s0.z, hero.pos);
      const dx = s.x - f.pos.x, dz = s.z - f.pos.z, d = Math.hypot(dx, dz);
      const dh0 = Math.hypot(hero.pos.x - f.pos.x, hero.pos.z - f.pos.z);
      if (dh0 > 24) { const p = safeSpot(s0.x, s0.z, hero.pos); f.pos.set(p.x, 0, p.z); f.heading = hero.heading; f.speed = 0; }
      let want = 0;
      if (d > (idle ? .35 : .25)) {
        const catchUp = clamp((dh0 - 3) * .9, 0, 3.2);
        want = Math.min(6.2, Math.max(hero.speed * 1.05, d * 1.8) + catchUp);
        if (d < .8) want = Math.min(want, d * 3);
        const vx = dx / d * want, vz = dz / d * want, a = 1 - Math.exp(-dt * 5);
        f.vx = (f.vx || 0) + (vx - (f.vx || 0)) * a; f.vz = (f.vz || 0) + (vz - (f.vz || 0)) * a;
        const nx = f.pos.x + f.vx * dt, nz = f.pos.z + f.vz * dt;
        const ok = (x, z) => onDock(x, z) || walkable(x, z);
        if (ok(nx, nz)) { f.pos.x = nx; f.pos.z = nz; } else if (ok(nx, f.pos.z)) f.pos.x = nx; else if (ok(f.pos.x, nz)) f.pos.z = nz;
      } else { f.vx = (f.vx || 0) * .8; f.vz = (f.vz || 0) * .8; }
      // separation from player and each other
      const push = (ox, oz, min) => { const px = f.pos.x - ox, pz = f.pos.z - oz, pd = Math.hypot(px, pz); if (pd < min && pd > 1e-4) { const k = (min - pd); const nx = f.pos.x + px / pd * k, nz = f.pos.z + pz / pd * k; if (onDock(nx, nz) || walkable(nx, nz)) { f.pos.x = nx; f.pos.z = nz; } } };
      push(hero.pos.x, hero.pos.z, 1.15);
      for (const o of friends) if (o !== f) push(o.pos.x, o.pos.z, .95);
      f.speed = Math.hypot(f.vx || 0, f.vz || 0);
      let targetH;
      if (f.speed > .35) targetH = Math.atan2(f.vx, f.vz);
      else if (idle || dh0 < 6) targetH = Math.atan2(hero.pos.x - f.pos.x, hero.pos.z - f.pos.z);
      else targetH = f.heading;
      f.heading += angDiff(targetH, f.heading) * (1 - Math.exp(-dt * 5));
      f.pos.y = groundY(f.pos.x, f.pos.z);
      f.fig.root.position.copy(f.pos); f.fig.root.rotation.y = f.heading;
      const runK = clamp((f.speed - 3) / 2.4, 0, 1);
      f.fig.update(dt, f.speed, { stride: .40 + runK * .22, lean: runK * .16 });
    }
  }
  function placeCrewAround(cx, cz, faceX, faceZ, radius = 3.0) {
    const base = Math.atan2(cx - faceX, cz - faceZ); // direction from landmark to centre -> crew stand on that side in an arc
    const offs = [-.85, .85, -.32, .32]; const rads = [radius, radius, radius + 1.4, radius + 1.4];
    friends.forEach((f, i) => {
      let placed = null;
      for (let k = 0; k < 10 && !placed; k++) {
        const a = base + offs[i] + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .3, r = rads[i] + Math.floor(k / 4) * .8;
        const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
        if (!(onDock(x, z) || walkable(x, z))) continue;
        if (friends.some((o, j) => j < i && Math.hypot(o.pos.x - x, o.pos.z - z) < 1.2)) continue;
        if (Math.hypot(hero.pos.x - x, hero.pos.z - z) < 1.3) continue;
        placed = { x, z };
      }
      if (!placed) placed = safeSpot(cx + 1.5 * (i - 1), cz + 2, { x: cx, z: cz });
      f.pos.set(placed.x, groundY(placed.x, placed.z), placed.z); f.heading = Math.atan2(faceX - f.pos.x, faceZ - f.pos.z);
      f.vx = f.vz = 0; f.speed = 0; f.fig.root.position.copy(f.pos); f.fig.root.rotation.y = f.heading;
    });
    idleT = 3;
  }

  // ---------- conversations + Audio-First Talk-Back (Charlie + James, Michael, Nathan, Pip) ----------
  const bub = $('#talkbub'); let bubW = null, bubT = 0;
  const queue = []; let banTimer = 22 + Math.random() * 10, banN = 0, lastSpoke = -1e9;
  const rot = {};
  const VOICE_FRIEND = { j: 'james', m: 'michael', t: 'nathan', p: 'pip' };
  const FRIEND_VOICE = { james: 'j', michael: 'm', nathan: 't', pip: 'p' };
  const FRIEND_COLOR = { james: '#5f6b34', michael: '#7f786a', nathan: '#e85a1b', pip: '#2f86d6' };
  function pick(list) { const k = list.join('|'); rot[k] = ((rot[k] ?? -1) + 1) % list.length; return list[rot[k]]; }
  function friendById(id) { return friends.find(f => f.info.id === id); }
  function say(id, o = {}) {
    const L = LINES[id]; if (!L) return;
    let w = null, who = null, img = null;
    if (L.v === 'c') {
      w = hero; who = 'charlie'; img = 'assets/concepts/card-scout.jpg';
    } else if (VOICE_FRIEND[L.v]) {
      w = friendById(VOICE_FRIEND[L.v]);
      if (w) { who = w.info.id; img = w.info.card || 'assets/concepts/card-pip.jpg'; }
    }
    Voice.play(id);
    if (w) {
      bub.querySelector('img').src = img;
      bub.querySelector('span').textContent = L.t;
      bub.dataset.who = who;
      bub.classList.add('on');
      bubW = w; bubT = 0; bubHold = false;
    }
    lastSpoke = t;
  }
  let bubHold = false;

  // ---- Talk-Back option sets (3 big picture + color-coded choices read aloud automatically) ----
  const TB_SETS = {
    explore: [
      { id: 'atv',   icon: '🏎️', label: 'Drive ATV!',    o: 'tb_o_atv',   c: 'tb_c_atv',   r: 'tb_r_atv'   },
      { id: 'dig',   icon: '⛏️', label: 'Dig treasure!', o: 'tb_o_dig',   c: 'tb_c_dig',   r: 'tb_r_dig'   },
      { id: 'hi5',   icon: '✋',  label: 'High five!',    o: 'tb_o_hi5',   c: 'tb_c_hi5',   r: 'tb_r_hi5'   },
    ],
    lab: [
      { id: 'lab',   icon: '🧪', label: 'Bunker lab!',   o: 'tb_o_lab',   c: 'tb_c_lab',   r: 'tb_r_lab'   },
      { id: 'sci',   icon: '🔬', label: 'Cool science!', o: 'tb_o_sci',   c: 'tb_c_sci',   r: 'tb_r_sci'   },
      { id: 'cool',  icon: '😎', label: 'So cool!',      o: 'tb_o_cool',  c: 'tb_c_cool',  r: 'tb_r_cool'  },
    ],
    camp: [
      { id: 'smore', icon: '🔥', label: "Make s'mores!", o: 'tb_o_smore', c: 'tb_c_smore', r: 'tb_r_smore' },
      { id: 'boat',  icon: '🚤', label: 'Ride boat!',    o: 'tb_o_boat',  c: 'tb_c_boat',  r: 'tb_r_boat'  },
      { id: 'team',  icon: '⭐', label: 'Best team!',    o: 'tb_o_team',  c: 'tb_c_team',  r: 'tb_r_team'  },
    ],
    fun: [
      { id: 'race',  icon: '🏃', label: 'Race me!',      o: 'tb_o_race',  c: 'tb_c_race',  r: 'tb_r_race'  },
      { id: 'spook', icon: '👻', label: 'Spooky?',       o: 'tb_o_spook', c: 'tb_c_spook', r: 'tb_r_spook' },
      { id: 'thx',   icon: '❤️', label: 'Thanks!',       o: 'tb_o_thx',   c: 'tb_c_thx',   r: 'tb_r_thx'   },
    ],
  };
  const TB_KEYS = ['explore', 'lab', 'camp', 'fun'];
  let tbRot = 0;

  // Build #talkback DOM once
  let tbEl = document.getElementById('talkback');
  if (!tbEl) {
    tbEl = document.createElement('div');
    tbEl.id = 'talkback';
    tbEl.setAttribute('aria-label', 'Choose what Charlie says back');
    tbEl.innerHTML =
      '<div class="tb-head">' +
        '<div class="tb-who"><img alt=""><span class="tb-name"></span></div>' +
        '<div class="tb-ctrls">' +
          '<button type="button" class="tb-replay" aria-label="Read options again">🔊</button>' +
          '<button type="button" class="tb-close" aria-label="Close">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="tb-opts"></div>';
    document.body.appendChild(tbEl);
  }
  const tbOptsEl = tbEl.querySelector('.tb-opts');
  const tbImgEl = tbEl.querySelector('.tb-who img');
  const tbNameEl = tbEl.querySelector('.tb-name');
  const tbReplayEl = tbEl.querySelector('.tb-replay');
  const tbCloseEl = tbEl.querySelector('.tb-close');

  let tbOpen = false;
  let tbFriend = null;
  let tbOptions = [];
  let tbReadQueue = []; // array of { lineId, optIndex } (-1 for prompt)
  let tbReadingIdx = -1;
  let tbActiveReadLine = null;
  let pendingTalkBack = null; // { friend, waitForId }
  let pendingFriendReply = null; // { charlieLineId, replyId }

  function setReadingHighlight(idx) {
    tbReadingIdx = idx;
    const btns = tbOptsEl.querySelectorAll('.tb-opt');
    btns.forEach((b, i) => b.classList.toggle('reading', i === idx));
  }

  function advanceTalkBackReadout() {
    if (!tbOpen) return;
    if (!tbReadQueue.length) {
      tbActiveReadLine = null;
      setReadingHighlight(-1);
      return;
    }
    const next = tbReadQueue.shift();
    tbActiveReadLine = next.lineId;
    setReadingHighlight(next.optIndex);
    Voice.play(next.lineId);
  }

  function startTalkBackReadout(skipPrompt = false) {
    if (!tbOpen || !tbOptions.length) return;
    tbReadQueue = [];
    if (!skipPrompt && LINES.tb_prompt) tbReadQueue.push({ lineId: 'tb_prompt', optIndex: -1 });
    tbOptions.forEach((opt, idx) => tbReadQueue.push({ lineId: opt.o, optIndex: idx }));
    advanceTalkBackReadout();
  }

  function closeTalkBack(stopVoice = true) {
    pendingTalkBack = null;
    tbReadQueue = [];
    tbActiveReadLine = null;
    setReadingHighlight(-1);
    if (!tbOpen) return;
    tbOpen = false;
    tbFriend = null;
    tbEl.classList.remove('on');
    document.body.classList.remove('talkback-open');
    if (stopVoice) Voice.stop();
  }

  function pickTalkBackOption(idx) {
    if (!tbOpen || !tbFriend || !tbOptions[idx]) return;
    const opt = tbOptions[idx];
    const f = tbFriend;
    const fv = FRIEND_VOICE[f.info.id] || 'j';
    const replyId = opt.r + '_' + fv;
    closeTalkBack(false);
    queue.length = 0;
    // Charlie speaks in his boy voice with a speech bubble over Charlie
    pendingFriendReply = LINES[replyId] ? { charlieLineId: opt.c, replyId } : null;
    say(opt.c);
    lastSpoke = t;
    banTimer = Math.max(banTimer, 22);
  }

  function chooseTalkBackSet() {
    if (document.body.classList.contains('in-lab')) return TB_SETS.lab;
    const s = ctx.nearestSite ? ctx.nearestSite(1.3) : null;
    if (s === 'bunker' && tbRot % 2 === 0) { tbRot++; return TB_SETS.lab; }
    if ((s === 'camp' || mode === 'boat') && tbRot % 2 === 0) { tbRot++; return TB_SETS.camp; }
    const key = TB_KEYS[tbRot++ % TB_KEYS.length];
    return TB_SETS[key];
  }

  function openTalkBack(f) {
    if (!f || !started() || ctx.phase() !== 'play') return;
    if (document.getElementById('mapov')?.classList.contains('on')) return;
    tbFriend = f;
    tbOptions = chooseTalkBackSet();
    tbImgEl.src = f.info.card || 'assets/concepts/card-pip.jpg';
    tbNameEl.textContent = f.info.name;
    tbEl.style.setProperty('--tb-accent', FRIEND_COLOR[f.info.id] || '#2f86d6');
    tbOptsEl.innerHTML = '';
    tbOptions.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tb-opt tb-c' + (i + 1);
      btn.dataset.idx = String(i);
      btn.setAttribute('aria-label', (i + 1) + ': ' + opt.label);
      btn.innerHTML = '<span class="tb-num">' + (i + 1) + '</span><span class="tb-ico">' + opt.icon + '</span><span class="tb-lbl">' + opt.label + '</span>';
      btn.addEventListener('click', (e) => { e.stopPropagation(); pickTalkBackOption(i); });
      tbOptsEl.appendChild(btn);
    });
    tbOpen = true;
    tbEl.classList.add('on');
    document.body.classList.add('talkback-open');
    startTalkBackReadout(false);
  }

  tbReplayEl.addEventListener('click', (e) => { e.stopPropagation(); startTalkBackReadout(true); });
  tbCloseEl.addEventListener('click', (e) => { e.stopPropagation(); closeTalkBack(true); });

  Voice.on((ev, id) => {
    if (ev === 'ended') {
      if (bubW) bubT = .9;
      if (pendingTalkBack && pendingTalkBack.waitForId === id) {
        const pf = pendingTalkBack.friend;
        pendingTalkBack = null;
        setTimeout(() => { if (!tbOpen && started() && ctx.phase() === 'play') openTalkBack(pf); }, 180);
        return;
      }
      if (pendingFriendReply && pendingFriendReply.charlieLineId === id) {
        const rid = pendingFriendReply.replyId;
        pendingFriendReply = null;
        setTimeout(() => { if (!tbOpen && started() && ctx.phase() === 'play') say(rid); }, 260);
        return;
      }
      if (tbOpen && tbActiveReadLine === id) {
        tbActiveReadLine = null;
        setTimeout(() => { if (tbOpen) advanceTalkBackReadout(); }, 180);
      }
    }
  });

  function updateBubble(dt) {
    if (!bubW) return;
    if (bubT > 0) { bubT -= dt; if (bubT <= 0) { bub.classList.remove('on'); bubW = null; return; } }
    const p = bubW.fig.root.getWorldPosition(new THREE.Vector3()); p.y += 2.05; p.project(camera);
    let sx = (p.x * .5 + .5) * innerWidth, sy = (-p.y * .5 + .5) * innerHeight;
    const bw = bub.offsetWidth / 2, topSafe = (innerHeight < 500 || innerWidth < 900) ? 84 : 104;
    sx = clamp(sx, bw + 10, innerWidth - bw - 10); sy = clamp(sy, topSafe + bub.offsetHeight, innerHeight - 16);
    bub.style.left = sx + 'px'; bub.style.top = sy + 'px';
    if (p.z > 1) bub.style.opacity = '0'; else bub.style.opacity = '';
  }
  const SITE_KEY = { dock: 'dock', camp: 'camp', ruins: 'ruins', charlie: 'charlie', bunker: 'bunker', facility: 'fac' };
  function siteLines(fid, site) {
    const k = SITE_KEY[site]; const out = [];
    if (k) for (const n of [1, 2]) { const id = fid + '_' + k + n; if (LINES[id]) out.push(id); }
    return out.length ? out : [fid + '_g1', fid + '_g2', fid + '_g3'];
  }
  let talkN = 0;
  // Talk: a friend chats, then automatically opens the audio-first Talk-Back panel so Charlie can reply!
  function talk(f) {
    closeTalkBack(false);
    queue.length = 0;
    if (!f) { f = friends[talkN++ % friends.length]; }
    const fid = f.info.id;
    let id;
    if (mode === 'atv') id = pick([fid + '_atv1', fid + '_atv2']);
    else if (mode === 'boat') id = pick([fid + '_boat1', fid + '_boat2']);
    else { const s = ctx.nearestSite(1.3); const site = s ? siteLines(fid, s) : []; id = pick([...site, fid + '_g1', fid + '_g2']); }
    pendingTalkBack = { friend: f, waitForId: id };
    say(id);
  }
  function arriveChat(site) {
    if (tbOpen || pendingTalkBack) return;
    queue.length = 0;
    const order = [...friends].sort(() => Math.random() - .5);
    const a = order[0], b = order[1];
    const la = siteLines(a.info.id, site);
    say(pick(la));
    queue.push({ id: pick(siteLines(b.info.id, site).concat([b.info.id + '_g1'])), delay: .6 });
  }
  let arriveT = null;
  function scheduleArrive(site) { arriveT = { site, at: t + 2.2 }; }
  function updateChat(dt) {
    // Auto-dismiss Talk-Back if Charlie walks far away from the friend on foot or leaves play phase
    if (tbOpen) {
      if (ctx.phase() !== 'play') { closeTalkBack(true); }
      else if (mode === 'foot' && tbFriend) {
        const d = Math.hypot(hero.pos.x - tbFriend.pos.x, hero.pos.z - tbFriend.pos.z);
        if (d > 8.5) closeTalkBack(true);
      }
    }
    if (arriveT && t >= arriveT.at) { const s = arriveT.site; arriveT = null; if (!Voice.busy && !tbOpen) arriveChat(s); else arriveT = { site: s, at: t + 1 }; }
    if (queue.length && !Voice.busy && !arriveT && !tbOpen) { const q = queue[0]; q.delay -= dt; if (q.delay <= 0) { queue.shift(); say(q.id); } }
    // ambient banter (never interrupts Talk-Back)
    banTimer -= dt;
    if (banTimer <= 0) {
      banTimer = 26 + Math.random() * 16;
      if (!Voice.busy && !queue.length && !tbOpen && !pendingTalkBack && started() && ctx.phase() === 'play' && t - lastSpoke > 10) {
        banN = banN % 6 + 1; say('ban_' + banN + 'a'); queue.push({ id: 'ban_' + banN + 'b', delay: .5 });
      }
    }
  }
  const started = () => ctx.started();

  // ---------- enter / exit ----------
  function dist2(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }
  function nearATV() { return mode === 'foot' && dist2(hero.pos.x, hero.pos.z, atv.x, atv.z) < 4.2; }
  function nearBoatBoard() { return mode === 'foot' && ((onDock(hero.pos.x, hero.pos.z) && hero.pos.z > D.z0 + 2) || (remoteDrivers.boat && dist2(hero.pos.x, hero.pos.z, boat.x, boat.z) < 7)); }
  function nearDockExit() { return mode === 'boat' && dist2(boat.x, boat.z, DX, D.end - 5) < 9; }
  function enterATV() {
    mode = 'atv'; atv.speed = 0; seatCrew(atv); controls.snapBehind(atv.h); controls.dist = 7.2;
    atv.solid.r = 0; sndATV.ensure(); Voice.play('atv_in'); updateButtons(); emitVeh({ type: 'enter', kind: 'atv' });
  }
  function exitATV() {
    // step out on the left side, or any free spot around
    let spot = null;
    for (const [lx, lz] of [[2.4, 0], [-2.4, 0], [0, -3.2], [0, 3.2], [2.6, -2], [-2.6, -2]]) {
      const x = atv.x + Math.cos(atv.h) * lx + Math.sin(atv.h) * lz, z = atv.z - Math.sin(atv.h) * lx + Math.cos(atv.h) * lz;
      if (walkableIgnoringATV(x, z) || onDock(x, z)) { spot = { x, z }; break; }
    }
    if (!spot) spot = { x: atv.x, z: atv.z + 3 };
    mode = 'foot'; atv.speed = 0; unseatCrew(); atv.solid.r = 1.9;
    hero.place(spot.x, spot.z, atv.h + Math.PI / 2); controls.snapBehind(hero.heading); controls.dist = 3.1;
    placeCrewAround(hero.pos.x, hero.pos.z, hero.pos.x + Math.sin(hero.heading) * 5, hero.pos.z + Math.cos(hero.heading) * 5, 2.4);
    Voice.play('atv_out'); updateButtons(); emitVeh({ type: 'exit', kind: 'atv' });
  }
  function enterBoat() {
    mode = 'boat'; boat.speed = 0; boat.x = boatHome.x; boat.z = boatHome.z; boat.h = Math.PI;
    seatCrew(boat); controls.snapBehind(boat.h); controls.dist = 8;
    sndBoat.ensure(); Voice.play('boat_in'); hintT = 7; updateButtons(); emitVeh({ type: 'enter', kind: 'boat' });
  }
  function exitBoat() {
    mode = 'foot'; boat.speed = 0; boat.x = boatHome.x; boat.z = boatHome.z; boat.h = Math.PI; unseatCrew();
    hero.place(DX, D.end - 4, Math.PI); controls.snapBehind(hero.heading); controls.dist = 3.1;
    placeCrewAround(hero.pos.x, hero.pos.z, hero.pos.x, hero.pos.z - 6, 2.2); // crew step off the raft onto the dock beside the explorer
    Voice.play('boat_out'); updateButtons(); emitVeh({ type: 'exit', kind: 'boat' });
  }
  let hintT = 0, hintSaid = false;
  function returnToDock() { if (mode !== 'boat') return; boat.x = boatHome.x; boat.z = boatHome.z; boat.h = Math.PI; boat.speed = 0; controls.snapBehind(boat.h); }

  // ---------- driving ----------
  function axis() {
    let f = controls.move.y, s = controls.move.x;
    if (controls.keys.KeyW || controls.keys.ArrowUp) f += 1; if (controls.keys.KeyS || controls.keys.ArrowDown) f -= 1;
    if (controls.keys.KeyA || controls.keys.ArrowLeft) s -= 1; if (controls.keys.KeyD || controls.keys.ArrowRight) s += 1;
    return { f: clamp(f, -1, 1), s: clamp(s, -1, 1) };
  }
  const boost = () => ctx.runHeld() || controls.keys.ShiftLeft || controls.keys.ShiftRight;
  function terrainOK(x, z) { return heightAt(x, z) > .55 && walkableIgnoringATV(x, z) && !onDock(x, z); }
  function updateATV(dt) {
    const { f, s } = axis();
    const top = boost() ? 13 : 8.5;
    if (f > .05) { const target = top * f; atv.speed += (target - atv.speed) * (1 - Math.exp(-dt * (atv.speed < target ? 1.1 : 2.5))); }
    else if (f < -.05) { if (atv.speed > .2) atv.speed -= 14 * -f * dt * 1.2 + 6 * dt; else atv.speed += (-3.2 * -f - atv.speed) * (1 - Math.exp(-dt * 2)); }
    else atv.speed *= Math.exp(-dt * 1.3);
    if (Math.abs(atv.speed) < .02 && Math.abs(f) < .05) atv.speed = 0;
    atv.steer += (s - atv.steer) * (1 - Math.exp(-dt * 6));
    const steerAng = -atv.steer * .55 * (1 - .45 * Math.min(1, Math.abs(atv.speed) / 12));
    const yawRate = atv.speed / 2.36 * Math.tan(steerAng);
    atv.h += yawRate * dt;
    const nx = atv.x + Math.sin(atv.h) * atv.speed * dt, nz = atv.z + Math.cos(atv.h) * atv.speed * dt;
    const fits = (x, z) => { for (const [ox, oz] of [[0, 0], [1.1, 1.7], [-1.1, 1.7], [1.1, -1.7], [-1.1, -1.7], [0, 2], [0, -2], [1.3, 0], [-1.3, 0]]) { const wx = x + Math.cos(atv.h) * ox + Math.sin(atv.h) * oz, wz = z - Math.sin(atv.h) * ox + Math.cos(atv.h) * oz; if (!terrainOK(wx, wz)) return false; } return true; };
    if (fits(nx, nz)) { atv.x = nx; atv.z = nz; }
    else if (fits(nx, atv.z)) { atv.x = nx; atv.speed *= .96; }
    else if (fits(atv.x, nz)) { atv.z = nz; atv.speed *= .96; }
    else atv.speed *= Math.exp(-dt * 8);
    atv.solid.x = atv.x; atv.solid.z = atv.z;
    // dust behind rear wheels
    if (Math.abs(atv.speed) > 1.5) for (const sx of [-1, 1]) if (Math.random() < dt * 30) {
      const bx = atv.x - Math.sin(atv.h) * 1.4 + Math.cos(atv.h) * sx * .92, bz = atv.z - Math.cos(atv.h) * 1.4 - Math.sin(atv.h) * sx * .92;
      dust.emit(new THREE.Vector3(bx, heightAt(bx, bz) + .25, bz), new THREE.Vector3(-Math.sin(atv.h) * atv.speed * .15 + (Math.random() - .5), .6 + Math.random() * .5, -Math.cos(atv.h) * atv.speed * .15 + (Math.random() - .5)), .9 + Math.random() * .6);
    }
    syncATV(dt, yawRate);
    const w = atv.obj.userData.wheels; for (const wh of w) { wh.spin.rotation.x += atv.speed * dt / .42; if (wh.front) wh.pivot.rotation.y = steerAng; }
    driveCamera(dt, atv, 7.2, 3.0, yawRate);
    for (const [wk, drv] of [[hero, true], ...friends.map(x => [x, false])]) wk.fig.sit(dt, { driver: drv });
    sndATV.set(true, atv.speed, 13, f);
    hero.pos.set(atv.x, atv.obj.position.y, atv.z); hero.speed = Math.abs(atv.speed);
  }
  function syncATV(dt, yawRate = 0) {
    const fx = Math.sin(atv.h), fz = Math.cos(atv.h), rx = Math.cos(atv.h), rz = -Math.sin(atv.h);
    const hf = heightAt(atv.x + fx * 1.18, atv.z + fz * 1.18), hb = heightAt(atv.x - fx * 1.18, atv.z - fz * 1.18);
    const hl = heightAt(atv.x - rx * .92, atv.z - rz * .92), hr = heightAt(atv.x + rx * .92, atv.z + rz * .92);
    const gy = (hf + hb + hl + hr) / 4;
    const tp = Math.atan2(hf - hb, 2.36), tr = Math.atan2(hr - hl, 1.84);
    const k = 1 - Math.exp(-dt * 8 || 1);
    atv.pitch += (tp - atv.pitch) * k; atv.roll += (tr - atv.roll) * k;
    const bump = (Math.sin(t * 9.3) * .5 + Math.sin(t * 13.7 + 1) * .3) * .025 * Math.min(1, Math.abs(atv.speed) / 4);
    atv.obj.position.set(atv.x, gy + .0 + bump, atv.z);
    atv.obj.rotation.set(0, 0, 0); atv.obj.rotateY(atv.h); atv.obj.rotateX(-atv.pitch); atv.obj.rotateZ(atv.roll + clamp(yawRate * Math.abs(atv.speed) * .012, -.08, .08));
    atv.solid.x = atv.x; atv.solid.z = atv.z;
  }
  function waterOK(x, z) {
    if (heightAt(x, z) > -.35) return false;
    if (Math.hypot(x / 132, z / 100) > 1.75) return false;
    // keep off the dock planks
    if (Math.abs(x - DX) < 2.6 && z > D.z0 - 3 && z < D.end + 1.5) return false;
    return true;
  }
  function updateBoat(dt) {
    const { f, s } = axis();
    const top = boost() ? 11 : 7.5;
    if (f > .05) atv0: { const target = top * f; boat.speed += (target - boat.speed) * (1 - Math.exp(-dt * .9)); }
    else if (f < -.05) { if (boat.speed > .2) boat.speed -= 6 * dt; else boat.speed += (-2.5 - boat.speed) * (1 - Math.exp(-dt * 1.5)); }
    else boat.speed *= Math.exp(-dt * .6);
    boat.steer += (s - boat.steer) * (1 - Math.exp(-dt * 4));
    const yawRate = -boat.steer * (.35 + .9 * Math.min(1, Math.abs(boat.speed) / 5)) * (boat.speed < 0 ? -1 : 1);
    boat.h += yawRate * dt * (Math.abs(boat.speed) < .15 ? .3 : 1);
    // slight drift: velocity direction lags heading
    boat.vh = (boat.vh ?? boat.h) + angDiff(boat.h, boat.vh ?? boat.h) * (1 - Math.exp(-dt * 2.2));
    const nx = boat.x + Math.sin(boat.vh) * boat.speed * dt, nz = boat.z + Math.cos(boat.vh) * boat.speed * dt;
    const fits = (x, z) => waterOK(x, z) && waterOK(x + Math.sin(boat.h) * 2.6, z + Math.cos(boat.h) * 2.6) && waterOK(x - Math.sin(boat.h) * 2.2, z - Math.cos(boat.h) * 2.2);
    if (fits(nx, nz)) { boat.x = nx; boat.z = nz; }
    else if (fits(nx, boat.z)) { boat.x = nx; boat.speed *= .97; }
    else if (fits(boat.x, nz)) { boat.z = nz; boat.speed *= .97; }
    else boat.speed *= Math.exp(-dt * 5);
    // buoyancy + wave roll
    const bob = Math.sin(t * 1.6) * .07 + Math.sin(t * 2.7 + 1.3) * .035;
    boat.roll += ((Math.sin(t * 1.3) * .035 + clamp(yawRate * boat.speed * .05, -.16, .16)) - boat.roll) * (1 - Math.exp(-dt * 3));
    boat.obj.position.set(boat.x, BOAT_Y + bob, boat.z); boat.obj.rotation.set(0, 0, 0); boat.obj.rotateY(boat.h); boat.obj.rotateX(-clamp(boat.speed * .012, -.06, .06) + Math.sin(t * 1.9) * .02); boat.obj.rotateZ(boat.roll);
    boat.obj.userData.prop.rotation.z += dt * (6 + Math.abs(boat.speed) * 6);
    updateWakePlane(dt);
    if (boat.speed > .8) for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) {
      const side = i ? 1 : -1; const bx = boat.x - Math.sin(boat.h) * 2.6 + Math.cos(boat.h) * side * .3, bz = boat.z - Math.cos(boat.h) * 2.6 - Math.sin(boat.h) * side * .3;
      wake.emit(new THREE.Vector3(bx, .05, bz), new THREE.Vector3(-Math.sin(boat.h) * boat.speed * .1 + Math.cos(boat.h) * side * .8, 0, -Math.cos(boat.h) * boat.speed * .1 - Math.sin(boat.h) * side * .8), 1.6 + Math.random());
    }
    driveCamera(dt, boat, 8.5, 3.4, yawRate);
    for (const [wk, drv] of [[hero, true], ...friends.map(x => [x, false])]) wk.fig.sit(dt, { driver: drv });
    sndBoat.set(true, boat.speed, 11, f);
    hero.pos.set(boat.x, 0, boat.z); hero.speed = Math.abs(boat.speed);
    if (hintT > 0) { hintT -= dt; }
    if (!hintSaid && boat.speed > 1 && t - lastSpoke > 6 && !Voice.busy) { hintSaid = true; }
  }
  // chase camera for vehicles
  let camBank = 0;
  function driveCamera(dt, v, base, pull, yawRate) {
    const sp = Math.abs(v.speed);
    if (performance.now() - controls.lastLook > 1800 && controls.lookId === null && sp > .5) { const want = v.h + Math.PI; controls.tYaw += angDiff(want, controls.tYaw) * (1 - Math.exp(-dt * 1.6)); }
    const la = 1 - Math.exp(-dt * 9); controls.yaw += (controls.tYaw - controls.yaw) * la; controls.pitch += (controls.tPitch - controls.pitch) * la;
    const dist = base + pull * Math.min(1, sp / 10);
    const pitch = Math.max(controls.pitch, .2);
    const cp = Math.cos(pitch), dirX = Math.sin(controls.yaw) * cp, dirZ = Math.cos(controls.yaw) * cp, dirY = Math.sin(pitch);
    const vy = v.obj.position.y;
    const tgt = new THREE.Vector3(v.x, vy + 1.5, v.z);
    let cx = tgt.x + dirX * dist, cz = tgt.z + dirZ * dist, cy = tgt.y + dirY * dist;
    cy = Math.max(cy, heightAt(cx, cz) + .6, .6);
    camera.position.set(cx, cy, cz); camera.lookAt(tgt);
    camBank += (clamp(-yawRate * .12, -.07, .07) - camBank) * (1 - Math.exp(-dt * 3));
    camera.rotateZ(camBank);
    const fov = (innerWidth < innerHeight ? 72 : 58) + Math.min(1, sp / 12) * 6; if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  // ---------- team travel (map) ----------
  function disembarkForTravel() { if (mode !== 'foot') { mode = 'foot'; unseatCrew(); atv.solid.r = 1.9; controls.dist = 3.1; } }
  function travelTo(site) {
    const S = SITES[site]; if (!S) return;
    disembarkForTravel();
    if (ctx.onTravel) ctx.onTravel(site);
    $('#mapov').classList.remove('on'); $('#fade').classList.add('on');
    setTimeout(() => {
      let px, pz, fx = S.x, fz = S.z;
      if (site === 'dock') { px = DX; pz = D.z0 - 1.5; hero.place(px, pz, Math.PI); }
      else if (site === 'bunker') { px = S.x; pz = S.z + 5.6; fx = S.x; fz = S.z - 2; hero.place(px, pz, Math.PI); }
      else {
        const tz = S.z;
        // stand on the side facing the island centre, looking at the landmark
        const dx = -S.x, dz = -tz, dl = Math.hypot(dx, dz) || 1;
        let best = null;
        for (let k = 0; k < 16 && !best; k++) { const a = Math.atan2(dx, dz) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .35; for (const r of [S.r * .55, S.r * .75, S.r * .4]) { const x = S.x + Math.sin(a) * r, z = tz + Math.cos(a) * r; if (walkable(x, z)) { best = { x, z }; break; } } }
        if (!best) best = { x: S.x, z: tz + S.r };
        px = best.x; pz = best.z; fx = S.x; fz = tz;
        hero.place(px, pz, Math.atan2(fx - px, fz - pz));
      }
      controls.snapBehind(hero.heading);
      placeCrewAround(px, pz, fx, fz, site === 'dock' ? 3.2 : 3.0);
      // park the ATV nearby on land
      let spot = null;
      if (site === 'dock') spot = dockATV;
      else {
        const back = Math.atan2(px - fx, pz - fz);
        for (let k = 0; k < 20 && !spot; k++) { const a = back + Math.PI / 2 * (k % 2 ? 1 : -1) + (k % 2 ? 1 : -1) * Math.floor(k / 2) * .25; for (const r of [7, 9, 5.5, 11]) { const x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r; if (heightAt(x, z) < 1 || inland(x, z) < .05) continue; let good = true; for (const [ox, oz] of [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6]]) if (!walkableIgnoringATV(x + ox, z + oz)) { good = false; break; } if (good && Math.hypot(x - hero.pos.x, z - hero.pos.z) > 4.5 && friends.every(f => Math.hypot(x - f.pos.x, z - f.pos.z) > 3.2)) { spot = { x, z }; break; } } }
      }
      if (spot) parkATV(spot.x, spot.z, Math.atan2(px - spot.x, pz - spot.z) + Math.PI / 2);
      boat.x = boatHome.x; boat.z = boatHome.z; boat.speed = 0;
      ctx.resetSaid(site);
      setTimeout(() => $('#fade').classList.remove('on'), 150);
      scheduleArrive(site);
    }, 600);
    updateButtons();
  }

  // ---------- buttons ----------
  const action = $('#action'), exitB = $('#exitbtn'), homeB = $('#homebtn'), talkB = $('#talkbtn');
  function updateButtons() {
    if (document.body.classList.contains('in-lab')) return;
    const playing = started() && ctx.phase() === 'play';
    let showAction = false, icon = 'talk';
    if (playing) {
      if (mode === 'foot') {
        if (nearATV()) { showAction = true; icon = 'atv'; }
        else if (nearBoatBoard()) { showAction = true; icon = 'boat'; }
        else showAction = !!(ctx.nearestFriend() || ctx.nearestSite(1.1));
      }
    }
    action.classList.toggle('on', showAction); action.dataset.icon = icon;
    exitB.classList.toggle('on', playing && (mode === 'atv' || mode === 'pass_atv' || mode === 'pass_boat' || (mode === 'boat' && nearDockExit())));
    exitB.dataset.icon = mode === 'boat' ? 'dock' : 'exit';
    homeB.classList.toggle('on', playing && mode === 'boat' && !nearDockExit());
    talkB.classList.toggle('on', playing);
    document.body.classList.toggle('driving', mode !== 'foot');
  }
  function onAction() {
    if (!started() || ctx.phase() !== 'play') return;
    if (mode === 'foot' && nearATV()) return remoteDrivers.atv ? enterPassenger('atv') : enterATV();
    if (mode === 'foot' && nearBoatBoard()) return remoteDrivers.boat ? enterPassenger('boat') : enterBoat();
    if (mode !== 'foot') return;
    const f = ctx.nearestFriend(); if (f) { talk(f); return; }
    const s = ctx.nearestSite(1.1); if (s) Voice.play('at_' + s);
  }
  exitB.addEventListener('click', () => { if (mode === 'atv') exitATV(); else if (mode === 'boat' && nearDockExit()) exitBoat(); else if (mode === 'pass_atv' || mode === 'pass_boat') exitPassenger(); });
  homeB.addEventListener('click', returnToDock);
  talkB.addEventListener('click', () => { if (started() && ctx.phase() === 'play') talk(null); });
  addEventListener('keydown', e => { if (e.code === 'KeyT') talkB.click(); if (e.code === 'KeyQ' && exitB.classList.contains('on')) exitB.click(); });

  // ---------- per-frame ----------
  let lastSite = null, nearSaid = { atv: false, boat: false };
  function update(dt) {
    t += dt;
    if (mode === 'atv' || mode === 'boat') { const v = mode === 'atv' ? atv : boat; for (const w of [hero, ...friends]) if (w.fig.root.parent !== v.obj) seatCrew(v); }
    if (mode === 'atv') updateATV(dt);
    else if (mode === 'boat') updateBoat(dt);
    else if (mode === 'pass_atv') {
      syncATV(dt);
      const w = atv.obj.userData.wheels; for (const wh of w) wh.spin.rotation.x += atv.speed * dt / .42;
      driveCamera(dt, atv, 7.2, 3.0, 0);
      hero.fig.sit(dt, { driver: false });
      hero.pos.set(atv.x, atv.obj.position.y, atv.z); hero.speed = Math.abs(atv.speed);
      sndATV.set(true, atv.speed, 13, 0); sndBoat.set(false, 0, 1, 0);
    } else if (mode === 'pass_boat') {
      const bob = Math.sin(t * 1.6) * .07 + Math.sin(t * 2.7 + 1.3) * .035;
      boat.obj.position.set(boat.x, BOAT_Y + bob, boat.z); boat.obj.rotation.set(0, 0, 0); boat.obj.rotateY(boat.h);
      boat.obj.userData.prop.rotation.z += dt * (6 + Math.abs(boat.speed) * 6);
      updateWakePlane(dt);
      driveCamera(dt, boat, 8.5, 3.4, 0);
      hero.fig.sit(dt, { driver: false });
      hero.pos.set(boat.x, 0, boat.z); hero.speed = Math.abs(boat.speed);
      sndBoat.set(true, boat.speed, 11, 0); sndATV.set(false, 0, 1, 0);
    }
    else {
      if (!document.body.classList.contains('in-lab')) updateCrew(dt);
      syncATV(dt);
      // moored raft bob
      updateWakePlane(dt);
      boat.obj.position.set(boat.x, BOAT_Y + Math.sin(t * 1.4) * .05, boat.z); boat.obj.rotation.set(Math.sin(t * 1.1) * .02, boat.h, Math.sin(t * 1.7) * .03);
      sndATV.set(false, 0, 1, 0); sndBoat.set(false, 0, 1, 0);
    }
    if (mode === 'atv') sndBoat.set(false, 0, 1, 0); if (mode === 'boat') sndATV.set(false, 0, 1, 0);
    dust.update(dt, true); wake.update(dt, false);
    // seated crew in parked? none
    // markers
    const dATV = Math.hypot(hero.pos.x - atv.x, hero.pos.z - atv.z);
    const dBoat = Math.hypot(hero.pos.x - boat.x, hero.pos.z - boat.z);
    atvMark.visible = mode !== 'atv' && dATV > 26 && dATV < 85; atvMark.position.set(atv.x, atv.obj.position.y + 3.1 + Math.sin(t * 2) * .1, atv.z);
    boatMark.visible = mode !== 'boat' && dBoat > 26 && dBoat < 85; boatMark.position.set(boat.x, BOAT_Y + 2.1 + Math.sin(t * 2 + 1) * .1, boat.z);
    // contact shadows
    [hero, ...friends].forEach((w, i) => { const b = blobs[i]; const seated = mode !== 'foot'; b.visible = !seated; if (!seated) { const p = w.fig.root.position; b.position.set(p.x, groundY(p.x, p.z) + .035, p.z); } });
    atvBlob.position.set(atv.x, atv.obj.position.y + .03, atv.z); atvBlob.rotation.z = -atv.h;
    // arrival -> crew suggestion
    if (started() && ctx.phase() === 'play' && mode === 'foot') {
      const s = ctx.nearestSite(.9);
      if (s && s !== lastSite) { if (s !== 'dock' || lastSite !== null) scheduleArrive(s); }
      if (s) lastSite = s; else if (lastSite && !ctx.nearestSite(1.3)) lastSite = null;
      const na = nearATV(), nb = nearBoatBoard();
      if (na && !nearSaid.atv && !Voice.busy) { nearSaid.atv = true; Voice.play('atv_near'); }
      if (!na) nearSaid.atv = false;
      if (nb && !nearSaid.boat && !Voice.busy) { nearSaid.boat = true; Voice.play('boat_near'); }
      if (!nb) nearSaid.boat = false;
    }
    updateChat(dt); updateBubble(dt); updateButtons();
  }

  return {
    update, onAction, travelTo, talk, closeTalkBack, openTalkBack, pickTalkBackOption, talkBackState: () => ({ open: tbOpen, friend: tbFriend ? tbFriend.info.id : null, readingIdx: tbReadingIdx, options: tbOptions.map(o => o.id) }), mode: () => mode, atv, boat,
    friends,
    enterATV, exitATV, enterBoat, exitBoat, returnToDock,
    enterPassenger, exitPassenger, seatRemote, unseatRemote, setRemoteDriver, setRemoteVehicle,
    onVehChange(fn) { vehListeners.add(fn); return () => vehListeners.delete(fn); },
    get remoteDrivers() { return Object.assign({}, remoteDrivers); },
    debug: () => ({ mode, atv: { x: atv.x, z: atv.z, speed: atv.speed, h: atv.h }, boat: { x: boat.x, z: boat.z, speed: boat.speed, h: boat.h }, crew: friends.map(f => ({ id: f.info.id, x: f.pos.x, z: f.pos.z, y: f.pos.y, speed: f.speed })), queue: queue.length, busy: Voice.busy }),
  };
}
