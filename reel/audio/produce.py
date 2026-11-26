"""Build Israeli narration, timed captions, and an original music bed.

Requires Python 3, edge-tts 7.3, and FFmpeg on PATH. Run from any directory.
The synthesis service receives only the public script below.
"""
import asyncio
import json
import math
import random
import subprocess
import tempfile
import wave
from array import array
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent
RATE = 48000
# Caption groups within each continuous performance. Scene gaps are intentional.
SCENES = [
    ("hook", "Hila", "+4%", "+4Hz", .18,
     ["רגע, מי זה רָאבֶּן?"]),
    ("names", "Avri", "+7%", "+0Hz", .13,
     ["רז. ובן.", "עכשיו זה מסתדר, אה?"]),
    ("bakery", "Avri", "+9%", "+0Hz", .16,
     ["נגיד שיש לך מאפייה.", "מישהו רואה עוגה,", "בוחר מה בא לו,", "ושולח בקשה.",
      "ככה אתר יכול", "לעבוד בשבילך."]),
    ("tools", "Avri", "+9%", "+0Hz", .12,
     ["אנחנו בונים גם", "כלים לניהול העסק,", "ומפתחים רעיונות", "למוצרים דיגיטליים."]),
    ("cta", "Avri", "+6%", "+0Hz", .16,
     ["מה הייתם רוצים", "שיעבוד יותר טוב בעסק שלכם?", "שלחו לנו הודעה."]),
]


async def synthesize(scene, directory):
    name, voice, speed, pitch, gap, phrases = scene
    path = directory / (name + ".mp3")
    marks = []
    request = edge_tts.Communicate(" ".join(phrases), f"he-IL-{voice}Neural",
                                   rate=speed, pitch=pitch, boundary="WordBoundary")
    with path.open("wb") as output:
        async for event in request.stream():
            if event["type"] == "audio":
                output.write(event["data"])
            elif event["type"] == "WordBoundary":
                marks.append((event["offset"] / 1e7, event["duration"] / 1e7, event["text"]))
    if len(marks) != sum(len(p.split()) for p in phrases):
        raise ValueError((name, marks))
    pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(RATE),
                                   "-ac", "1", "-f", "s16le", "-"])
    samples = array("h", pcm)
    # Preserve consonant onsets and releases while removing long provider padding.
    lead = max(0, marks[0][0] - .065)
    tail = min(len(samples) / RATE, marks[-1][0] + marks[-1][1] + .12)
    # Tighten sentence pauses for short-form delivery without clipping breaths.
    cuts = []
    for previous, current in zip(marks, marks[1:]):
        release = previous[0] + previous[1]
        if current[0] - release > .46:
            cuts.append((release + .12, current[0] - .18))
    for first, last in reversed(cuts):
        del samples[round(first*RATE):round(last*RATE)]
    def offset(t):
        return t - sum(end - start for start, end in cuts if end <= t)
    pace = 1.105
    source = samples[round(lead*RATE):round(offset(tail)*RATE)].tobytes()
    adjusted = subprocess.check_output(["ffmpeg","-v","error","-f","s16le","-ar",str(RATE),
                                        "-ac","1","-i","-","-af",f"atempo={pace}",
                                        "-f","s16le","-"], input=source)
    marks = [((offset(start)-lead)/pace, length/pace, text) for start,length,text in marks]
    return array("h", adjusted), marks, 0


def beat(duration, onset, finish):
    """Original muted plucks, round bass, handclap, and a two-note message sound."""
    bed = array("f", [0]) * round(duration * RATE)
    noise = random.Random(44)
    tau = 2 * math.pi

    def hit(start, length, fn):
        pos = round(start * RATE)
        for i in range(max(0, min(round(length * RATE), len(bed) - pos))):
            t = i / RATE
            bed[pos+i] += fn(t) * min(1, t / .0025)

    for start in (0, duration - .32):
        for delay, hz in ((0, 880), (.093, 1174.66)):
            hit(start+delay, .28, lambda t, hz=hz: .12*math.exp(-t*19)*math.sin(tau*hz*t))
    pulse = 60/111
    step = 0
    while onset + step * pulse / 2 < finish:
        t = onset + step * pulse / 2
        if step % 8 in (0, 5):
            hit(t, .22, lambda x: .19*math.exp(-19*x)*math.sin(tau*(49*x+1.45*(1-math.exp(-33*x)))))
        if step % 8 in (2, 6):
            hit(t, .11, lambda x: .085*math.exp(-35*x)*noise.uniform(-1, 1))
        hit(t, .05, lambda x: .031*math.exp(-78*x)*noise.uniform(-1, 1))
        root = [146.83, 130.81, 174.61, 164.81][(step // 8) % 4]
        if step % 8 in (0, 3, 6):
            hz = root / 2
            hit(t, .33, lambda x: .081*math.exp(-10*x)*math.sin(tau*hz*x))
        if step % 8 in (1, 4, 7):
            hz = root * [2, 2.5, 3][(step%8)//3]
            hit(t, .27, lambda x: .042*math.exp(-15*x)*(math.sin(tau*hz*x)+.23*math.sin(tau*2*hz*x)))
        step += 1
    return bed


async def main():
    with tempfile.TemporaryDirectory() as tmp:
        tracks = await asyncio.gather(*(synthesize(scene, Path(tmp)) for scene in SCENES))
    voice = array("h")
    segments = []
    for scene, (pcm, marks, lead) in zip(SCENES, tracks):
        name, _, _, _, gap, phrases = scene
        voice.extend(array("h", [0])*round(gap*RATE))
        origin = len(voice)/RATE
        voice.extend(pcm)
        index = 0
        for phrase in phrases:
            first = marks[index]
            index += len(phrase.split())
            last = marks[index-1]
            segments.append(dict(scene=name, start=round(origin+first[0]-lead, 3),
                                 end=round(origin+last[0]+last[1]-lead, 3),
                                 text=phrase.replace("רָאבֶּן", "ראבן")))
    voice.extend(array("h", [0])*round(.52*RATE))
    duration = len(voice)/RATE
    music = beat(duration, next(s["start"] for s in segments if s["scene"] == "bakery"), duration-.5)
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/"premix.wav"
        with wave.open(str(path), "wb") as wav:
            wav.setparams((1, 2, RATE, 0, "NONE", "NONE"))
            mixed = array("h", (max(-32767, min(32767, round(v*.88+b*32767))) for v,b in zip(voice,music)))
            wav.writeframes(mixed.tobytes())
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(path),"-af",
                        "loudnorm=I=-15:TP=-1.4:LRA=8","-ar",str(RATE),"-ac","2",str(ROOT/"mix.wav")],check=True)
    (ROOT/"timing.json").write_text(json.dumps(dict(duration=round(duration,3),segments=segments),
                                              ensure_ascii=False,indent=2)+"\n")


if __name__ == "__main__":
    asyncio.run(main())
