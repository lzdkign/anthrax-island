// v0.5: Code-gated real-time multiplayer ("Play Together") inspired by Sneaky Sasquatch's Imaginary Friends.
// - Strictly separate from single-player Play (solo mode never connects to any network).
// - Strict 4-digit code-gated rooms over WSS MQTT (broker.emqx.io with broker.hivemq.com failover) — works across
//   iPhones on 5G/Wi-Fi, MacBooks, and GitHub Pages with zero NAT/STUN failures and zero backend cost.
// - Automatic Sneaky Sasquatch-style Host election (earliest active player hosts time & world sync; seamless handoff).
// - Zero free-text chat: emoji bubbles, wave/high-five animations, "Come here!" 3D beacons, tap-a-friend quick radial,
//   real player-to-player backpack gifting, ATV & boat co-riding, shared dig spots & time-of-day sync.
import * as THREE from 'three';
import { Figure } from './figure.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';

const $ = s => document.querySelector(s);
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const TOPIC_PREFIX = 'anthrax-island/v5/room/';
const MAX_PLAYERS = 4;
const COLORS = ['#ffd23a', '#3aa6d8', '#ff7a5a', '#5fe0a8'];
const COLOR_HEX = [0xffd23a, 0x3aa6d8, 0xff7a5a, 0x5fe0a8];

// ---------- Minimal, zero-dependency MQTT 3.1.1 over WebSocket client ----------
const enc = new TextEncoder(), dec = new TextDecoder();
function mqttStr(s) { const b = enc.encode(s); const out = new Uint8Array(2 + b.length); out[0] = b.length >> 8; out[1] = b.length & 255; out.set(b, 2); return out; }
function mqttVarLen(n) { const a = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; a.push(d); } while (n > 0); return a; }
function mqttPacket(typeFlags, parts) {
  let len = 0; for (const p of parts) len += p.length;
  const vl = mqttVarLen(len);
  const out = new Uint8Array(1 + vl.length + len);
  out[0] = typeFlags; out.set(vl, 1);
  let off = 1 + vl.length;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

class MiniMqtt {
  constructor(topic, clientId, onMsg, onReady, onClose) {
    this.topic = topic; this.clientId = clientId;
    this.onMsg = onMsg; this.onReady = onReady; this.onClose = onClose;
    this.ws = null; this.closed = false; this.ready = false; this.pingT = null; this.brokerIdx = 0;
    this.connect();
  }
  connect() {
    if (this.closed) return;
    const url = BROKERS[this.brokerIdx % BROKERS.length];
    let opened = false;
    const ws = new WebSocket(url, ['mqtt']);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    const failTimer = setTimeout(() => {
      if (!this.ready && !this.closed) { try { ws.close(); } catch (e) {} }
    }, 15000);
    ws.onopen = () => {
      opened = true;
      const vh = new Uint8Array([0, 4, 77, 81, 84, 84, 4, 2, 0, 30]); // MQTT 3.1.1, CleanSession, KeepAlive 30s
      ws.send(mqttPacket(0x10, [vh, mqttStr(this.clientId)]));
    };
    ws.onmessage = ev => {
      const buf = new Uint8Array(ev.data);
      let pos = 0;
      while (pos < buf.length) {
        const type = buf[pos] >> 4;
        let mult = 1, rem = 0, p = pos + 1;
        while (p < buf.length) { const b = buf[p++]; rem += (b & 127) * mult; mult *= 128; if (!(b & 128)) break; }
        const end = p + rem;
        if (type === 2) { // CONNACK
          ws.send(mqttPacket(0x82, [new Uint8Array([0, 1]), mqttStr(this.topic), new Uint8Array([0])]));
        } else if (type === 9) { // SUBACK
          clearTimeout(failTimer);
          this.ready = true;
          this.pingT = setInterval(() => { try { if (ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); } catch (e) {} }, 20000);
          if (this.onReady) this.onReady();
        } else if (type === 3) { // PUBLISH
          const qos = (buf[pos] >> 1) & 3;
          const tlen = (buf[p] << 8) | buf[p + 1];
          let payStart = p + 2 + tlen + (qos ? 2 : 0);
          const text = dec.decode(buf.subarray(payStart, end));
          try { const obj = JSON.parse(text); if (this.onMsg) this.onMsg(obj); } catch (e) {}
        }
        pos = end;
      }
    };
    ws.onclose = () => {
      clearTimeout(failTimer);
      if (this.pingT) { clearInterval(this.pingT); this.pingT = null; }
      const wasReady = this.ready; this.ready = false;
      if (this.closed) return;
      if (!wasReady) { if (!opened) this.brokerIdx++; setTimeout(() => this.connect(), opened ? 600 : 300); }
      else { if (this.onClose) this.onClose(); setTimeout(() => this.connect(), 1000); }
    };
    ws.onerror = () => {};
  }
  publish(obj) {
    if (!this.ready || !this.ws || this.ws.readyState !== 1) return false;
    const payload = enc.encode(JSON.stringify(obj));
    this.ws.send(mqttPacket(0x30, [mqttStr(this.topic), payload]));
    return true;
  }
  close() {
    this.closed = true; this.ready = false;
    if (this.pingT) { clearInterval(this.pingT); this.pingT = null; }
    if (this.ws) { try { if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xe0, 0])); this.ws.close(); } catch (e) {} this.ws = null; }
  }
}

export function createV5(ctx) {
  const { scene, camera, hero, v2, v3, v4, groundY } = ctx;
  const playing = () => ctx.started() && ctx.phase() === 'play';

  // ---------- inject v0.5 styles (code pad, HUD room pill, tap-friend radial) ----------
  const st = document.createElement('style');
  st.textContent = `
    #codepad { position: fixed; inset: 0; z-index: 95; display: none; align-items: center; justify-content: center; background: rgba(14,22,28,.82); backdrop-filter: blur(8px); }
    #codepad.on { display: flex; }
    #codepad .card { position: relative; width: min(350px, 92vw); padding: 20px 18px 18px; border-radius: 26px; background: rgba(250,246,235,.97); border: 4px solid #3aa6d8; box-shadow: 0 18px 46px rgba(0,0,0,.55); display: flex; flex-direction: column; align-items: center; gap: 12px; }
    #codepad .close { position: absolute; top: -14px; right: -14px; width: 44px; height: 44px; border-radius: 50%; border: 3px solid #fff; background: #e05344; color: #fff; font-size: 22px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,.35); }
    #codepad .head { display: flex; align-items: center; gap: 10px; font-size: 28px; }
    #codepad .slots { display: flex; gap: 10px; }
    #codepad .slot { width: 54px; height: 62px; border-radius: 16px; border: 3px solid #c9d6de; background: #fff; display: grid; place-items: center; font-size: 32px; font-weight: 900; color: #1d2a30; box-shadow: inset 0 3px 6px rgba(0,0,0,.08); transition: border-color .15s, transform .15s; }
    #codepad .slot.filled { border-color: #3aa6d8; transform: scale(1.04); }
    #codepad .quick { display: flex; gap: 8px; }
    #codepad .qchip { border: 2px solid #3aa6d8; background: #e6f6fd; color: #165e80; border-radius: 999px; padding: 5px 14px; font-size: 16px; font-weight: 800; cursor: pointer; }
    #codepad .qchip:active { transform: scale(.94); }
    #codepad .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; width: 100%; max-width: 264px; }
    #codepad .kbtn { height: 52px; border-radius: 16px; border: 2px solid #d4dde3; background: #fff; font-size: 24px; font-weight: 800; color: #1d2a30; cursor: pointer; box-shadow: 0 3px 0 #c5d1d9; }
    #codepad .kbtn:active { transform: translateY(2px); box-shadow: 0 1px 0 #c5d1d9; }
    #codepad .kbtn.del { background: #fdecea; color: #b93a2e; border-color: #f3c1bc; }
    #codepad .kbtn.go { background: #43b568; color: #fff; border-color: #2f9451; box-shadow: 0 3px 0 #267841; opacity: .4; pointer-events: none; }
    #codepad .kbtn.go.ready { opacity: 1; pointer-events: auto; }

    #mp-pill { position: fixed; top: calc(14px + var(--safe-t)); left: 50%; transform: translateX(-50%); z-index: 16; display: none; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; border: 3px solid #3aa6d8; background: rgba(250,246,235,.94); color: #1d2a30; font-weight: 900; font-size: 16px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
    #mp-pill.on { display: flex; }
    #mp-pill .dots { display: flex; gap: 5px; }
    #mp-pill .dot { width: 12px; height: 12px; border-radius: 50%; border: 2px solid rgba(0,0,0,.22); }
    #mp-pill .code { letter-spacing: 2px; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 16px; }
    #mp-pill.connecting { border-color: #f0b429; }

    #mp-pop { position: fixed; top: calc(62px + var(--safe-t)); left: 50%; transform: translateX(-50%); z-index: 25; display: none; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 20px; border: 3px solid #3aa6d8; background: rgba(250,246,235,.97); box-shadow: 0 10px 28px rgba(0,0,0,.42); }
    #mp-pop.on { display: flex; }
    #mp-pop button { height: 42px; padding: 0 14px; border-radius: 14px; border: 2px solid #d0dae0; background: #fff; font-size: 18px; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 6px; color: #1d2a30; }
    #mp-pop button.leave { background: #fdecea; border-color: #f2b8b3; color: #b93a2e; }

    #mp-radial { position: fixed; z-index: 24; display: none; gap: 8px; padding: 8px 10px; border-radius: 999px; border: 3px solid #ffd23a; background: rgba(250,246,235,.96); box-shadow: 0 8px 24px rgba(0,0,0,.42); transform: translate(-50%, -115%); }
    #mp-radial.on { display: flex; }
    #mp-radial button { width: 46px; height: 46px; border-radius: 50%; border: 2px solid #e0d6bc; background: #fff; font-size: 24px; cursor: pointer; display: grid; place-items: center; }
    #mp-radial button:active { transform: scale(.9); }

    @media (max-width: 900px), (max-height: 500px) {
      #codepad .card { padding: 12px 14px; gap: 8px; width: min(310px, 90vw); }
      #codepad .slot { width: 44px; height: 48px; font-size: 26px; }
      #codepad .kbtn { height: 40px; font-size: 20px; }
      #mp-pill { top: calc(10px + var(--safe-t)); padding: 4px 11px; font-size: 14px; }
      #mp-pill .code { font-size: 14px; }
      #mp-pill .dot { width: 10px; height: 10px; }
      #mp-pop { top: calc(50px + var(--safe-t)); }
    }
  `;
  document.head.appendChild(st);

  // ---------- Code Pad DOM ----------
  const pad = document.createElement('div');
  pad.id = 'codepad';
  pad.innerHTML = `
    <div class="card">
      <button class="close" aria-label="Close">✕</button>
      <div class="head" aria-hidden="true">🤝 🔑</div>
      <div class="slots">
        <div class="slot" data-i="0"></div>
        <div class="slot" data-i="1"></div>
        <div class="slot" data-i="2"></div>
        <div class="slot" data-i="3"></div>
      </div>
      <div class="quick">
        <button class="qchip" id="mp-quick-1234" type="button">⭐ 1234</button>
      </div>
      <div class="keys">
        <button class="kbtn" data-d="1">1</button><button class="kbtn" data-d="2">2</button><button class="kbtn" data-d="3">3</button>
        <button class="kbtn" data-d="4">4</button><button class="kbtn" data-d="5">5</button><button class="kbtn" data-d="6">6</button>
        <button class="kbtn" data-d="7">7</button><button class="kbtn" data-d="8">8</button><button class="kbtn" data-d="9">9</button>
        <button class="kbtn del" data-act="del" aria-label="Delete">⌫</button>
        <button class="kbtn" data-d="0">0</button>
        <button class="kbtn go" data-act="go" aria-label="Go">▶</button>
      </div>
    </div>
  `;
  document.body.appendChild(pad);

  const pill = document.createElement('button');
  pill.id = 'mp-pill';
  pill.setAttribute('aria-label', 'Multiplayer Room');
  pill.innerHTML = '<span class="code">----</span><span class="dots"></span>';
  document.body.appendChild(pill);

  const pop = document.createElement('div');
  pop.id = 'mp-pop';
  pop.innerHTML = '<button class="copy" type="button">🔗</button><button class="leave" type="button">🚪</button>';
  document.body.appendChild(pop);

  const radial = document.createElement('div');
  radial.id = 'mp-radial';
  radial.innerHTML = '<button data-act="wave" aria-label="Wave">👋</button><button data-act="highfive" aria-label="High Five">🙌</button><button data-act="gift" aria-label="Gift">🎁</button>';
  document.body.appendChild(radial);

  // ---------- Code Pad Interaction ----------
  let digits = '';
  let pendingCode = null;
  function renderPad() {
    pad.querySelectorAll('.slot').forEach((el, i) => {
      el.textContent = digits[i] || '';
      el.classList.toggle('filled', !!digits[i]);
    });
    pad.querySelector('.kbtn.go').classList.toggle('ready', digits.length === 4);
  }
  function openCodePad() {
    digits = ''; renderPad();
    pad.classList.add('on');
    Voice.unlock();
    if (LINES.mp_code) Voice.play('mp_code');
  }
  function closeCodePad() { pad.classList.remove('on'); }
  function confirmCode(code) {
    if (!/^\d{4}$/.test(code)) return;
    pendingCode = code;
    closeCodePad();
    if (ctx.openSuitsForMulti) ctx.openSuitsForMulti(code);
  }

  pad.addEventListener('click', e => {
    if (e.target.closest('.close') || e.target === pad) { closeCodePad(); return; }
    if (e.target.closest('#mp-quick-1234')) { digits = '1234'; renderPad(); return; }
    const k = e.target.closest('.kbtn'); if (!k) return;
    if (k.dataset.d !== undefined && digits.length < 4) { digits += k.dataset.d; renderPad(); }
    else if (k.dataset.act === 'del') { digits = digits.slice(0, -1); renderPad(); }
    else if (k.dataset.act === 'go' && digits.length === 4) { confirmCode(digits); }
  });

  const ptBtn = $('#playtogether');
  if (ptBtn) ptBtn.addEventListener('click', () => openCodePad());

  // ---------- Multiplayer Room State ----------
  let roomCode = null;
  let mqtt = null, hbTimer = null;
  const myId = 'p_' + Math.random().toString(36).slice(2, 9);
  let joinedAt = 0;
  let connected = false;
  const remotes = new Map(); // remoteId -> { id, joinedAt, slot, suit, name, color, fig, badge, x, z, h, speed, tx, tz, th, tspeed, veh, seatKey, lastSeen }
  let lastPosSend = 0, lastTimeSend = 0, lastVehSend = 0, lastHbSend = 0;
  let radialTarget = null;
  const _proj = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();

  function allOrderedIds() {
    const arr = [{ id: myId, at: joinedAt }];
    for (const r of remotes.values()) arr.push({ id: r.id, at: r.joinedAt || 9e15 });
    arr.sort((a, b) => (a.at - b.at) || a.id.localeCompare(b.id));
    return arr;
  }
  function isHost() {
    if (!roomCode || !connected) return false;
    const first = allOrderedIds()[0];
    return first && first.id === myId;
  }
  function mySlot() {
    const idx = allOrderedIds().findIndex(x => x.id === myId);
    return Math.max(0, idx) % 4;
  }
  function slotOf(id) {
    const idx = allOrderedIds().findIndex(x => x.id === id);
    return Math.max(0, idx) % 4;
  }

  function makeBadgeSprite(colorStr) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = colorStr; g.beginPath(); g.arc(32, 32, 17, 0, Math.PI * 2); g.fill();
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: true }));
    s.scale.set(.42, .42, 1);
    return s;
  }

  function spawnRemote(info, announce = true) {
    if (!info || !info.id || info.id === myId) return remotes.get(info.id);
    if (remotes.has(info.id)) {
      const r = remotes.get(info.id);
      if (info.suit && info.suit !== r.suit) { r.suit = info.suit; r.fig.dress(info.suit); }
      if (typeof info.at === 'number') r.joinedAt = info.at;
      r.lastSeen = performance.now();
      return r;
    }
    if (remotes.size + 1 >= MAX_PLAYERS) return null;
    const slot = (remotes.size + 1) % 4;
    const color = COLORS[slot];
    const fig = new Figure('eli');
    fig.dress(info.suit || 'blue');
    scene.add(fig.root);
    const badge = makeBadgeSprite(color);
    badge.position.set(0, 1.82, 0);
    fig.root.add(badge);
    const x = typeof info.x === 'number' ? info.x : hero.pos.x + 1.8;
    const z = typeof info.z === 'number' ? info.z : hero.pos.z + 1.2;
    const h = typeof info.h === 'number' ? info.h : 0;
    const y = groundY(x, z);
    fig.root.position.set(x, y, z);
    fig.root.rotation.y = h;
    const r = {
      id: info.id, joinedAt: info.at || Date.now(), slot, suit: info.suit || 'blue',
      name: 'Friend ' + (slot + 1), color, colorHex: COLOR_HEX[slot],
      fig, badge, x, z, h, speed: 0, tx: x, tz: z, th: h, tspeed: 0,
      veh: null, seatKey: null, lastSeen: performance.now(),
    };
    remotes.set(info.id, r);
    if (v4) v4.registerActor(r.id, { root: fig.root, name: r.name, color: r.colorHex, fig, isPlayer: true });
    if (info.veh) applyRemoteVeh(r, info.veh, info.seatKey);
    updatePill();
    if (announce) {
      if (v4) { v4.showEmoji(r.id, '👋', { secs: 3.5 }); v4.triggerAnim(r.id, 'wave'); }
      if (LINES.mp_joined) Voice.play('mp_joined');
    }
    return r;
  }

  function removeRemote(id) {
    const r = remotes.get(id); if (!r) return;
    if (r.veh && v2) {
      v2.unseatRemote(r.fig.root);
      if (v2.remoteDrivers[r.veh] === id) v2.setRemoteDriver(r.veh, null);
    }
    if (r.fig.root.parent) r.fig.root.parent.remove(r.fig.root);
    if (v4) v4.unregisterActor(id);
    remotes.delete(id);
    if (radialTarget === id) closeRadial();
    updatePill();
  }

  function applyRemoteVeh(r, veh, seatKey) {
    if (!v2) return;
    if (r.veh && !veh) {
      v2.unseatRemote(r.fig.root);
      if (v2.remoteDrivers[r.veh] === r.id) v2.setRemoteDriver(r.veh, null);
      r.veh = null; r.seatKey = null;
    } else if (veh) {
      const sk = seatKey || 'driver';
      r.veh = veh; r.seatKey = sk;
      if (sk === 'driver') v2.setRemoteDriver(veh, r.id);
      v2.seatRemote(r.fig.root, veh, sk);
    }
  }

  function updatePill() {
    if (!roomCode) { pill.classList.remove('on'); pop.classList.remove('on'); return; }
    pill.classList.add('on');
    pill.classList.toggle('connecting', !connected);
    pill.querySelector('.code').textContent = roomCode;
    const dots = pill.querySelector('.dots');
    let html = '<i class="dot" style="background:' + COLORS[mySlot()] + '"></i>';
    for (const r of remotes.values()) html += '<i class="dot" style="background:' + COLORS[slotOf(r.id)] + '"></i>';
    dots.innerHTML = html;
  }

  pill.addEventListener('click', () => pop.classList.toggle('on'));
  pop.addEventListener('click', e => {
    if (e.target.closest('.copy')) {
      const url = location.origin + location.pathname + '?join=' + roomCode;
      try { navigator.clipboard.writeText(url); } catch (err) {}
      if (v4) v4.showEmoji('scout', '🔗', { secs: 2 });
      pop.classList.remove('on');
    } else if (e.target.closest('.leave')) {
      leaveRoom();
    }
  });

  function closeRadial() { radial.classList.remove('on'); radialTarget = null; }
  radial.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !radialTarget) { closeRadial(); return; }
    closeRadial();
    if (b.dataset.act === 'wave') { if (v4) v4.express('👋'); }
    else if (b.dataset.act === 'highfive') { if (v4) v4.express('🙌'); }
    else if (b.dataset.act === 'gift') { if (v4) v4.openBag(true); }
  });

  function mySummary() {
    const m = v2 ? v2.mode() : 'foot';
    let veh = null, seatKey = null;
    if (m === 'atv' || m === 'boat') { veh = m; seatKey = 'driver'; }
    else if (m === 'pass_atv') { veh = 'atv'; seatKey = 'pip'; }
    else if (m === 'pass_boat') { veh = 'boat'; seatKey = 'pip'; }
    return {
      id: myId, at: joinedAt, suit: ctx.getSuit ? ctx.getSuit() : 'yellow',
      x: +hero.pos.x.toFixed(2), z: +hero.pos.z.toFixed(2), h: +hero.heading.toFixed(2),
      veh, seatKey,
    };
  }

  function sendToRoom(msg) {
    if (!roomCode || !mqtt || !connected) return;
    msg.from = myId;
    msg.code = roomCode;
    mqtt.publish(msg);
  }

  function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.code !== roomCode) return; // strict code-gate verification
    if (!msg.from || msg.from === myId) return;
    const from = msg.from;

    if (msg.t === 'hello') {
      spawnRemote(msg.player || { id: from, at: msg.at, suit: msg.suit, x: msg.x, z: msg.z, h: msg.h }, true);
      // Reply with our own presence (+ world snapshot if we're Host)
      const reply = { t: 'here', to: from, player: mySummary() };
      if (isHost()) {
        reply.state = {
          hour: v3 ? v3.getTime() : 10,
          takenSpots: v4 ? v4.spots().filter(s => s.taken).map(s => s.id) : [],
          atv: v2 ? { x: +v2.atv.x.toFixed(2), z: +v2.atv.z.toFixed(2), h: +v2.atv.h.toFixed(2), speed: +v2.atv.speed.toFixed(2) } : null,
          boat: v2 ? { x: +v2.boat.x.toFixed(2), z: +v2.boat.z.toFixed(2), h: +v2.boat.h.toFixed(2), speed: +v2.boat.speed.toFixed(2) } : null,
        };
      }
      sendToRoom(reply);
      return;
    }

    if (msg.t === 'here') {
      if (msg.player) spawnRemote(msg.player, !remotes.has(from));
      if (msg.to === myId && msg.state) {
        if (v3 && typeof msg.state.hour === 'number') v3.setTime(msg.state.hour);
        if (v4 && Array.isArray(msg.state.takenSpots)) {
          for (const sid of msg.state.takenSpots) v4.collect(sid, { remote: true, noReward: true, silent: true });
        }
        if (v2 && msg.state.atv) v2.setRemoteVehicle('atv', msg.state.atv);
        if (v2 && msg.state.boat) v2.setRemoteVehicle('boat', msg.state.boat);
      }
      return;
    }

    if (msg.t === 'leave') { removeRemote(from); return; }

    if (msg.t === 'pos') {
      let r = remotes.get(from);
      if (!r && msg.suit) r = spawnRemote({ id: from, at: msg.at, suit: msg.suit, x: msg.x, z: msg.z, h: msg.h }, false);
      if (r) { r.tx = msg.x; r.tz = msg.z; r.th = msg.h; r.tspeed = msg.s || 0; r.lastSeen = performance.now(); }
      return;
    }
    if (msg.t === 'suit') {
      const r = remotes.get(from); if (r && msg.suit) { r.suit = msg.suit; r.fig.dress(msg.suit); }
      return;
    }
    if (msg.t === 'emoji') {
      if (v4) v4.express(msg.emoji, from, { remote: true });
      return;
    }
    if (msg.t === 'highfive') {
      if (msg.to === myId && v4) {
        v4.showEmoji('scout', '🙌', { secs: 3 });
        v4.triggerAnim('scout', 'cheer');
        v4.addScore(5);
        v4.floatText('+5 ⭐', hero.pos.x, hero.pos.y + 1.7, hero.pos.z);
        v4.sndChime();
      }
      if (v4) { v4.showEmoji(from, '🙌', { silent: true, secs: 3 }); v4.triggerAnim(from, 'cheer'); }
      return;
    }
    if (msg.t === 'gift') {
      if (msg.to === myId && v4) v4.receiveGift(msg.item, from);
      return;
    }
    if (msg.t === 'collect' && msg.spot) {
      if (v4) v4.collect(msg.spot, { remote: true, noReward: true, silent: true });
      return;
    }
    if (msg.t === 'respawn') {
      if (v4) v4.respawnAll();
      return;
    }
    if (msg.t === 'time' && !isHost() && v3 && typeof msg.hour === 'number') {
      if (Math.abs(v3.getTime() - msg.hour) > .08) v3.setTime(msg.hour);
      return;
    }
    if (msg.t === 'veh') {
      const r = remotes.get(from);
      if (r) applyRemoteVeh(r, msg.veh || null, msg.seatKey || null);
      return;
    }
    if (msg.t === 'veh_state' && msg.kind && v2) {
      v2.setRemoteVehicle(msg.kind, msg);
      return;
    }
  }

  function joinRoom(code) {
    code = String(code || '').trim();
    if (!/^\d{4}$/.test(code)) return false;
    if (roomCode === code && mqtt && !mqtt.closed) return true;
    leaveRoom();
    roomCode = code;
    joinedAt = Date.now();
    connected = false;
    updatePill();
    mqtt = new MiniMqtt(
      TOPIC_PREFIX + code,
      'ai5_' + myId + '_' + Math.random().toString(36).slice(2, 5),
      handleMessage,
      () => {
        connected = true;
        updatePill();
        sendToRoom({ t: 'hello', player: mySummary() });
        setTimeout(() => { if (roomCode === code && connected) sendToRoom({ t: 'hello', player: mySummary() }); }, 350);
        setTimeout(() => { if (roomCode === code && connected) sendToRoom({ t: 'here', player: mySummary() }); }, 1500);
        if (hbTimer) clearInterval(hbTimer);
        hbTimer = setInterval(() => { if (roomCode === code && connected) sendToRoom({ t: 'here', player: mySummary() }); }, 2000);
      },
      () => {
        connected = false;
        updatePill();
      }
    );
    return true;
  }

  function leaveRoom() {
    const prev = roomCode;
    if (roomCode && mqtt && connected) sendToRoom({ t: 'leave' });
    roomCode = null;
    connected = false;
    pendingCode = null;
    if (v2 && (v2.mode() === 'pass_atv' || v2.mode() === 'pass_boat')) v2.exitPassenger();
    if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
    if (mqtt) { mqtt.close(); mqtt = null; }
    for (const rid of [...remotes.keys()]) removeRemote(rid);
    closeRadial();
    updatePill();
    return !!prev;
  }

  // ---------- Wire local v4 & v2 events into room broadcast ----------
  if (v4) {
    v4.on(ev => {
      if (!roomCode) return;
      if (ev.type === 'emoji' && (ev.who === 'scout' || ev.who === 'me')) {
        sendToRoom({ t: 'emoji', emoji: ev.emoji });
        if (ev.emoji === '🙌') {
          for (const r of remotes.values()) {
            const d = Math.hypot(r.x - hero.pos.x, r.z - hero.pos.z);
            if (d < 5.5) {
              sendToRoom({ t: 'highfive', to: r.id });
              v4.addScore(5);
              v4.floatText('+5 ⭐', hero.pos.x, hero.pos.y + 1.7, hero.pos.z);
              v4.sndChime();
              break;
            }
          }
        }
      } else if (ev.type === 'collect') {
        sendToRoom({ t: 'collect', spot: ev.spot });
      } else if (ev.type === 'gift' && remotes.has(ev.to)) {
        sendToRoom({ t: 'gift', to: ev.to, item: ev.item });
      }
    });
  }

  if (v2) {
    v2.onVehChange(ev => {
      if (!roomCode) return;
      if (ev.type === 'enter') sendToRoom({ t: 'veh', veh: ev.kind, seatKey: 'driver' });
      else if (ev.type === 'exit') sendToRoom({ t: 'veh', veh: null, seatKey: null });
      else if (ev.type === 'enter_pass') sendToRoom({ t: 'veh', veh: ev.kind, seatKey: ev.seatKey || 'pip' });
      else if (ev.type === 'exit_pass') sendToRoom({ t: 'veh', veh: null, seatKey: null });
    });
  }

  // ---------- Tap a remote player -> quick radial ----------
  function onTap(cx, cy) {
    if (!playing() || !remotes.size) return false;
    _ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(_ndc, camera);
    for (const r of remotes.values()) {
      const hits = ray.intersectObject(r.fig.root, true);
      if (hits.length && hits[0].distance < 40) {
        radialTarget = r.id;
        radial.classList.add('on');
        positionRadial(r);
        return true;
      }
    }
    if (radialTarget) closeRadial();
    return false;
  }

  function positionRadial(r) {
    r.fig.root.getWorldPosition(_proj);
    _proj.y += 1.65; _proj.project(camera);
    if (_proj.z > 1) { closeRadial(); return; }
    const sx = Math.min(Math.max((_proj.x * .5 + .5) * innerWidth, 100), innerWidth - 100);
    const sy = Math.min(Math.max((-_proj.y * .5 + .5) * innerHeight, 120), innerHeight - 80);
    radial.style.left = sx.toFixed(1) + 'px';
    radial.style.top = sy.toFixed(1) + 'px';
  }

  function onSuitChange(newSuit) {
    if (roomCode) sendToRoom({ t: 'suit', suit: newSuit });
  }
  function onStartGame() {
    if (pendingCode) { const c = pendingCode; pendingCode = null; joinRoom(c); }
  }

  // ---------- Per-frame update ----------
  function update(dt) {
    const now = performance.now();
    for (const [rid, r] of [...remotes]) {
      if (now - r.lastSeen > 18000) { removeRemote(rid); continue; }
      if (r.veh) {
        r.fig.sit(dt, { driver: r.seatKey === 'driver' });
      } else {
        const k = 1 - Math.exp(-dt * 12);
        r.x += (r.tx - r.x) * k;
        r.z += (r.tz - r.z) * k;
        let dh = r.th - r.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        r.h += dh * k;
        r.speed += (r.tspeed - r.speed) * k;
        const y = groundY(r.x, r.z);
        r.fig.root.position.set(r.x, y, r.z);
        r.fig.root.rotation.set(0, r.h, 0);
        const runK = THREE.MathUtils.clamp((r.speed - 3.0) / 2.4, 0, 1);
        r.fig.update(dt, r.speed, { stride: .40 + runK * .22, lean: runK * .16 });
      }
      if (radialTarget === r.id) positionRadial(r);
    }

    if (!roomCode || !connected || !playing()) return;

    if (now - lastPosSend > 90) {
      lastPosSend = now;
      sendToRoom({ t: 'pos', x: +hero.pos.x.toFixed(2), z: +hero.pos.z.toFixed(2), h: +hero.heading.toFixed(2), s: +(hero.speed || 0).toFixed(2), suit: ctx.getSuit ? ctx.getSuit() : 'yellow', at: joinedAt });
    }
    const m = v2 ? v2.mode() : 'foot';
    if ((m === 'atv' || m === 'boat') && now - lastVehSend > 90) {
      lastVehSend = now;
      const v = m === 'atv' ? v2.atv : v2.boat;
      sendToRoom({ t: 'veh_state', kind: m, x: +v.x.toFixed(2), z: +v.z.toFixed(2), h: +v.h.toFixed(2), speed: +v.speed.toFixed(2) });
    }
    if (isHost() && v3 && now - lastTimeSend > 4000) {
      lastTimeSend = now;
      sendToRoom({ t: 'time', hour: +v3.getTime().toFixed(2) });
    }
    if (now - lastHbSend > 6000) {
      lastHbSend = now;
      sendToRoom({ t: 'here', player: mySummary() });
    }
  }

  addEventListener('pagehide', () => { if (roomCode) leaveRoom(); });
  addEventListener('beforeunload', () => { if (roomCode) leaveRoom(); });

  return {
    update, onTap, onSuitChange, onStartGame,
    openCodePad, closeCodePad, joinRoom, leaveRoom,
    setPendingCode(c) { pendingCode = c; },
    get roomCode() { return roomCode; },
    get role() { return roomCode ? (isHost() ? 'host' : 'guest') : null; },
    get connected() { return connected; },
    get myId() { return myId; },
    players: () => [mySummary(), ...[...remotes.values()].map(r => ({ id: r.id, slot: slotOf(r.id), suit: r.suit, name: r.name, x: +r.x.toFixed(2), z: +r.z.toFixed(2), veh: r.veh, seatKey: r.seatKey }))],
    debug: () => ({ roomCode, role: roomCode ? (isHost() ? 'host' : 'guest') : null, connected, myId, mySlot: mySlot(), playerCount: roomCode ? remotes.size + 1 : 0, remoteIds: [...remotes.keys()] }),
  };
}
