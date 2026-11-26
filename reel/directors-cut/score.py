"""Original 15-second instrumental cue. Render with Python 3 and FFmpeg."""
from array import array
import math
from pathlib import Path
import random
import subprocess
from tempfile import TemporaryDirectory
import wave

RATE = 48000
DURATION = 15
TAU = 2 * math.pi
TEMPO = 118
BEAT = 60 / TEMPO
rng = random.Random(31709)
left = array('f', [0]) * (RATE * DURATION)
right = array('f', [0]) * (RATE * DURATION)


def place(time, signal, gain=1, pan=0):
    start = round(time * RATE)
    level_l = gain * math.cos((pan+1)*math.pi/4)
    level_r = gain * math.sin((pan+1)*math.pi/4)
    for i, value in enumerate(signal):
        pos = start+i
        if pos >= len(left):
            break
        left[pos] += value*level_l
        right[pos] += value*level_r


def render(length, fn):
    count = round(length*RATE)
    return [fn(i/RATE) * min(1, i/28, (count-i)/240) for i in range(count)]


def string(note, damping=.998):
    """Noise-excited, damped delay line (Karplus–Strong), with a body transient."""
    hz = 440 * 2**((note-69)/12)
    size = round(RATE/hz-.5)
    ring = [rng.uniform(-1,1) for _ in range(size)]
    mean = sum(ring)/size
    ring = [v-mean for v in ring]
    pos = 0
    body = 0
    values = []
    for i in range(round(RATE*.87)):
        v = ring[pos]
        nx = (pos+1)%size
        ring[pos] = damping*(v+ring[nx])*.5
        body += .24*(v-body)
        t = i/RATE
        values.append((.71*body + .29*v) * min(1,i/38) * math.exp(-2.8*t))
        pos = nx
    return values


def chord(at, notes, volume, direction=1):
    notes = list(notes[::direction])
    for i,n in enumerate(notes):
        take = string(n)
        when = at + .014*i
        pan = -.34 + .20*i
        place(when, take, volume, pan)
        place(when+.051, take, volume*.085, -pan)
        place(when+.122, take, volume*.039, -pan)


def tap(at, kind, volume, pan=0):
    # Resonant ceramic, wood and membrane impacts, synthesized with short noisy transients.
    modes, drop, duration = {
        'porcelain': ([(1242,1),(2790,.44),(3860,.17)], 21,.31),
        'wood': ([(510,1),(738,.56),(1518,.26)], 45,.13),
        'rim': ([(875,1),(1207,.44),(1780,.35)], 62,.12),
        'kick': ([(57,1),(114,.25)], 15,.28),
    }[kind]
    def hit(t):
        bump = 1.5*(1-math.exp(-45*t)) if kind=='kick' else 0
        tone = sum(amp*math.sin(TAU*(hz*t+bump)) for hz,amp in modes)
        return tone*math.exp(-drop*t) + .26*rng.uniform(-1,1)*math.exp(-200*t)
    place(at, render(duration,hit),volume,pan)


def brush(at, length, gain, pan=0, reverse=False):
    prev = 0
    smooth = 0
    values = []
    for i in range(round(length*RATE)):
        white = rng.uniform(-1,1)
        high = white-prev
        smooth += .37*(high-smooth)
        prev = white
        k = i/(length*RATE)
        env = (math.sin(math.pi*k)**.7 * (k if reverse else 1-k))
        values.append(smooth*env)
    place(at, values,gain,pan)


def sub(at, note, length, volume):
    hz = 440 * 2**((note-69)/12)
    def tone(t):
        p = TAU*hz*t
        return (math.sin(p)+.52*math.sin(2*p)+.21*math.sin(3*p)) * min(1,t/.018)*math.exp(-3*t)
    place(at,render(length,tone),volume)


# Cold open: fingertip on ceramic and a brushed sweep into the name reveal.
tap(.075,'porcelain',.19,-.19)
tap(.19,'wood',.125,.09)
chord(.28,[62,69,72,76],.31)
brush(1.78,.245,.30,.21,True)
# Dry pocket starts at the founder cut. Ghost notes alternate around the stereo centre.
for i in range(22):
    t=2.05+i*BEAT
    if t > 13.25:
        break
    if i % 4 in (0,2):
        tap(t,'kick',.42 if i%4==0 else .31)
    if i%4 in (1,3):
        brush(t-.012,.078,.48,-.09)
        tap(t+.012,'rim',.095,.18)
    brush(t+.54*BEAT,.056,.21 if i%2==0 else .13, -.33 if i%2 else .28)
    if i%4 == 3:
        tap(t+.76*BEAT,'wood',.067,-.27)
# Voicing changes follow the cuts, retaining the top note for continuity.
for t,notes,root in [
        (2.05,[62,65,69,72],38),(4.00,[58,62,65,69],34),
        (6.09,[60,64,67,72],36),(8.65,[57,62,65,69],38),
        (10.65,[58,62,65,69],34),(12.22,[60,64,67,69],36)]:
    chord(t,notes,.42)
    chord(t+BEAT*1.54,notes[1:],.23,-1)
    sub(t+.025,root,.42,.24)
    sub(t+1.53*BEAT,root+12,.19,.12)
# Product gesture marks: a low selection click and a brighter two-material confirmation.
tap(7.35,'wood',.26,-.11)
tap(8.65,'porcelain',.18,.09)
tap(8.736,'rim',.075,-.10)
brush(10.48,.16,.23,.18,True)
# A clean pocket directly before the final signature.
for i in range(round(13.18*RATE),round(13.55*RATE)):
    gain=max(0,1-(i/RATE-13.18)/.11)
    left[i]*=gain
    right[i]*=gain
chord(13.55,[62,65,69,74],.51)
tap(13.55,'wood',.16,-.12)
sub(13.56,38,.54,.23)
tap(14.50,'porcelain',.12,.13)
tap(14.66,'wood',.068,-.12)

with TemporaryDirectory() as directory:
    raw = Path(directory)/'premaster.wav'
    interleaved = array('h')
    for i,(l,r) in enumerate(zip(left,right)):
        fade = min(1,(len(left)-i)/(RATE*.09))
        interleaved.extend(round(32767*math.tanh(s*1.18)*fade) for s in (l,r))
    with wave.open(str(raw),'wb') as out:
        out.setparams((2,2,RATE,0,'NONE','NONE'))
        out.writeframes(interleaved.tobytes())
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(raw),'-af',
                    'highpass=f=37,loudnorm=I=-15:TP=-1.2:LRA=8','-ar',str(RATE),
                    '-ac','2',str(Path(__file__).with_name('score.wav'))],check=True)
