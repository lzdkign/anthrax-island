// Voice: plays audio/<id>.mp3 (ElevenLabs) and falls back to the browser's speech synthesis if a clip is missing.
import { LINES } from './lines.js';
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
    const L = LINES[id]; if (!L || !window.speechSynthesis) { this.emit('ended', id); return; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(L.t); u.rate = .95; u.pitch = L.v === 'n' ? .9 : 1.25;
      const vs = speechSynthesis.getVoices(); const en = vs.find(v => /en[-_]GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)); if (en) u.voice = en;
      u.onend = () => { if (tok === this.token) this.emit('ended', id); };
      speechSynthesis.speak(u);
    } catch (e) { this.emit('ended', id); }
  },
  play(id) {
    if (!LINES[id]) { console.warn('no line', id); return; }
    const tok = ++this.token; this.stopAudio(); this.id = id; this.last = id;
    const a = this.el; a.src = 'audio/' + id + '.mp3';
    a.onended = () => { if (tok === this.token) this.emit('ended', id); };
    a.onerror = () => { if (tok === this.token) this.speakTTS(id, tok); };
    const p = a.play(); if (p) p.catch(() => { });
    this.emit('change', id);
  },
  stopAudio() { try { this.el.pause(); } catch (e) { } try { speechSynthesis.cancel(); } catch (e) { } },
  replay() { if (this.last) this.play(this.last); },
  on(fn) { this.listeners.add(fn); }, emit(ev, id) { for (const f of this.listeners) f(ev, id); },
};
