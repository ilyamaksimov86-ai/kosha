"""Offline build tool; python render-practices.py /path/to/natasha.onnx. See asset credits."""
import io
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
import onnxruntime
from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parents[1]
onnxruntime.disable_telemetry_events()
voice = PiperVoice.load(sys.argv[1])
config = SynthesisConfig(length_scale=1.11, sentence_silence=0.42, volume=0.81)
scripts = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import { PRACTICES } from './js/practice-scripts.js'; console.log(JSON.stringify(PRACTICES))"
], cwd=ROOT))
out = ROOT / "assets/voice/practices"
out.mkdir(exist_ok=True, parents=True)
for practice in scripts:
    rate = voice.config.sample_rate
    audio = np.zeros(practice["duration"] * rate, dtype="<i2")
    cues = practice["cues"]
    for i, (start, text) in enumerate(cues):
        buf = io.BytesIO()
        with wave.open(buf, "wb") as stream:
            voice.synthesize_wav(text, stream, syn_config=config)
        buf.seek(0)
        with wave.open(buf, "rb") as stream:
            pcm = np.frombuffer(stream.readframes(stream.getnframes()), dtype="<i2")
        next_cue = cues[i+1][0] if i+1 < len(cues) else practice["duration"]
        if len(pcm)/rate > next_cue - start - 0.4:
            raise ValueError(f"{practice['id']} cue {i} is too long: {len(pcm)/rate} s")
        offset = round((start + .18) * rate)
        audio[offset:offset+len(pcm)] = pcm
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(rate),
                    "-ac", "1", "-i", "pipe:0", "-codec:a", "libmp3lame", "-q:a", "5",
                    "-map_metadata", "-1", str(out / (practice["id"] + ".mp3"))],
                   input=audio.tobytes(), check=True)
    print(practice["id"], practice["duration"], "s", flush=True)
