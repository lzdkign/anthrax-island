# Narration: ElevenLabs TTS for every line in js/lines.js -> audio/<id>.mp3 (only changed lines regenerated).
# Needs ELEVENLABS_API_KEY in the environment. Never print the key.
import json, os, re, urllib.request, hashlib, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
key = os.environ['ELEVENLABS_API_KEY']
VOICES = {'n': 'JBFqnCBsd6RMkjVDRZzb', 'p': 'iP95p4xoKVk53GoZ742B', 'm': 'iP95p4xoKVk53GoZ742B', 'b': 'iP95p4xoKVk53GoZ742B'}
src = open(f'{R}/js/lines.js').read()
lines = {m.group(1): (m.group(2), m.group(3)) for m in re.finditer(r"^\s*(\w+):\s*\{ v: '(\w)', t: \"(.*?)\" \},?$", src, re.M)}
man_p = f'{R}/tools/tts_manifest.json'
man = json.load(open(man_p)) if os.path.exists(man_p) else {}
os.makedirs(f'{R}/audio', exist_ok=True)
for k, (v, text) in lines.items():
    h = hashlib.md5((v + text).encode()).hexdigest(); out = f'{R}/audio/{k}.mp3'
    if man.get(k) == h and os.path.exists(out): continue
    vs = {"stability": 0.55, "similarity_boost": 0.75, "style": 0.25, "use_speaker_boost": True, "speed": 0.9}
    body = json.dumps({"text": text, "model_id": "eleven_multilingual_v2", "voice_settings": vs}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICES[v]}?output_format=mp3_44100_96', data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    data = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=120) as r: data = r.read(); break
        except Exception as e:
            print('ERR', k, type(e).__name__, getattr(e, 'code', ''), flush=True); time.sleep(4)
    if not data: continue
    open(out, 'wb').write(data); man[k] = h; json.dump(man, open(man_p, 'w'))
    print('ok', k, len(data), flush=True)
print('DONE', len(lines), 'lines')
