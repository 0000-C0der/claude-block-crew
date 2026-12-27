"""Jarvis's voice for Telegram: turns a short text into an OGG/Opus voice message.

Runs on this machine only (Kokoro, a free speech model, British male voice): the text is
never sent to a speech service. The first run on a new machine sets itself up in
~/.cache/jarvis-voice (about 350 MB from GitHub and PyPI); files are checked by hash.

Usage: python3 -I desk/voice.py OUT.ogg   (text on stdin, one sentence per line)
"""
import hashlib
import os
import subprocess
import sys
import urllib.request

HOME = os.path.join(os.path.expanduser("~"), ".cache", "jarvis-voice")
BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
FILES = {
    "kokoro-v1.0.onnx": "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}
PKGS = ["kokoro-onnx==0.7.0", "soundfile==0.14.0"]
PY = os.path.join(HOME, "venv", "bin", "python3")


def digest(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def setup():
    os.makedirs(HOME, exist_ok=True)
    ok = os.path.join(HOME, "ready")
    if not os.path.exists(ok):
        subprocess.run([sys.executable, "-m", "venv", os.path.join(HOME, "venv")], check=True, stdout=subprocess.DEVNULL)
        subprocess.run([PY, "-m", "pip", "install", "-q", "--disable-pip-version-check", *PKGS], check=True)
    for name, want in FILES.items():
        p = os.path.join(HOME, name)
        if not os.path.exists(p):
            urllib.request.urlretrieve(BASE + name, p + ".part")
            if digest(p + ".part") != want:
                os.remove(p + ".part")
                raise SystemExit(f"{name}: wrong file, not used")
            os.replace(p + ".part", p)
    open(ok, "w").close()


# The phonemizer (espeak) and the model write some British sounds differently. Without this
# translation words come out oddly stressed or coloured ("weekend", "trade", "closed").
SOUNDS = (("wiːkˈɛnd", "wˈiːkˌɛnd"), ("dʒ", "ʤ"), ("tʃ", "ʧ"), ("əʊ", "Q"), ("eɪ", "A"), ("aɪ", "I"),
          ("aʊ", "W"), ("ɔɪ", "Y"), ("eə", "ɛː"), ("iə", "ɪə"), ("ɐ", "ə"))
SPEAK = f"SOUNDS = {SOUNDS!r}\n" + r"""
import sys, numpy as np, soundfile
from kokoro_onnx import Kokoro
k = Kokoro(sys.argv[1], sys.argv[2])
out, sr = [], 24000
for line in sys.stdin.read().splitlines():
    if not line.strip():
        continue
    p = k.tokenizer.phonemize(line, "en-gb")
    for x, y in SOUNDS:
        p = p.replace(x, y)
    # "ˈeɪ" and friends keep their stress mark in front, which is where the model expects it
    a, sr = k.create(p, voice=sys.argv[4], speed=0.96, lang="en-gb", is_phonemes=True)
    out += [a, np.zeros(int(sr * 0.28), dtype=a.dtype)]
a = np.concatenate(out)
a = a / max(1e-6, float(np.abs(a).max())) * 0.89
soundfile.write(sys.argv[3], a, sr, format="OGG", subtype="OPUS", compression_level=0.0)
print(f"{len(a) / sr:.1f} s")
"""


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    setup()
    m = [os.path.join(HOME, f) for f in FILES]
    subprocess.run([PY, "-I", "-c", SPEAK, *m, os.path.abspath(sys.argv[1]), os.environ.get("JARVIS_VOICE", "bm_george")], input=sys.stdin.read()[:1500], text=True, check=True)


if __name__ == "__main__":
    main()
