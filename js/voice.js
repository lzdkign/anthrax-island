// Voice: plays audio/<id>.mp3 (ElevenLabs) and falls back to the browser's speech synthesis if a clip is missing.
import { LINES } from './lines.js';
import { AUDIO_IDS } from './audio_ids.js';
export const Voice = {
  el: null, id: null, last: null, listeners: new Set(), unlocked: false, token: 0,
  init() { this.el = new Audio(); this.el.preload = 'auto'; },
  unlock() {
    if (this.unlocked) return; this.unlocked = true;
    const a = this.el; a.src = 'audio/welcome.mp3'; a.muted = true;
    const p = a.play(); if (p) p.then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
    try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch (e) { }
  },
  speakTTS(id, tok) {
    const L = LINES[id]; if (!L || !window.speechSynthesis) { this.finish(id); return; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(L.t);
      u.pitch = ({ n: .90, j: .92, m: .96, t: .85, p: 1.0, c: 1.38 })[L.v] ?? .95;
      u.rate = L.v === 'c' ? 1.02 : .95;
      const vs = speechSynthesis.getVoices();
      const en = vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
      if (en) u.voice = en;
      u.onend = u.onerror = () => { if (tok === this.token) this.finish(id); };
      speechSynthesis.speak(u);
    } catch (e) { this.finish(id); }
  },
  play(id) {
    if (!LINES[id]) { console.warn('no line', id); return; }
    const tok = ++this.token; this.stopAudio(); this.id = id; this.last = id;
    this.busy = true; clearTimeout(this.guard);
    this.guard = setTimeout(() => { if (tok === this.token) this.finish(id); }, 20000); // never stay "busy" forever
    this.emit('change', id);
    if (!AUDIO_IDS.has(id)) { this.speakTTS(id, tok); return; } // no request -> no 404 in the console
    const a = this.el; a.src = 'audio/' + id + '.mp3';
    a.onended = () => { if (tok === this.token) this.finish(id); };
    a.onerror = () => { if (tok === this.token) this.speakTTS(id, tok); };
    const p = a.play(); if (p) p.catch(() => { });
  },
  finish(id) { if (!this.busy) return; this.busy = false; clearTimeout(this.guard); this.emit('ended', id); },
  stop() { ++this.token; this.stopAudio(); if (this.busy) this.finish(this.id); },
  stopAudio() { try { this.el.pause(); } catch (e) { } try { speechSynthesis.cancel(); } catch (e) { } },
  replay() { if (this.last) this.play(this.last); },
  on(fn) { this.listeners.add(fn); }, emit(ev, id) { for (const f of this.listeners) f(ev, id); },
};
