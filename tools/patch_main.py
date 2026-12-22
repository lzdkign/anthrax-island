p='js/main.js'; s=open(p).read()
def rep(a,b):
    global s
    assert a in s, a
    s=s.replace(a,b,1)
rep("import { LINES } from './lines.js';", "import { LINES } from './lines.js';\nimport { createV2 } from './v02.js';")
rep("let hero, friends = [], light,", "let hero, friends = [], v2 = null, light,")
rep("w.n = 0; friends.push(w);\n      solids.push({ x: w.pos.x, z: w.pos.z, r: .55 });", "w.n = 0; friends.push(w);")
rep("    buildMapPins();", "    buildMapPins();\n    v2 = createV2({ scene, camera, controls, hero, friends, landmarks, groundY, onDock, nearestSite, nearestFriend, runHeld: () => runHeld, started: () => started, phase: () => phase, resetSaid: id => { for (const k of Object.keys(said)) delete said[k]; said[id] = true; lastSite = id; } });")
rep("b.addEventListener('click', () => Voice.play('at_' + id));", "b.addEventListener('click', () => { if (v2) v2.travelTo(id); else Voice.play('at_' + id); });")
rep("  const me = $('#mepin'); me.style.left = (u * 100) + '%'; me.style.top = (v * 100) + '%';", """  const me = $('#mepin'); me.style.left = (u * 100) + '%'; me.style.top = (v * 100) + '%';
  document.querySelectorAll('#mo-map .pin.here').forEach(p => p.classList.remove('here'));
  let near = null;
  for (const [id, s] of Object.entries(SITES)) if (Math.hypot((s.pin[0] - u) * 1.78, s.pin[1] - v) < .075) near = id;
  me.classList.toggle('hidden', !!near);
  if (near) document.querySelector('#mo-map .pin[data-site="' + near + '"]').classList.add('here');""")
rep("function talkFriend(f) {\n", "function talkFriend(f) { if (v2) { v2.talk(f); return; }\n")
rep("$('#action').addEventListener('click', () => {\n  const f", "$('#action').addEventListener('click', () => {\n  if (v2) { v2.onAction(); return; }\n  const f")
rep("  if (started && phase === 'play') {\n    const w = controls.wish();", "  if (started && phase === 'play' && v2 && v2.mode() !== 'foot') {\n    // driving: v2 handles vehicle, crew seats and camera\n  } else if (started && phase === 'play') {\n    const w = controls.wish();")
rep("""    // friends idle, face player when near
    for (const f of friends) {
      const d = Math.hypot(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z);
      if (d < 9) { const want = Math.atan2(hero.pos.x - f.pos.x, hero.pos.z - f.pos.z); let dh = want - f.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); f.heading += dh * (1 - Math.exp(-dt * 4)); }
      f.fig.root.rotation.y = f.heading; f.fig.update(dt, 0, {});
    }
    controls.update(dt, hero);""", "    controls.update(dt, hero);")
rep("""    const f = nearestFriend(), ns = nearestSite(1.1);
    $('#action').classList.toggle('on', !!(f || ns));""", "")
rep("  } else if (hero) {\n    // suit picker", "  }\n  if (v2) v2.update(dt);\n  if (hero && !(started && phase === 'play')) {\n    // suit picker")
rep("get camera() { return camera; }, scene,", "get camera() { return camera; }, scene, get v2() { return v2; }, controls,")
open(p,'w').write(s)