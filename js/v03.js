// v0.3: day -> dusk -> starry night -> sunrise cycle, tiredness/energy meter, sleep in the tent and wake at sunrise.
import * as THREE from 'three';
import { heightAt, SITES } from './island.js';
import { Voice } from './voice.js';
import { LINES } from './lines.js';

const $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;

// One full 24h game day in real seconds (kid pace: dusk -> night ~35s, night ~2 min, sunrise ~30s).
const DAY_LEN = 420;
const START_H = 17.9;      // late golden dusk
const WAKE_H = 6.5;        // sunrise
// [hour, zenith, horizon, glow, sun color, sun intensity, hemi sky, hemi ground, hemi intensity, env intensity, exposure, nightK, starsK, sunDiscK]
const KF = [
  [0.0,  0x0d1a3a, 0x243c66, 0x2a3f66, 0xa9c2ff, 0.62, 0x6f8cc8, 0x2c3450, 1.05, 0.42, 1.12, 1.0, 1.0, 0.0],
  [4.6,  0x0f1d40, 0x2a4270, 0x3a4a74, 0xa9c2ff, 0.62, 0x7290cc, 0x2e3652, 1.05, 0.42, 1.12, 1.0, 0.9, 0.0],
  [6.5,  0x6d84c8, 0xffb48a, 0xffc27a, 0xffb070, 1.45, 0xd8c8d8, 0x5a5040, 0.95, 0.75, 1.05, 0.25, 0.05, 0.9],
  [8.5,  0x6fa8dc, 0xcfe0ec, 0xfff2d8, 0xf4f1ea, 2.10, 0xd6e0ea, 0x4f5a3a, 0.75, 0.90, 1.00, 0.0, 0.0, 1.0],
  [15.5, 0x6fa8dc, 0xcfe0ec, 0xfff2d8, 0xf4f1ea, 2.10, 0xd6e0ea, 0x4f5a3a, 0.75, 0.90, 1.00, 0.0, 0.0, 1.0],
  [17.6, 0x5a79b8, 0xf6b57a, 0xffb060, 0xffc080, 1.70, 0xe0d0c0, 0x5a4a34, 0.85, 0.80, 1.02, 0.12, 0.0, 0.9],
  [19.0, 0x33467e, 0xd9805e, 0xff8a4a, 0xff9a68, 1.05, 0xa8a0c8, 0x44405a, 0.95, 0.62, 1.06, 0.55, 0.35, 0.3],
  [20.6, 0x142450, 0x34507e, 0x3c4f7c, 0xa9c2ff, 0.62, 0x6f8cc8, 0x2c3450, 1.05, 0.42, 1.12, 1.0, 1.0, 0.0],
  [24.0, 0x0d1a3a, 0x243c66, 0x2a3f66, 0xa9c2ff, 0.62, 0x6f8cc8, 0x2c3450, 1.05, 0.42, 1.12, 1.0, 1.0, 0.0],
].map(k => ({ h: k[0], zen: new THREE.Color(k[1]), hor: new THREE.Color(k[2]), glow: new THREE.Color(k[3]), sun: new THREE.Color(k[4]), sunI: k[5], hs: new THREE.Color(k[6]), hg: new THREE.Color(k[7]), hi: k[8], env: k[9], exp: k[10], night: k[11], stars: k[12], disc: k[13] }));

const SKY_VS = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }';
const SKY_FS = [
  'uniform vec3 uZen, uHor, uGlow, uSunDir, uMoonDir; uniform float uNight, uStars, uDisc, uTime;',
  'varying vec3 vDir;',
  'float hash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
  'float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }',
  'float fbm2(vec2 p){ float s = 0.0, a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++) { s += a * noise2(p); p = m * p + vec2(3.1, 1.7); a *= .5; } return s; }',
  'void main(){',
  '  vec3 d = normalize(vDir);',
  '  float h = d.y;',
  '  vec3 col = mix(uHor, uZen, smoothstep(-0.02, 0.55, h));',
  '  col = mix(col, uHor * 0.8, smoothstep(0.0, -0.25, h));',
  '  float sd = max(dot(d, uSunDir), 0.0);',
  '  col += uGlow * (pow(sd, 6.0) * 0.45 + pow(sd, 40.0) * 0.5) * uDisc;',
  '  col += vec3(1.0, 0.92, 0.75) * smoothstep(0.9993, 0.99975, sd) * uDisc * 2.0;',
  '  if (uStars > 0.001 && h > -0.02) {',
  '    vec3 g = d * 70.0; vec3 cell = floor(g); vec3 f = fract(g) - 0.5;',
  '    float r = hash(cell);',
  '    vec3 off = vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) - 0.5;',
  '    float dist = length(f - off * 0.6);',
  '    float s = smoothstep(0.16, 0.02, dist) * step(0.93, r);',
  '    float tw = 0.65 + 0.35 * sin(uTime * 2.0 + r * 40.0);',
  '    col += vec3(0.95, 0.97, 1.0) * s * tw * uStars * smoothstep(-0.02, 0.12, h) * 1.6;',
  '  }',
  '  float md = dot(d, uMoonDir);',
  '  float moon = smoothstep(0.99955, 0.99975, md);',
  '  float crescent = smoothstep(0.99955, 0.99975, dot(d, normalize(uMoonDir + vec3(0.012, 0.006, 0.0))));',
  '  col += vec3(0.92, 0.94, 1.0) * max(moon - crescent * 0.85, 0.0) * uNight * 1.5;',
  '  col += vec3(0.55, 0.65, 0.9) * pow(max(md, 0.0), 90.0) * uNight * 0.35;',
  '  if (h > -0.01) {',
  '    vec2 cp = d.xz / (max(h, 0.0) + 0.18);',
  '    cp += vec2(uTime * 0.004, uTime * 0.0015);',
  '    float warp = fbm2(cp * 0.55 + 4.0);',
  '    float cl = fbm2(cp * 0.9 + warp * 1.4);',
  '    float cov = smoothstep(0.46, 0.70, cl);',
  '    float detail = fbm2(cp * 3.2 + warp);',
  '    cov *= 0.75 + 0.35 * detail;',
  '    cov *= smoothstep(-0.01, 0.10, h);',
  '    float lit = smoothstep(0.35, 0.75, cl + detail * 0.2);',
  '    vec3 cloudDark = mix(uHor * 0.62, vec3(0.10, 0.12, 0.20), uNight);',
  '    vec3 cloudLit = mix(vec3(1.0, 0.99, 0.96), uGlow * 1.05, 1.0 - uDisc * 0.0) ;',
  '    cloudLit = mix(cloudLit, uGlow, (1.0 - uDisc) * 0.55);',
  '    cloudLit = mix(cloudLit, vec3(0.22, 0.26, 0.40), uNight);',
  '    float sunSide = pow(sd, 3.0);',
  '    vec3 cc = mix(cloudDark, cloudLit, clamp(lit * 0.8 + sunSide * 0.35, 0.0, 1.0));',
  '    col = mix(col, cc, clamp(cov, 0.0, 0.92));',
  '    float hz = exp(-max(h, 0.0) * 9.0);',
  '    col = mix(col, uHor * 1.02, hz * 0.35);',
  '  }',
  '  gl_FragColor = vec4(col, 1.0);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

function iconURL(kind) {
  const svg = {
    moon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M15.5 3a8.5 8.5 0 1 0 5.5 14.6A7 7 0 0 1 15.5 3z' fill='%23f4e7a8'/><circle cx='18.5' cy='5' r='.9' fill='%23fff'/><circle cx='20.5' cy='9' r='.6' fill='%23fff'/></svg>",
    sun: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><circle cx='12' cy='12' r='5' fill='%23ffb52e'/><g stroke='%23ffb52e' stroke-width='2.2' stroke-linecap='round'><path d='M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1'/></g></svg>",
    dusk: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M4 16a8 8 0 0 1 16 0z' fill='%23ff9a3c'/><path d='M2 19h20' stroke='%236a4a9a' stroke-width='2.2' stroke-linecap='round'/></svg>",
  }[kind];
  return 'url("data:image/svg+xml,' + svg + '")';
}

export function createV3(ctx) {
  const { scene, camera, renderer, hero, friends, light, landmarks } = ctx;
  const Q = new URLSearchParams(location.search);
  let t = 0;
  let hour = Q.has('time') ? parseFloat(Q.get('time')) : START_H;
  if (!isFinite(hour)) hour = START_H;
  let paused = false, speed = 1;
  let energy = 100, tiredSaid = false, nightSaid = false, sleepT = -1, sleepPhase = 0;
  let sleepLast = 0, justWoke = false, blinkT = 0, nextBlink = 6, tiredRemind = 0;
  const playing = () => ctx.started() && ctx.phase() === 'play';

  // ---------- sky dome ----------
  const skyU = {
    uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 }, uStars: { value: 0 }, uDisc: { value: 1 }, uTime: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 18), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false }));
  sky.renderOrder = -1000; sky.frustumCulled = false; sky.name = 'sky-dome'; scene.add(sky);
  const dayBg = scene.background, dayBgI = scene.backgroundIntensity;

  // ---------- campfire ----------
  const fire = landmarks.camp && landmarks.camp.fire;
  const fireLight = fire ? fire.light : null;
  let fireGlow = null;
  if (fire) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,190,90,.95)'); r.addColorStop(.4, 'rgba(255,130,40,.45)'); r.addColorStop(1, 'rgba(255,100,20,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    const fp = fire.group.getWorldPosition(new THREE.Vector3()); fireGlow.position.set(fp.x, fp.y + .6, fp.z); fireGlow.scale.set(4.5, 3.2, 1); scene.add(fireGlow);
  }

  // ---------- flashlight: one pooled SpotLight + soft beam cones (hero, crew, ATV headlights) ----------
  const flash = new THREE.SpotLight(0xfff0c8, 0, 24, .5, .55, 1.1); flash.castShadow = false; scene.add(flash); scene.add(flash.target);
  const beamTex = (() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 128, 0, 0); grd.addColorStop(0, 'rgba(255,240,200,0)'); grd.addColorStop(.6, 'rgba(255,240,200,.55)'); grd.addColorStop(1, 'rgba(255,240,200,.95)');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 128);
    const side = g.createLinearGradient(0, 0, 32, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 32, 128);
    return new THREE.CanvasTexture(c);
  })();
  function beamCone(len, rad, color = 0xfff0c0) {
    const geo = new THREE.ConeGeometry(rad, len, 14, 1, true); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, len / 2); // apex at origin, opens along +Z
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, map: beamTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.visible = false; m.renderOrder = 3; m.frustumCulled = false; scene.add(m); return m;
  }
  const heroBeam = beamCone(5.5, 1.3);
  const crewBeams = friends.map(() => beamCone(4.2, 1.0));
  const atvBeams = [beamCone(9, 2.0, 0xfff6d8), beamCone(9, 2.0, 0xfff6d8)];
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc, fog: false });
  const lamps = [-.42, .42].map(x => { const m = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), lampMat); m.position.set(x, .78, 1.2); m.visible = false; ctx.v2.atv.obj.add(m); return m; });

  // ---------- tent zzz guide marker ----------
  const C = SITES.camp;
  const TENT = { x: C.x - 4.5, z: C.z - 3.5 };   // main tent (first tent placed in buildCamp)
  const tentTop = heightAt(TENT.x, TENT.z) + 3.2;
  const zzzTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(80, 80, 72, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#5b6fd6'; g.stroke();
    g.fillStyle = '#e0aa22'; g.beginPath(); g.moveTo(80, 52); g.lineTo(126, 118); g.lineTo(34, 118); g.closePath(); g.fill();
    g.fillStyle = '#7a5410'; g.beginPath(); g.moveTo(80, 70); g.lineTo(96, 118); g.lineTo(64, 118); g.closePath(); g.fill();
    g.fillStyle = '#3d4fb0'; g.font = 'bold 40px sans-serif'; g.fillText('z', 104, 52); g.font = 'bold 30px sans-serif'; g.fillText('z', 126, 34);
    return new THREE.CanvasTexture(c);
  })();
  const tentMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzzTex, transparent: true, depthTest: false }));
  tentMark.scale.set(1.7, 1.7, 1); tentMark.renderOrder = 20; tentMark.visible = false; scene.add(tentMark);

  // ---------- HUD ----------
  const hud = document.createElement('div'); hud.id = 'energy'; hud.setAttribute('aria-label', 'Energy');
  hud.innerHTML = '<span class="moon"></span><span class="track"><i></i></span><span class="zzz">z<span>z</span><span>z</span></span>';
  document.body.appendChild(hud);
  const fill = hud.querySelector('.track i');
  const timeBtn = document.createElement('button'); timeBtn.id = 'timebtn'; timeBtn.setAttribute('aria-label', 'Day or night'); document.body.appendChild(timeBtn);
  const sleepBtn = document.createElement('button'); sleepBtn.id = 'sleepbtn'; sleepBtn.setAttribute('aria-label', 'Sleep in the tent');
  sleepBtn.innerHTML = '<span class="tent"></span><span class="z1">z</span><span class="z2">z</span>'; document.body.appendChild(sleepBtn);
  const lids = document.createElement('div'); lids.id = 'lids'; document.body.appendChild(lids);
  const sov = document.createElement('div'); sov.id = 'sleepov';
  sov.innerHTML = '<div class="stars"></div><div class="bigz">Z<span>z</span><span>z</span></div>'; document.body.appendChild(sov);
  {
    const st = sov.querySelector('.stars');
    for (let i = 0; i < 46; i++) { const s = document.createElement('i'); s.style.left = (Math.random() * 100) + '%'; s.style.top = (Math.random() * 100) + '%'; s.style.animationDelay = (Math.random() * 2.4) + 's'; const z = 2 + Math.random() * 3; s.style.width = s.style.height = z + 'px'; st.appendChild(s); }
  }

  // ---------- soft sounds via WebAudio (no files) ----------
  let AC = null;
  function ac() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { } return AC; }
  function tone(freq, t0, dur, vol = .1) {
    const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = freq;
    const n = a.currentTime + t0; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + .04); g.gain.exponentialRampToValueAtTime(.0008, n + dur);
    o.connect(g).connect(a.destination); o.start(n); o.stop(n + dur + .05);
  }
  const chimeSleep = () => { tone(660, 0, 1.2, .08); tone(523, .45, 1.3, .08); tone(392, .95, 1.8, .09); };
  const chimeWake = () => { tone(523, 0, .8, .08); tone(659, .22, .8, .08); tone(784, .44, 1.2, .09); tone(1046, .7, 1.4, .06); };
  const yawn = () => { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; const n = a.currentTime; o.frequency.setValueAtTime(330, n); o.frequency.linearRampToValueAtTime(230, n + 1.1); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.045, n + .25); g.gain.linearRampToValueAtTime(0, n + 1.2); o.connect(g).connect(a.destination); o.start(n); o.stop(n + 1.3); };

  // ---------- helpers ----------
  const isNight = () => hour >= 20.3 || hour < 5.2;
  const isDark = () => hour >= 18.6 || hour < 6.9;
  function say(id, who) {
    if (!LINES[id]) return;
    Voice.play(id);
    if (who && ctx.showBubble) { const f = friends.find(x => x.info.id === who); if (f) ctx.showBubble(f.pos, 'card-' + who, LINES[id].t, 5); }
  }
  function clearCaption() { Voice.stop(); const c = $('#caption'); if (c) c.classList.remove('on'); const b = $('#talkbub'); if (b) b.classList.remove('on'); }

  function sample(h) {
    h = ((h % 24) + 24) % 24;
    let i = 0; while (i < KF.length - 2 && KF[i + 1].h <= h) i++;
    const a = KF[i], b = KF[i + 1];
    return { a, b, k: smooth((h - a.h) / (b.h - a.h), 0, 1) };
  }
  let nightK = 0, starsK = 0;
  function applySky() {
    const { a, b, k } = sample(hour);
    skyU.uZen.value.copy(a.zen).lerp(b.zen, k); skyU.uHor.value.copy(a.hor).lerp(b.hor, k); skyU.uGlow.value.copy(a.glow).lerp(b.glow, k);
    nightK = lerp(a.night, b.night, k); starsK = lerp(a.stars, b.stars, k);
    skyU.uNight.value = nightK; skyU.uStars.value = starsK; skyU.uDisc.value = lerp(a.disc, b.disc, k);
    // exterior pass: always use the procedural sky dome (clouds, haze) for a cohesive Scottish coastal sky
    if (dayBg) { scene.background = skyU.uHor.value; scene.backgroundIntensity = dayBgI; }
    sky.visible = true;
    sky.material.transparent = false; sky.material.opacity = 1;
    light.sun.color.copy(a.sun).lerp(b.sun, k); light.sun.intensity = lerp(a.sunI, b.sunI, k);
    light.hemi.color.copy(a.hs).lerp(b.hs, k); light.hemi.groundColor.copy(a.hg).lerp(b.hg, k); light.hemi.intensity = lerp(a.hi, b.hi, k);
    scene.environmentIntensity = lerp(a.env, b.env, k);
    renderer.toneMappingExposure = lerp(a.exp, b.exp, k);
    scene.fog.color.copy(skyU.uHor.value);
    const sa = (hour - 6) / 12 * Math.PI;
    skyU.uSunDir.value.set(Math.cos(sa) * .9, Math.sin(sa), -.35).normalize();
    const ma = ((hour + 12) % 24 - 6) / 12 * Math.PI;
    skyU.uMoonDir.value.set(Math.cos(ma) * .7, Math.max(.3, Math.sin(ma)) * .75 + .12, -.55).normalize();
    const kind = nightK > .7 ? 'moon' : nightK > .12 ? 'dusk' : 'sun';
    if (timeBtn.dataset.kind !== kind) { timeBtn.dataset.kind = kind; timeBtn.style.backgroundImage = iconURL(kind); }
    document.body.classList.toggle('night', nightK > .6);
  }

  // ---------- sleep ----------
  // map travel to camp lands ~8 m from the camp centre / ~11 m from the tent, so 'at camp' counts for the sleep button
  function atCamp() { return Math.hypot(hero.pos.x - C.x, hero.pos.z - C.z) < C.r; }
  function nearTent(r = 4.2) { return Math.hypot(hero.pos.x - TENT.x, hero.pos.z - TENT.z) < r || Math.hypot(hero.pos.x - C.x, hero.pos.z - C.z) < 3.0; }
  function startSleep() {
    if (sleepT >= 0 || !playing() || ctx.v2.mode() !== 'foot') return false;
    sleepT = 0; sleepPhase = 0; paused = true; sleepLast = performance.now();
    Voice.stop(); clearCaption();
    sov.classList.add('on'); chimeSleep();
    sleepBtn.classList.remove('on');
    return true;
  }
  function wakeUp() {
    hour = WAKE_H; energy = 100; tiredSaid = false; justWoke = true; paused = false; applySky();
    sov.classList.remove('sleeping'); sov.classList.add('waking');
    chimeWake();
  }
  function endSleep() {
    sleepT = -1; sov.classList.remove('on', 'waking', 'sleeping');
    const who = Math.random() < .5 ? 'pip' : 'moss';
    say(who === 'pip' ? 'morning_1' : 'morning_2', who);
  }
  sleepBtn.addEventListener('click', () => { if (sleepT >= 0) return; ac(); if (nearTent(9) || atCamp()) startSleep(); else ctx.v2.travelTo('camp'); });
  timeBtn.addEventListener('click', () => {
    const presets = [17.9, 22, 6.5, 11];
    const idx = presets.findIndex(p => Math.abs(p - hour) < .05);
    hour = presets[(idx + 1) % presets.length]; applySky();
  });

  // ---------- per frame ----------
  function placeBeam(m, x, y, z, h, pitch = -.12) { m.position.set(x, y, z); m.rotation.set(0, 0, 0); m.rotateY(h); m.rotateX(pitch); }
  function update(dt) {
    t += dt; skyU.uTime.value = t;
    if (!Voice.busy) { const c = $('#caption'); if (c && c.classList.contains('on')) c.classList.remove('on'); }
    const run = playing() && sleepT < 0 && !paused;
    if (run) hour = (hour + dt * 24 / DAY_LEN * speed) % 24;
    applySky();
    sky.position.copy(camera.position);

    if (fireLight) {
      const flick = 5 + 2 * Math.sin(t * 13) + Math.sin(t * 29);
      fireLight.intensity = flick * (1 + nightK * 1.7); fireLight.distance = 12 * (1 + nightK * .7);
      if (fireGlow) { fireGlow.material.opacity = .15 + nightK * .55; fireGlow.scale.set(4.5 + nightK * 2.5, 3.2 + nightK * 1.6, 1); }
      if (fire.flames) fire.flames.scale.setScalar(1 + nightK * .35);
    }

    const beamK = smooth(nightK, .18, .7) * (sleepT < 0 ? 1 : .3);
    const mode = ctx.v2.mode(), onFoot = mode === 'foot';
    flash.intensity = beamK * (onFoot ? 26 : 40);
    const src = onFoot ? { x: hero.pos.x, y: hero.pos.y, z: hero.pos.z } : (mode === 'atv' ? { x: ctx.v2.atv.x, y: ctx.v2.atv.obj.position.y, z: ctx.v2.atv.z } : { x: ctx.v2.boat.x, y: 0, z: ctx.v2.boat.z });
    const sh = onFoot ? hero.heading : (mode === 'atv' ? ctx.v2.atv.h : ctx.v2.boat.h);
    const fx = Math.sin(sh), fz = Math.cos(sh);
    flash.position.set(src.x, src.y + 1.25, src.z); flash.target.position.set(src.x + fx * 8, src.y + .1, src.z + fz * 8); flash.target.updateMatrixWorld();
    heroBeam.visible = beamK > .02 && onFoot && playing(); heroBeam.material.opacity = .16 * beamK;
    placeBeam(heroBeam, hero.pos.x + fx * .3, hero.pos.y + 1.05, hero.pos.z + fz * .3, hero.heading);
    friends.forEach((f, i) => {
      const m = crewBeams[i]; m.visible = beamK > .02 && onFoot && playing(); m.material.opacity = .12 * beamK;
      const fh = f.heading || 0; placeBeam(m, f.pos.x + Math.sin(fh) * .3, f.pos.y + 1.0, f.pos.z + Math.cos(fh) * .3, fh);
    });
    const atvOn = beamK > .02;
    atvBeams.forEach((m, i) => {
      m.visible = atvOn; m.material.opacity = .2 * beamK;
      const a = ctx.v2.atv, ax = Math.sin(a.h), az = Math.cos(a.h), rx = Math.cos(a.h), rz = -Math.sin(a.h), s = i ? .42 : -.42;
      placeBeam(m, a.x + ax * 1.25 + rx * s, a.obj.position.y + .78, a.z + az * 1.25 + rz * s, a.h, -.1);
    });
    lamps.forEach(l => l.visible = atvOn);

    if (run && !nightSaid && isNight()) { nightSaid = true; if (!Voice.busy) say('night_falls'); }
    if (!isNight() && hour > 6.4 && hour < 17) nightSaid = false;

    if (run) {
      const sp = onFoot ? hero.speed : Math.abs((mode === 'atv' ? ctx.v2.atv : ctx.v2.boat).speed);
      let rate = 100 / 300;
      if (sp > .3) rate = 100 / 230;
      if (sp > 3.4 || mode !== 'foot') rate = 100 / 165;
      if (isNight()) rate *= 1.35;
      energy = Math.max(0, energy - rate * dt);
      if (justWoke && !nearTent(7)) justWoke = false;
    }
    const tired = energy < 35, exhausted = energy <= 0.5;
    fill.style.width = energy.toFixed(1) + '%';
    hud.classList.toggle('tired', tired && !exhausted); hud.classList.toggle('exhausted', exhausted);
    hud.classList.toggle('show', playing());

    if (run && tired && !tiredSaid) { tiredSaid = true; tiredRemind = 45; yawn(); blinkT = 1.6; say('tired_1', 'pip'); }
    if (run && tiredSaid && tired) { tiredRemind -= dt; if (tiredRemind <= 0 && !Voice.busy) { tiredRemind = 50; say(exhausted ? 'sleep_go' : 'tired_2', 'moss'); } }
    if (!tired) tiredSaid = false;
    if (run && tired) { nextBlink -= dt; if (nextBlink <= 0) { blinkT = 1.4; nextBlink = exhausted ? 7 : 11; } }
    if (blinkT > 0) { blinkT -= dt; const k = Math.sin(clamp(1 - blinkT / 1.4, 0, 1) * Math.PI); lids.style.opacity = (k * .85).toFixed(3); } else if (lids.style.opacity !== '0') lids.style.opacity = '0';

    const guide = playing() && sleepT < 0 && (tired || (isNight() && energy < 60)) && !justWoke;
    tentMark.visible = guide;
    tentMark.position.set(TENT.x, tentTop + Math.sin(t * 2.2) * .15, TENT.z);
    const pulse = 1 + .12 * Math.sin(t * 4); tentMark.scale.set(1.7 * pulse, 1.7 * pulse, 1);
    const showSleep = playing() && sleepT < 0 && onFoot && (guide || (nearTent(5.5) && (energy < 60 || isDark()) && !justWoke));
    sleepBtn.classList.toggle('on', showSleep);
    sleepBtn.classList.toggle('here', nearTent(9));
    if (run && onFoot && !justWoke && (tired || isNight()) && nearTent(3.4) && energy < 60) startSleep();

    if (sleepT >= 0) {
      // real seconds (game dt is clamped per frame, which crawls on slow devices)
      const now = performance.now(); sleepT += Math.min(3, (now - (sleepLast || now)) / 1000); sleepLast = now;
      if (sleepPhase === 0 && sleepT > 1.1) { sleepPhase = 1; sov.classList.add('sleeping'); if (LINES.sleep_go) Voice.play('sleep_go'); }
      if (sleepPhase === 1 && sleepT > 3.5) { sleepPhase = 2; wakeUp(); }
      if (sleepPhase === 2 && sleepT > 5.4) { endSleep(); }
    }
  }

  const speedScale = () => (energy <= 0.5 ? .68 : energy < 15 ? .85 : 1);
  applySky();
  return {
    update, speedScale, startSleep, nearTent, clearCaption,
    setTime(h) { hour = ((h % 24) + 24) % 24; applySky(); }, getTime: () => hour,
    setEnergy(e) { energy = clamp(e, 0, 100); }, getEnergy: () => energy,
    pause(p = true) { paused = p; }, setSpeed(s) { speed = s; },
    get sleeping() { return sleepT >= 0; }, tent: TENT,
    skyColors: () => ({ hor: skyU.uHor.value, zen: skyU.uZen.value }),
    debug: () => ({ hour: +hour.toFixed(2), energy: +energy.toFixed(1), nightK: +nightK.toFixed(2), starsK: +starsK.toFixed(2), sleepT: +sleepT.toFixed(2), paused, calls: renderer.info.render.calls }),
  };
}
