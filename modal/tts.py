"""The narrator of the quiz videos: VieNeu-TTS v3 Turbo on Modal, on plain CPUs.

Deploy once, and again after editing this file:

    npm run voice:deploy

server/tts.js calls Voice.speak() with this machine's Modal login, so there is no public address and no key to keep.
Containers stop by themselves soon after the last line. The model and its built-in voices are Apache-2.0.
"""

from pathlib import Path

import modal

SDK = "vieneu==3.9.2"
# Pinned: a voice must not change between two exports. When updating, change the SDK and the weights together, refresh
# voices.json, and raise the cache number in server/tts.js.
WEIGHTS = {
    "pnnbao-ump/VieNeu-TTS-v3-Turbo": ("b5daee790bf7f94da74232259b4d8388dd2b80a7", ["config.json", "onnx_update/*"]),
    "OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX": ("ceff0d0749bfb3fa2d61149794ec6feef0d1e1ae", ["*.json", "*.onnx", "*.data"]),
}


def download() -> None:
    from huggingface_hub import snapshot_download

    for repo, (revision, files) in WEIGHTS.items():
        path = Path(snapshot_download(repo, revision=revision, allow_patterns=files))
        main = path.parents[1] / "refs" / "main"  # the SDK always asks for "main"
        main.parent.mkdir(exist_ok=True)
        main.write_text(revision)


image = (
    modal.Image.debian_slim(python_version="3.12")
    .uv_pip_install(SDK, "cbor2")  # cbor2: how the JavaScript SDK talks to Python functions
    .run_function(download)
    .env({"HF_HUB_OFFLINE": "1"})
)
app = modal.App("qa-video-tts", image=image)


# Reserve 1 core, use up to 4. Modal gives numpy as many threads as there are reserved cores; with more than one they
# keep over two extra cores busy (billed) for the same speed.
@app.cls(cpu=(1.0, 4.0), memory=2048, enable_memory_snapshot=True, scaledown_window=60, max_containers=8, timeout=180)
class Voice:
    @modal.enter(snap=True)
    def load(self) -> None:
        from vieneu import Vieneu

        self.tts = Vieneu(threads=2)
        self.tts.infer("Xin chào các bạn.")  # the first sentence is slow, so it goes into the snapshot too

    @modal.method()
    def speak(self, text: str, voice: str, seed: int) -> bytes:
        """One spoken line as FLAC, 48 kHz mono. The same seed gives the same reading."""
        import io

        import numpy as np
        import soundfile

        np.random.seed(seed)  # the model samples through numpy
        audio = self.tts.infer(text, voice=voice)
        out = io.BytesIO()
        soundfile.write(out, audio, self.tts.sample_rate, format="FLAC", subtype="PCM_16")
        return out.getvalue()
