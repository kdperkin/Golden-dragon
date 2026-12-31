# Original jackpot music, one piece per jackpot, made from scratch here (no samples, no recordings).
# 160 beats a minute, so the five hits of the scene (1.5 s, then every .75 s) and the banner slam (5.25 s) land on the beat.
# Out: assets/audio/jackpot-<tier>.mp3
import numpy as np, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
R = 44100; B = .375; END = 9.75; NS = int((END+.6)*R); rng = np.random.default_rng(7)
hz = lambda k: 440*2**((k-69)/12)
def env(n, a, d, r=.03): t = np.arange(n)/R; return np.minimum(1, t/a)*np.exp(-t/d)*np.minimum(1, np.maximum(0, (n/R-t)/r))
def lp(x, f, o=2): return sosfilt(butter(o, min(f, R*.45), 'low', fs=R, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, 'high', fs=R, output='sos'), x)
def brass(k, L, bright=1.):
    n = int(L*R); t = np.arange(n)/R; f = hz(k); y = np.zeros(n); vib = .004*np.sin(2*np.pi*5.3*t)*np.clip((t-.18)*4, 0, 1); ph = 2*np.pi*np.cumsum(f*(1+vib-.02*np.exp(-t*45)))/R
    for d in (-.0035, 0, .0035):
        for h in range(1, 15):
            if f*h > 9000: break
            y += np.sin(ph*h*(1+d)+h*d*300)/h*np.minimum(1, t/(.012+.006*h))*np.exp(-h*.11/bright*(1+1.6*np.clip(t/L, 0, 1)))
    return np.tanh(y*.5)*np.minimum(1, t/.018)*np.minimum(1, np.maximum(0, (L-t)/.07))*(.62+.38*np.exp(-t*5))
def choir(k, L):
    n = int(L*R); t = np.arange(n)/R; y = np.zeros(n)
    for d in (-.006, -.002, .003, .007):
        ph = 2*np.pi*np.cumsum(hz(k)*(1+d+.005*np.sin(2*np.pi*(4.6+d*60)*t+d*900)))/R
        for h in range(1, 12): f = hz(k)*h; y += np.sin(ph*h)/h*(np.exp(-((f-720)/260)**2)+.7*np.exp(-((f-1150)/300)**2)+.25*np.exp(-((f-2700)/500)**2)+.12)
    return y*.35*np.minimum(1, t/.09)*np.minimum(1, np.maximum(0, (L-t)/.25))
def oud(k, L):
    n = int(L*R); p = R/hz(k); m = int(p); b = lp(rng.uniform(-1, 1, m), 5200); y = np.zeros(n); y[:m] = b
    for i in range(m, n, m): s = y[i-m:i]; q = .5*(s+np.roll(s, 1))*.992; y[i:i+m] = q[:min(m, n-i)]
    t = np.arange(n)/R; ix = t*R*(m/p); return np.interp(ix % (n-1), np.arange(n), y)*env(n, .001, .5)*1.5
def ney(k, L):
    n = int(L*R); t = np.arange(n)/R; v = .007*np.sin(2*np.pi*5.6*t)*np.clip((t-.12)*5, 0, 1); ph = 2*np.pi*np.cumsum(hz(k)*(1+v-.03*np.exp(-t*28)))/R
    return (np.sin(ph)+.28*np.sin(2*ph)+.12*np.sin(3*ph)+.10*hp(rng.normal(size=n), 2500)*np.exp(-t*7))*np.minimum(1, t/.03)*np.minimum(1, np.maximum(0, (L-t)/.06))*.7
def bell(k, L=1.6): n = int(L*R); t = np.arange(n)/R; f = hz(k); return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*d) for m, a, d in [(1, 1, 3), (2.76, .5, 5), (5.4, .3, 8), (8.9, .15, 12)])*np.minimum(1, (L-t)/.1)
def strings(k, L):
    n = int(L*R); t = np.arange(n)/R; y = sum(2*((hz(k)*(1+d)*t+d*99) % 1)-1 for d in (-.006, -.002, .003, .007)); return lp(y, 2600)*.25*np.minimum(1, t/.02)*np.minimum(1, np.maximum(0, (L-t)/.05))
def taiko(p=1.): n = int(1.3*R); t = np.arange(n)/R; return np.sin(2*np.pi*(48*p*t+2.6*(1-np.exp(-26*t))))*np.exp(-t*4.2)+.5*lp(rng.normal(size=n), 700)*np.exp(-t*26)+.2*rng.normal(size=n)*np.exp(-t*170)
def dum(): n = int(.35*R); t = np.arange(n)/R; return np.sin(2*np.pi*(92*t+1.1*(1-np.exp(-50*t))))*np.exp(-t*13)+.12*rng.normal(size=n)*np.exp(-t*120)
def tek(): n = int(.14*R); t = np.arange(n)/R; return hp(rng.normal(size=n), 2400)*np.exp(-t*60)*.7+.5*np.sin(2*np.pi*620*t)*np.exp(-t*55)
def shake(): n = int(.09*R); t = np.arange(n)/R; return hp(rng.normal(size=n), 6500)*np.exp(-t*45)*np.minimum(1, t/.008)
def cym(L=3.): n = int(L*R); t = np.arange(n)/R; return hp(rng.normal(size=n), 4200)*np.exp(-t*1.7)*np.minimum(1, (L-t)/.2)
def rise(L): n = int(L*R); u = np.arange(n)/n; x = hp(rng.normal(size=n), 900); return (x*(1-u)+hp(x, 5000)*u*1.6)*u**2.4

def piece(tier):
    st = np.zeros((2, NS)); wet = np.zeros((2, NS))
    def put(x, at, g, pan=0., rev=.3):
        i = int(round(at*R)); m = min(len(x), NS-i)
        if m <= 0: return
        l, r = np.cos((pan+1)*np.pi/4)*1.414, np.sin((pan+1)*np.pi/4)*1.414
        for c, q in ((0, l), (1, r)): st[c, i:i+m] += x[:m]*g*q; wet[c, i:i+m] += x[:m]*g*q*rev
    T = {'minor': 62, 'major': 64, 'grand': 60, 'mega': 62}[tier]; big = {'minor': 0, 'major': 1, 'grand': 2, 'mega': 3}[tier]      # keys D, E, C, D
    H = [1.5+.75*i for i in range(5)]; SL = 5.25
    # lead-in: rising air, a drum roll and a run up the scale (the Hijaz scale: Egypt at once)
    hij = [0, 1, 4, 5, 7, 8, 10, 12]
    put(rise(1.5), 0, .16+.04*big, 0, .2)
    for i in range(16): put(dum() if i % 4 == 0 else tek(), i*B/4, .10+.022*i, .35*(-1)**i, .15)
    for i in range(8): put((oud if tier != 'major' else ney)(T+hij[i], .5), .75+i*B/4, .26, -.3+.08*i, .35)
    if big >= 2: put(choir(T-12, 1.6), 0, .16); put(choir(T-5, 1.6), 0, .12)
    # five hits, each a step higher
    root = {'minor': [0, 1, 0, 5, 7], 'major': [0, 5, 7, 8, 10], 'grand': [0, 1, 4, 5, 7], 'mega': [0, 1, 5, 8, 7]}[tier]
    for i, h in enumerate(H):
        k = T+root[i]; third = 4 if (root[i] in (0, 1, 8, 7)) else 3
        put(taiko(1+.05*i), h, .62+.05*i, 0, .3); put(cym(1.2), h, .05+.012*i, .3)
        L = .3 if i < 4 else .62
        for j, n in enumerate([k-12, k-5, k, k+third, k+7]): put(brass(n, L, 1+.12*i), h, .125, -.5+.25*j, .4)
        put(strings(k+12, .16), h, .10, -.5); 
        for j in range(3): put(strings(k+12, .12), h+B*(j+1)/2, .09, -.5); put(strings(k+7, .12), h+B*(j+1)/2, .07, .5)
        for j, d in enumerate([1, 1.5]): put(dum() if j == 0 else tek(), h+B*d, .3, .25)
        put(tek(), h+B*.5, .22, -.3)
        if big: put(oud(k+12, .4), h+B, .24, .4); put(oud(k+13 if root[i] == 0 else k+15, .3), h+B*1.5, .22, .4)
        if big >= 2: put(choir(k, .7), h, .15, -.2); put(choir(k+7, .7), h, .13, .2)
        put(bell(k+24), h, .06+.01*i, .2, .6)
    put(rise(.74), SL-.75, .22, 0, .2)
    for i in range(8): put(taiko(1.5), SL-.75+i*B/4, .10+.035*i, .2*(-1)**i, .1)
    # the slam and the fanfare: twelve beats
    put(taiko(.85), SL, 1.0, 0, .35); put(taiko(1.3), SL, .5); put(cym(), SL, .17, -.2, .4); put(cym(), SL+.01, .15, .35, .4)
    prog = {'minor': [(0, 4), (5, 4), (0, 4)], 'major': [(0, 4), (8, 3), (10, 4)], 'grand': [(0, 4), (1, 4), (0, 4)], 'mega': [(0, 4), (8, 4), (10, 4)]}[tier]
    mel = {'minor': [(0, 12, .5), (.5, 12, .5), (1, 16, 1), (2, 19, .5), (2.5, 17, .5), (3, 16, 1), (4, 17, .5), (4.5, 19, .5), (5, 21, 1), (6, 19, 1), (7, 17, 1), (8, 16, .5), (8.5, 19, .5), (9, 24, 3)],
           'major': [(0, 19, 1.5), (1.5, 17, .5), (2, 16, 1), (3, 19, 1), (4, 20, 1.5), (5.5, 19, .5), (6, 17, 1), (7, 15, 1), (8, 17, 1), (9, 19, .5), (9.5, 22, .5), (10, 24, 2.4)],
           'grand': [(0, 12, 1), (1, 13, .5), (1.5, 16, .5), (2, 19, 2), (4, 20, 1), (5, 17, .5), (5.5, 16, .5), (6, 13, 1), (7, 17, 1), (8, 16, .5), (8.5, 17, .5), (9, 19, .5), (9.5, 20, .5), (10, 24, 2.4)],
           'mega': [(0, 19, 1), (1, 24, 1), (2, 23, .5), (2.5, 24, .5), (3, 19, 1), (4, 20, 1), (5, 24, 1), (6, 27, 1.5), (7.5, 24, .5), (8, 22, 1), (9, 26, 1), (10, 28, 2.4)]}[tier]
    for s, k, L in mel:
        at = SL+s*B; put(brass(T+k, L*B*.96+.05, 1.35), at, .20, -.15, .4); put(brass(T+k-12, L*B*.96+.05, 1.1), at, .14, .2, .4)
        if tier == 'major': put(ney(T+k+12, L*B), at, .11, .45, .5)
        if tier == 'mega': put(choir(T+k, L*B+.15), at, .19, 0, .5); put(bell(T+k+12), at, .06, .4, .6)
        if tier == 'minor': put(oud(T+k+12, .5), at, .22, .4, .4)
        if tier == 'grand': put(choir(T+k-12, L*B+.15), at, .22, 0, .5)
    for b, (r0, th) in enumerate(prog):
        ch = [r0-12, r0-5, r0, r0+th, r0+7]
        if b == 2: ch = [r0-12, r0-5, r0, r0+4, r0+7]
        for j, n in enumerate(ch): put(brass(T+n, 4*B*.95, .7), SL+b*4*B, .055, -.6+.3*j, .4); put(strings(T+n+12, 4*B*.98), SL+b*4*B, .032, .6-.3*j, .4)
        for q in range(8): put(strings(T+r0-12, .15), SL+(b*4+q/2)*B, .13, -.1, .1)
        for q in range(16): put(bell(T+12+[r0, r0+th, r0+7, r0+12][[0, 1, 2, 3, 2, 1][q % 6]], .5), SL+(b*4+q/4)*B, .028+.006*big, .6*np.sin(q), .5); put(shake(), SL+(b*4+q/4)*B, .05 if q % 2 else .09, .5, .05)
        # the maqsum, Egypt's everyday drum pattern: dum tek - tek dum - tek -
        for q, d in [(0, 1), (.5, 0), (1.5, 0), (2, 1), (3, 0), (3.5, 0)]: put(dum() if d else tek(), SL+(b*4+q)*B, .55 if d else .36, .1 if d else -.35, .15)
        put(taiko(), SL+b*4*B, .5 if b else 0, 0, .3); put(taiko(1.2), SL+(b*4+2)*B, .28+.05*big, 0, .3)
    # last chord, held in the hall
    e = SL+10*B
    for j, n in enumerate([-24, -12, -5, 0, 4, 7, 12]): put(brass(T+n, .75, 1.2), e, .075, -.6+.2*j, .6)
    put(taiko(.85), e, .8, 0, .4); put(cym(1.4), e, .14, 0, .5)
    n = int(1.9*R); t = np.arange(n)/R; ir = np.stack([lp(rng.normal(size=n), 6500)*np.exp(-t*3.4)*np.minimum(1, t/.012) for _ in (0, 1)]); ir /= np.sqrt((ir**2).sum(1, keepdims=True))
    out = st+np.stack([fftconvolve(wet[c], ir[c])[:NS] for c in (0, 1)])*.9
    out = hp(out, 32); out /= np.percentile(np.abs(out), 99.7); out = np.tanh(out*1.05)*.86
    n = int((END+.4)*R); out = out[:, :n]; f = int(.7*R); out[:, -f:] *= np.linspace(1, 0, f)**1.5
    return out
def sting(kind):         # short pieces for events in play: a boss arriving, a big catch
    L = 2.2 if kind == 'boss' else 2.4; n = int(L*R); st = np.zeros((2, n+R))
    def put(x, at, g, pan=0.): i = int(at*R); m = min(len(x), n+R-i); st[0, i:i+m] += x[:m]*g*(1-pan*.6); st[1, i:i+m] += x[:m]*g*(1+pan*.6)
    if kind == 'boss':
        for i, (at, k) in enumerate([(0, 38), (.375, 39), (.75, 38)]):
            put(taiko(.8), at, .8)
            for j, q in enumerate([0, 12, 19, 24]): put(brass(k+q, .3 if i < 2 else 1.1, .9), at, .17, -.5+.33*j)
        put(choir(50, 1.4), .75, .3); put(choir(57, 1.4), .75, .22); put(rise(.75), 0, .12); put(cym(1.4), .75, .10)
        for i in range(8): put(tek(), 1.1+i*.094, .1+.02*i, .4*(-1)**i)
    else:
        for at, k, d in [(0, 74, .16), (.1875, 78, .16), (.375, 81, .16), (.5625, 86, 1.2)]:
            for q in (0, -5, -12): put(brass(k+q, d, 1.3), at, .19, q/14)
            put(bell(k+12), at, .12, .4); put(oud(k, .4), at, .2, -.4)
        put(taiko(), 0, .7); put(taiko(.85), .5625, .9); put(cym(1.7), .5625, .14)
        for i in range(12): put(bell(86+[0, 4, 7, 12][i % 4], .5), .75+i*.094, .06, .6*np.sin(i))
    ir = lp(rng.normal(size=R), 6000)*np.exp(-np.arange(R)/R*5); ir /= np.sqrt((ir**2).sum()); out = np.stack([(c+.35*fftconvolve(c, ir)[:len(c)])[:n] for c in st]); out /= np.percentile(np.abs(out), 99.7); out = np.tanh(out)*.84; f = int(.4*R); out[:, -f:] *= np.linspace(1, 0, f)**1.5; return out
if __name__ == '__main__':
    def save(x, name): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '128k', f'assets/audio/{name}.mp3'], input=(x.T*32767).astype('<i2').tobytes(), check=True)
    for k in ['boss', 'win']: save(sting(k), 'event-'+k)
    for tier in ['minor', 'major', 'grand', 'mega']:
        save(piece(tier), 'jackpot-'+tier)
