"""Jarvis's voice for Telegram: turns a short text into an OGG/Opus voice message.

Runs on this machine only (Kokoro, a free speech model, British male voice): the text is
never sent to a speech service. The first run on a new machine sets itself up in
~/.cache/jarvis-voice (about 120 MB from GitHub and PyPI); files are checked by hash.

Usage: python3 -I desk/voice.py OUT.ogg   (text on stdin)
"""
import hashlib
import os
import subprocess
import sys
import urllib.request

HOME = os.path.join(os.path.expanduser("~"), ".cache", "jarvis-voice")
BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
FILES = {
    "kokoro-v1.0.int8.onnx": "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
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


SPEAK = """
import sys, soundfile
from kokoro_onnx import Kokoro
k = Kokoro(sys.argv[1], sys.argv[2])
a, sr = k.create(sys.stdin.read(), voice="bm_george", speed=1.0, lang="en-gb")
soundfile.write(sys.argv[3], a, sr, format="OGG", subtype="OPUS")
print(f"{len(a) / sr:.1f} s")
"""


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    setup()
    m = [os.path.join(HOME, f) for f in FILES]
    subprocess.run([PY, "-I", "-c", SPEAK, *m, os.path.abspath(sys.argv[1])], input=sys.stdin.read()[:1500], text=True, check=True)


if __name__ == "__main__":
    main()
