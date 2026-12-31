"""Golden Dragon announcer: one woman's voice (Kokoro, Apache 2.0). Files go to assets/audio/voice.
Needs kokoro-onnx, soundfile, ffmpeg and the model files from github.com/thewh1teagle/kokoro-onnx/releases.
Usage: python3 make_voice.py <model dir> <out dir>"""
import sys, subprocess, soundfile as sf
from kokoro_onnx import Kokoro
model, out = sys.argv[1], sys.argv[2]
k = Kokoro(model + '/kokoro-v1.0.int8.onnx', model + '/voices-v1.0.bin')
LINES = {
    'Welcome': 'Welcome to Golden Dragon!',
    'Boss_Approaching': 'Look out! Boss approaching!',
    'Big_Win': 'Big win!',
    'Mega_Win': 'Wow! Mega win!',
    'Jackpot_Minor': 'Jackpot! You hit the Minor!',
    'Jackpot_Major': 'Jackpot! You hit the Major!',
    'Jackpot_Grand': 'Jackpot! The Grand jackpot!',
    'Jackpot_Mega': 'Oh my gosh! Mega jackpot!',
    'Great_Shot': 'Great shot!',
    'Shoot_Again': 'Shoot again!',
    'Thats_Great': "Hey, that's great!",
    'Nice_One': 'Nice one!',
}
for name, text in LINES.items():
    audio, sr = k.create(text, voice='af_heart', speed=1.04, lang='en-us')
    sf.write('/tmp/line.wav', audio, sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/line.wav', '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-15:TP=-2', '-ac', '1', '-ar', '44100', '-b:a', '80k', f'{out}/{name}.mp3'], check=True)
    print(name, round(len(audio) / sr, 2))
