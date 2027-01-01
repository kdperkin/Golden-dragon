"""Original Chinese lo-fi hip hop for Golden Dragon, written and synthesized here (no samples, no outside recordings).
Usage: python3 compose_music.py [out_dir]   (needs numpy, scipy, ffmpeg)"""
import numpy as np, subprocess, sys, os, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100
rng = np.random.default_rng(8)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda s: np.arange(int(s * SR)) / SR
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)

def guzheng(m, dur=2.2, bend=0.0, bright=.62):
    f = hz(m); n = int(dur * SR); p = int(SR / f)
    out = np.zeros(n + p + 1)
    burst = rng.uniform(-1, 1, p); burst = bright * burst + (1 - bright) * np.roll(burst, 1)
    burst -= burst.mean(); out[:p] = burst
    loss = .9965 if m > 70 else .998
    for i in range(p, n + p, p):                       # Karplus-Strong, one period at a time
        a = out[i - p:i]; prev = np.concatenate(([out[i - p - 1] if i - p - 1 >= 0 else 0], a[:-1]))
        seg = loss * .5 * (a + prev); out[i:i + p] = seg[:len(out[i:i + p])]
    x = out[:n]
    if bend:                                           # pressed string: the note slides up after the pluck
        t = T(dur)[:n]; ratio = 2 ** (bend / 12 * np.clip((t - .12) / .18, 0, 1) / 1)
        pos = np.cumsum(ratio); x = np.interp(pos, np.arange(n), x, right=0)
    return x * np.minimum(1, (dur - T(dur)[:n]) / .15) * .9

def flute(m, dur, erhu=False):
    t = T(dur); f = hz(m)
    vib = 1 + (.009 if erhu else .006) * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - .18) / .3, 0, 1)
    slide = 2 ** (-(1.2 if erhu else .35) / 12 * np.exp(-t / .05))
    ph = 2 * np.pi * np.cumsum(f * vib * slide) / SR
    if erhu: x = sum(np.sin(k * ph) / k ** 1.25 for k in range(1, 12)); x = filt(x, 'bandpass', [280, 3200]) * 1.1
    else:
        x = np.sin(ph) + .28 * np.sin(2 * ph) + .12 * np.sin(3 * ph)
        x += filt(rng.normal(0, 1, len(t)), 'bandpass', [f * 1.5, min(f * 4, 9000)]) * .09
    env = np.minimum(1, t / (.12 if erhu else .06)) * np.clip((dur - t) / .18, 0, 1)
    return x * env * .5

def keys(notes, dur):
    t = T(dur); x = 0
    for m in notes:
        f = hz(m) * (1 + .0015 * np.sin(2 * np.pi * .7 * t))
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = x + np.sin(ph + 1.1 * np.exp(-t * 3) * np.sin(ph)) + .15 * np.sin(2 * ph) * np.exp(-t * 4)
    env = np.minimum(1, t / .015) * np.exp(-t * .9) * np.clip((dur - t) / .1, 0, 1)
    return x * env * .16 * (1 - .12 * np.sin(2 * np.pi * 4.3 * t))

def bass(m, dur):
    t = T(dur); ph = 2 * np.pi * hz(m) * t
    return np.tanh(1.6 * (np.sin(ph) + .2 * np.sin(2 * ph))) * np.minimum(1, t / .01) * np.clip((dur - t) / .08, 0, 1) * .55
def kick():
    t = T(.4); return np.sin(2 * np.pi * np.cumsum(46 + 90 * np.exp(-t * 34)) / SR) * np.exp(-t * 9) * 1.1
def snare():
    t = T(.3); return (filt(rng.normal(0, 1, len(t)), 'bandpass', [900, 6000]) * np.exp(-t * 17) * .7 + np.sin(2 * np.pi * 185 * t) * np.exp(-t * 25) * .5)
def hat(open_=False):
    t = T(.25 if open_ else .07); return filt(rng.normal(0, 1, len(t)), 'highpass', 7000) * np.exp(-t * (14 if open_ else 70)) * .28
def woodblock(f=900):
    t = T(.12); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.7 * t)) * np.exp(-t * 55) * .35
def gong():
    t = T(4); x = sum(a * np.sin(2 * np.pi * f * t * (1 + .004 * np.exp(-t))) * np.exp(-t * d) for f, a, d in ((98, 1, .9), (147.3, .6, 1.1), (233, .5, 1.4), (311, .35, 1.8), (466, .25, 2.4)))
    return x * np.minimum(1, t / .02) * .25
def coin():
    t = T(.5); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * 12) for f in (2093, 3136)) * .06

def track(name, bpm, chords, roots, melody, lead, extras, bars_plan):
    beat = 60 / bpm; bar = 4 * beat; total = len(bars_plan) * bar
    n = int((total + 4) * SR)
    bus = {k: np.zeros((n, 2)) for k in ('drums', 'music', 'mel')}
    def put(b, x, at, gain=1.0, pan=0.0):
        i = int(max(0, at) * SR); x = x[:n - i]
        bus[b][i:i + len(x), 0] += x * gain * np.sqrt((1 - pan) / 2) * 1.41
        bus[b][i:i + len(x), 1] += x * gain * np.sqrt((1 + pan) / 2) * 1.41
    swing = lambda s: s * beat / 4 + (beat * .07 if s % 2 else 0)      # sixteenth step with swing
    duck = np.ones(n)
    for b, part in enumerate(bars_plan):
        t0 = b * bar; c = b % len(chords); drums = part != 'intro' and part != 'break'
        put('music', keys(chords[c], bar * .62), t0, .9, -.15)
        put('music', keys(chords[c], bar * .42), t0 + swing(10), .55, .2)
        if part != 'intro':
            put('music', bass(roots[c], beat * 1.4), t0); put('music', bass(roots[c], beat * .6), t0 + swing(7), .8); put('music', bass(roots[c] + 7, beat * .9), t0 + swing(10), .7)
        if drums:
            for s in (0, 7, 10) if b % 2 == 0 else (0, 3, 10):
                put('drums', kick(), t0 + swing(s), .95 if s == 0 else .7)
                i = int((t0 + swing(s)) * SR); d = T(.28); duck[i:i + len(d)] *= (1 - .42 * np.exp(-d * 11))[:n - i]
            for s in (4, 12): put('drums', snare(), t0 + swing(s) + .008, .75)
            for s in range(0, 16, 2): put('drums', hat(s == 14 and b % 4 == 3), t0 + swing(s) + rng.uniform(0, .006), .55 + .25 * (s % 4 == 0), .25)
            if b % 4 == 3:
                for s in (13, 15): put('drums', hat(), t0 + swing(s), .5, .25)
        extras(put, b, part, t0, swing, chords[c])
        if part in ('A', 'B', 'break', 'intro'):
            line = melody[(b % len(melody))]
            for step, note, length, *how in line:
                if part == 'intro' and step % 4: continue
                at = t0 + swing(step) + rng.uniform(-.006, .01)
                if part == 'B' and lead: put('mel', flute(note, length * beat / 4 * 1.1, lead == 'erhu'), at, .5, .12)
                else:
                    put('mel', guzheng(note, 2.4, how[0] if how else 0), at, .62, -.1)
                    if length >= 8:                             # tremolo on long notes, as a guzheng player would
                        for k in range(1, 6): put('mel', guzheng(note, .7), at + .35 + k * .085, .2 - k * .02, -.1)
    # reverb, pump, vinyl and tape colour
    ir = np.stack([rng.normal(0, 1, int(1.8 * SR)) * np.exp(-T(1.8) * 3.4) for _ in range(2)], 1) * .022
    ir = np.stack([filt(ir[:, k], 'bandpass', [250, 5200]) for k in range(2)], 1)
    wet = np.stack([fftconvolve(bus['mel'][:, k] + .5 * bus['music'][:, k], ir[:, k])[:n] for k in range(2)], 1)
    echo = np.zeros((n, 2)); d = int(beat * .75 * SR); echo[d:] = bus['mel'][:-d, ::-1] * .22
    mix = bus['drums'] * .8 + (bus['music'] * .85 + bus['mel'] + wet + echo) * duck[:, None]
    crackle = np.zeros(n); idx = rng.integers(0, n, int(total * 14)); crackle[idx] = rng.uniform(-1, 1, len(idx)) * rng.random(len(idx)) ** 3
    noise = filt(crackle, 'bandpass', [600, 7000]) * .22 + filt(rng.normal(0, 1, n), 'lowpass', 3000) * .0035
    mix += noise[:, None]
    wob = np.arange(n) + 9 * np.sin(2 * np.pi * .55 * np.arange(n) / SR)
    mix = np.stack([np.interp(wob, np.arange(n), mix[:, k]) for k in range(2)], 1)
    mix = np.stack([filt(filt(mix[:, k], 'lowpass', 9500), 'highpass', 32) for k in range(2)], 1)
    mix = mix[:int((total + 1.5) * SR)]
    mix = np.tanh(mix / np.percentile(np.abs(mix), 99.6) * 1.15) * .89
    mix[-int(1.5 * SR):] *= np.linspace(1, 0, int(1.5 * SR))[:, None]
    wav = name + '.wav'
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', 'loudnorm=I=-15:TP=-1.2', '-ar', '44100', '-b:a', '160k', name + '.mp3'], check=True)
    os.remove(wav); print(name, round(len(mix) / SR), 's')

out = sys.argv[1] if len(sys.argv) > 1 else '.'
plan = ['intro'] * 2 + ['A'] * 8 + ['B'] * 8 + ['A'] * 4

# 1. Jade Lantern: laid back, guzheng lead, flute answer (D major pentatonic)
def x1(put, b, part, t0, sw, ch):
    if b % 4 == 3: put('mel', woodblock(), t0 + sw(14), .7, .4)
track(f'{out}/Jade Lantern', 78,
      [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 71]], [38, 35, 31, 33],
      [[(0, 78, 4), (4, 81, 2), (6, 83, 6), (12, 81, 4)], [(0, 78, 6), (6, 76, 2), (8, 74, 8)],
       [(0, 71, 2), (2, 74, 2), (4, 76, 4, 2), (10, 78, 6)], [(0, 76, 4), (4, 74, 2), (6, 71, 2), (8, 69, 8)]], 'flute', x1, plan)

# 2. Dragon Market: head-nod hip hop with arcade bounce, woodblocks, gong (A minor pentatonic)
def x2(put, b, part, t0, sw, ch):
    if b in (2, 10, 18): put('music', gong(), t0, .9)
    if part in ('A', 'B'):
        for s, f in ((2, 900), (6, 1200), (11, 900)): put('drums', woodblock(f), t0 + sw(s), .5, -.45)
        if b % 2: put('mel', coin(), t0 + sw(15), 1, .5)
        for k, s in enumerate((3, 6, 9, 14)): put('mel', guzheng(ch[k % len(ch)] + 12, .5), t0 + sw(s), .22, .45)
track(f'{out}/Dragon Market', 90,
      [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 55, 59, 62]], [33, 29, 26, 28],
      [[(0, 81, 2), (3, 81, 1), (4, 84, 2), (6, 81, 2), (8, 79, 4), (12, 76, 4)], [(0, 76, 2), (2, 79, 2), (4, 81, 6, 2), (12, 79, 2), (14, 76, 2)],
       [(0, 74, 3), (3, 76, 3), (6, 79, 2), (8, 76, 4), (12, 74, 4)], [(0, 72, 2), (2, 74, 2), (4, 76, 2), (6, 79, 2), (8, 81, 8)]], 'flute', x2, plan)

# 3. Moon Teahouse: slow and smooth, erhu sings the second half (E minor pentatonic)
def x3(put, b, part, t0, sw, ch):
    if part == 'intro' or b % 8 == 7:
        for k, note in enumerate((64, 67, 69, 71, 74, 76, 79, 81)): put('mel', guzheng(note, 1.6), t0 + sw(8) + k * .07, .25, -.3 + k * .08)
track(f'{out}/Moon Teahouse', 72,
      [[52, 55, 59, 62], [48, 52, 55, 59], [55, 59, 62, 66], [50, 57, 60, 64]], [28, 36, 31, 38],
      [[(0, 71, 8), (8, 74, 4), (12, 76, 4)], [(0, 79, 6), (6, 76, 2), (8, 74, 8, 2)],
       [(0, 71, 4), (4, 69, 4), (8, 71, 4), (12, 74, 4)], [(0, 76, 10), (10, 74, 2), (12, 71, 4)]], 'erhu', x3, plan)

# 4. Golden Koi: bright and bouncy, guzheng runs with a flute hook (G major pentatonic)
def x4(put, b, part, t0, sw, ch):
    if part in ('A', 'B'):
        for s in (2, 10): put('drums', woodblock(1050), t0 + sw(s), .45, .5)
        if b % 4 == 1: put('mel', coin(), t0 + sw(7), 1, -.4)
    if b % 8 == 7:
        for k, note in enumerate((67, 69, 71, 74, 76, 79)): put('mel', guzheng(note, 1.2), t0 + sw(12) + k * .06, .22, -.2 + k * .08)
track(f'{out}/Golden Koi', 96,
      [[55, 59, 62, 66], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 60]], [31, 28, 36, 38],
      [[(0, 79, 2), (2, 81, 2), (4, 83, 4), (8, 86, 2), (10, 83, 2), (12, 81, 4)], [(0, 79, 4), (4, 76, 2), (6, 74, 2), (8, 76, 8, 2)],
       [(0, 74, 2), (2, 76, 2), (4, 79, 2), (6, 81, 2), (8, 83, 4), (12, 81, 4)], [(0, 79, 3), (3, 76, 3), (6, 74, 2), (8, 71, 8)]], 'flute', x4, plan)

# 5. Jade Temple: moody and deep, erhu takes the second half (C minor pentatonic)
def x5(put, b, part, t0, sw, ch):
    if b in (2, 10, 18): put('music', gong(), t0, .7)
    if part in ('A', 'B') and b % 2: put('drums', woodblock(700), t0 + sw(14), .5, -.4)
track(f'{out}/Jade Temple', 82,
      [[48, 51, 55, 58], [44, 48, 51, 55], [46, 50, 53, 58], [43, 46, 50, 53]], [36, 32, 34, 31],
      [[(0, 72, 4), (4, 75, 4), (8, 77, 6, 1), (14, 75, 2)], [(0, 72, 6), (6, 70, 2), (8, 67, 8)],
       [(0, 70, 2), (2, 72, 2), (4, 75, 4), (8, 79, 4), (12, 77, 4)], [(0, 75, 8), (8, 72, 4), (12, 70, 4)]], 'erhu', x5, plan)

# 6. Red Envelope: festive head-nod, woodblocks, coins and a gong on the turn (F major pentatonic)
def x6(put, b, part, t0, sw, ch):
    if b in (2, 10): put('music', gong(), t0, .8)
    if part in ('A', 'B'):
        for s, f in ((3, 950), (6, 1250), (11, 950), (14, 1250)): put('drums', woodblock(f), t0 + sw(s), .42, (-.5, .5)[s % 2])
        if b % 2 == 0: put('mel', coin(), t0 + sw(15), 1, .4)
        for k, s in enumerate((1, 5, 9, 13)): put('mel', guzheng(ch[k % len(ch)] + 12, .45), t0 + sw(s), .18, -.45)
track(f'{out}/Red Envelope', 100,
      [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 58]], [29, 26, 34, 36],
      [[(0, 77, 2), (2, 77, 1), (3, 79, 1), (4, 81, 4), (8, 84, 2), (10, 81, 2), (12, 79, 4)], [(0, 77, 4), (4, 74, 2), (6, 72, 2), (8, 74, 8)],
       [(0, 72, 2), (2, 74, 2), (4, 77, 2), (6, 79, 2), (8, 81, 4, 2), (12, 79, 4)], [(0, 81, 3), (3, 79, 3), (6, 77, 2), (8, 77, 8)]], 'flute', x6, plan)
