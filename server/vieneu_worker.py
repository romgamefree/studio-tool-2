"""One offline ONNX model per studio server. JSON lines over private pipes."""
import base64
import io
import json
import os
import sys
import time

# Keep SDK and native library diagnostics separate from the JSON stream.
out = os.fdopen(os.dup(1), 'w', encoding='utf-8')
os.dup2(2, 1)


def send(**data):
    print(json.dumps(data, ensure_ascii=False), file=out, flush=True)


try:
    import numpy as np
    import soundfile
    from vieneu import Vieneu

    model = Vieneu(backend='onnx', threads=int(sys.argv[1]))
    send(ready=True, names=[name for label, name in model.list_preset_voices()])
except Exception as exc:
    send(error=str(exc)[:350])
    sys.exit(1)

for line in sys.stdin:
    try:
        request = json.loads(line)
        np.random.seed(request['seed'])
        start = time.monotonic()
        samples = model.infer(request['text'], voice=request['voice'])
        buf = io.BytesIO()
        soundfile.write(buf, samples, model.sample_rate, format='FLAC', subtype='PCM_16')
        send(audio=base64.b64encode(buf.getvalue()).decode('ascii'),
             elapsed=time.monotonic()-start, seconds=len(samples)/model.sample_rate)
    except Exception as exc:
        send(error=str(exc)[:350])
