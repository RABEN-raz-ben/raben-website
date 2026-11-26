"""Render the seven exact Hebrew cues with the stock BlueTTS 'Daniel' style.

pip install git+https://github.com/maxmelichov/BlueTTS.git@5a9d9a04df559499b9c12715ebe1780b0f7d588c
hf download notmax123/BlueV3-onnx --revision 8410bbfe508a9b84a967324ecf3caf5f655326c9 --include 'onnx/*' --include 'voices/daniel.json' --local-dir /path/to/blue
python generate_voice.py /path/to/blue /tmp/reel-voice
python mix_voice.py --lines /tmp/reel-voice/cues.json

Pronunciation is supplied directly in Israeli Hebrew IPA for control over stress.
The stock style derives from LibriTTS-R speaker 6209 (Koizumi et al., 2023,
CC BY 4.0). The performance and script are newly synthesized.
"""
import argparse
import json
from pathlib import Path
import wave

import numpy as np
from blue_onnx import BlueTTS

LINES = [
    (.15,2.05,'כמה עולה עוגה לשישי?','ˈkama ʔoˈla ʔuˈɡa leʃiˈʃi?'),
    (2.10,4.00,'אנחנו רז ובן.','aˈnaxnu ʁaz veˈben.'),
    (4.05,7.32,'במקום לענות שוב ושוב, בנינו דוגמה.','bimˈkom laaˈnot ʃuv veˈʃuv, baˈninu duɡˈma.'),
    (7.36,8.64,'בוחרים גודל.','boxˈʁim ˈɡodel.'),
    (8.69,10.64,'המחיר כבר שם.','hameˈχiʁ kvaʁ ˈʃam.'),
    (10.70,13.54,'מה חוזר על עצמו אצלכם בעסק?','ma xoˈzeʁ al atsˈmo, etsleˈxem baˈesek?'),
    (13.59,14.91,'כתבו לנו.','kitˈvu ˈlanu.'),
]


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('model',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    voice=args.model/'voices'/'daniel.json'
    engine=BlueTTS(str(args.model/'onnx'),str(voice))
    entries=[]
    takes = [(318,1.0),(122,1.0),(123,1.0),(124,1.0),(360,.96),(411,1.02),(127,1.0)]
    for i,(start,end,text,phonemes) in enumerate(LINES):
        seed, speed = takes[i]
        np.random.seed(seed)
        audio,sr=engine.synthesize(phonemes,lang='he',text_is_phonemes=True,total_step=18,speed=speed)
        filename=f'{i+1:02}.wav'
        with wave.open(str(args.output/filename),'wb') as wav:
            wav.setparams((1,2,sr,0,'NONE','NONE'))
            wav.writeframes(np.int16(audio*32767).tobytes())
        entries.append(dict(start=start,end=end,text=text,file=filename))
        print(filename,round(len(audio)/sr,2),flush=True)
    (args.output/'cues.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    main()
