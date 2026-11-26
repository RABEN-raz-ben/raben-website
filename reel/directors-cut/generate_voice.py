"""Generate the chosen Piper Noa takes and the edit manifest.

Requires numpy, onnxruntime, renikud-plus and the he_IL-noa-medium model
from https://huggingface.co/thewh1teagle/piper-he-noa (CC BY 4.0).

python generate_voice.py /path/to/he_IL-noa-medium.onnx /tmp/reel-voice
python mix_voice.py --lines /tmp/reel-voice/cues.json

By default the adjacent .onnx.json configuration is used, and Renikud
downloads its pronunciation model when first needed. The optional --config
and --renikud arguments accept existing local files for offline rendering.
"""
import argparse
import json
from pathlib import Path
import shutil
import wave

import numpy as np
import onnxruntime as ort
from renikud_onnx import G2P

ROOT = Path(__file__).resolve().parent
LINES = [
    (.15, 2.05, 'כמה עולה עוגה לשישי?'),
    (2.10, 4.00, 'אנחנו רז ובן.'),
    (4.05, 7.32, 'במקום לענות שוב ושוב, בנינו דוגמה.'),
    (7.36, 8.64, 'בוחרים גודל.'),
    (8.69, 10.64, 'המחיר כבר שם.'),
    (10.70, 13.54, 'מה חוזר על עצמו אצלכם בעסק?'),
    (13.59, 14.91, 'כתבו לנו.'),
]


# Conversational plural and imperative, with the stress marked before the vowel
# as expected by this voice model. The price reveal gets a slight pause.
PRONUNCIATION = {4: ('boχʁˈim ɡˈodel.', 1.14),
                 5: ('hameχˈiʁ, kvˈaʁ ʃˈam.', 1.06),
                 7: ('kitvˈu lˈanu.', 1.06)}


def render(session, phones, mapping, pace):
    ids = mapping['^'] + mapping['_']
    for phone in phones:
        ids += mapping[phone] + mapping['_']
    ids += mapping['$']
    inputs = {
        'input': np.array([ids], dtype=np.int64),
        'input_lengths': np.array([len(ids)], dtype=np.int64),
        'scales': np.array([.67, pace, .8], dtype=np.float32),
        'sid': np.array([0], dtype=np.int64),
    }
    return session.run(None, inputs)[0].reshape(-1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('model', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--config', type=Path)
    parser.add_argument('--renikud', type=Path)
    args = parser.parse_args()
    config = json.loads((args.config or Path(str(args.model)+'.json')).read_text())
    ort.set_seed(828)
    session = ort.InferenceSession(str(args.model), providers=['CPUExecutionProvider'])
    g2p = G2P(str(args.renikud) if args.renikud else None)
    args.output.mkdir(parents=True, exist_ok=True)
    manifest = []
    for index, (start, end, text) in enumerate(LINES, 1):
        if index == 1:
            filename = '01.mp3'
            shutil.copyfile(ROOT/'auditions'/'round-2'/'piper-noa-hebrew.mp3', args.output/filename)
        else:
            filename = f'{index:02}.wav'
            phones = g2p.phonemize(text)
            phones, pace = PRONUNCIATION.get(index, (phones, 1.06))
            audio = render(session, phones, config['phoneme_id_map'], pace)
            with wave.open(str(args.output/filename), 'wb') as wav:
                wav.setparams((1, 2, config['audio']['sample_rate'], 0, 'NONE', 'NONE'))
                wav.writeframes((audio * (27000 / np.max(np.abs(audio)))).astype('<i2').tobytes())
            print(index, phones, flush=True)
        manifest.append(dict(start=start, end=end, text=text, file=filename))
    (args.output/'cues.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    main()
