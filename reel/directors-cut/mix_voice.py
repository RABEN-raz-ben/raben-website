"""Fit supplied spoken takes to picture, preserve pauses and master against the score.

python3 mix_voice.py --lines /path/to/lines.json   # lay recorded or synthetic takes to time
python3 mix_voice.py                               # rebuild from retained voice-stem.wav

The manifest is an array of {"file","start","end","text"} objects. Filenames
are relative to the manifest. Only the bounds change on the final timeline;
extra head/tail silence is trimmed and speed is adjusted only on overlong clips.
"""
import argparse
import json
import math
from array import array
from pathlib import Path
from subprocess import check_output, run
from tempfile import TemporaryDirectory
import wave

ROOT = Path(__file__).resolve().parent
RATE = 48000
FRAMES = 15*RATE
STEM = ROOT / 'voice-stem.wav'


def wav(path, samples):
    with wave.open(str(path),'wb') as out:
        out.setparams((1,2,RATE,0,'NONE','NONE'))
        out.writeframes(samples.tobytes())


def extract(source, filters=None):
    args=['ffmpeg','-v','error','-i',str(source)]
    if filters:
        args += ['-af',filters]
    return array('h',check_output(args+['-ac','1','-ar',str(RATE),'-f','s16le','-']))


def bounds(samples):
    # Use 10ms RMS windows; preserve 70 ms of pre-roll and 105 ms of breath/release.
    window=480
    rms=[math.sqrt(sum(x*x for x in samples[i:i+window])/window)
         for i in range(0,len(samples),window)]
    threshold=max(44,max(rms)*.023)
    voiced=[i for i,level in enumerate(rms) if level>threshold]
    return max(0,(voiced[0]-7)*window),min(len(samples),(voiced[-1]+11)*window)


def assemble(manifest):
    stem=array('h',[0])*FRAMES
    timing=[]
    previous=0
    with TemporaryDirectory() as tmp:
        for line in json.loads(manifest.read_text()):
            start=round(line['start']*RATE)
            limit=round(line['end']*RATE)-start
            if start<previous or start+limit>FRAMES:
                raise ValueError(f'Overlapping or out-of-bounds cue: {line}')
            raw=extract(manifest.parent / line['file'])
            lo,hi=bounds(raw)
            clip=raw[lo:hi]
            fitted=Path(tmp)/'trim.wav'
            wav(fitted,clip)
            speed=max(1,len(clip)/limit)
            if speed>1.30:
                raise ValueError(f"Take needs an unnaturally fast read ({speed:.2f}×): {line['text']}")
            filters=f'atempo={speed:.5f},highpass=f=74,acompressor=threshold=0.115:ratio=2.4:attack=11:release=100,afade=t=in:d=0.005'
            clip=extract(fitted,filters)[:limit]
            # Consistent dialogue level, while retaining the shape of each phrase.
            rms=math.sqrt(sum(v*v for v in clip)/len(clip))
            gain=min(5,4150/max(1,rms),28500/max(abs(v) for v in clip))
            clip=array('h',(round(v*gain*min(1,(len(clip)-i)/530)) for i,v in enumerate(clip)))
            stem[start:start+len(clip)]=clip
            previous=start+len(clip)
            timing.append(dict(start=line['start'],end=round(previous/RATE,3),text=line['text']))
    wav(STEM,stem)
    (ROOT/'voice-timing.json').write_text(json.dumps(timing,ensure_ascii=False,indent=2)+'\n')


def mix():
    # Automate the music separately from the dialogue so that music accents return in its gaps.
    chain=('[0:a]volume=0.46[bed];[1:a]asplit=2[voice][key];'
           '[bed][key]sidechaincompress=threshold=0.012:ratio=4:attack=8:release=220:level_sc=1[ducked];'
           '[voice]pan=stereo|c0=c0|c1=c0[v];[ducked][v]amix=inputs=2:normalize=0,'
           'loudnorm=I=-14.5:LRA=8:TP=-1.5,aresample=48000,atrim=duration=15[out]')
    run(['ffmpeg','-loglevel','error','-y','-i',str(ROOT/'score.wav'),'-i',str(STEM),
         '-filter_complex',chain,'-map','[out]','-c:a','pcm_s16le',str(ROOT/'voice-mix.wav')],check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--lines',type=Path)
    args=parser.parse_args()
    if args.lines:
        assemble(args.lines)
    mix()
