"""George's recordings for the app Jarvis (same voice as in Telegram, see voice.py; made on this machine only).

python3 -I desk/george.py bank OUTDIR
    the standard sentences (greetings, dates, times, amounts, counts) as small packs: OUTDIR/<pack>.mp3 and OUTDIR/index.json
python3 -I desk/george.py pack OUTDIR NAME
    records one pack again or for the first time and adds it to OUTDIR/index.json
python3 -I desk/george.py private OUTDIR FILE...
    the user's own lines: reads saved database lists (tasks, agent/news, agent/calendar, voicewant, voice), records what is
    missing and writes OUTDIR/ops.json for db_write_files plus one small file per line. PRIVATE: only for the app's database, never for git.
"""
import base64, datetime as dt, hashlib, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import voice

WORK = f"SOUNDS = {voice.SOUNDS!r}\n" + r"""
import json, subprocess, sys, numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
o = ort.SessionOptions(); o.intra_op_num_threads = int(sys.argv[3])
k = Kokoro.from_session(ort.InferenceSession(sys.argv[1], o, providers=["CPUExecutionProvider"]), sys.argv[2])
for line in sys.stdin:
    text, path = json.loads(line)
    p = k.tokenizer.phonemize(text, "en-gb")
    for x, y in SOUNDS:
        p = p.replace(x, y)
    a, sr = k.create(p[:480], voice="bm_george", speed=0.97, lang="en-gb", is_phonemes=True)
    a = np.asarray(a, dtype=np.float32).ravel()
    n = sr // 100                                    # cut the silence before and after, keep a soft edge
    e = np.sqrt(np.convolve(a * a, np.ones(n) / n, "same")); on = np.where(e > 0.012 * max(1e-6, e.max()) + 0.0015)[0]
    a = a[max(0, on[0] - sr // 40):on[-1] + sr // 14] if len(on) else a
    f = min(len(a) // 4, sr // 100); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    loud = a[np.abs(a) > 0.02]; a = a * min(0.11 / max(1e-6, float(np.sqrt((loud ** 2).mean() if len(loud) else 1))), 0.92 / max(1e-6, float(np.abs(a).max())))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "40k", "-write_xing", "0", "-id3v2_version", "0", path], input=a.astype(np.float32).tobytes(), check=True)
    print(json.dumps([path, round(len(a) / sr, 2)]), flush=True)
"""


def record(jobs):
    """jobs: [(text, path)]; four at a time. Returns {path: seconds}."""
    if not jobs:
        return {}
    voice.setup()
    m = [os.path.join(voice.HOME, f) for f in voice.FILES]
    n = min(os.cpu_count() or 1, len(jobs)); th = max(1, (os.cpu_count() or 1) // n)
    ps = []
    for i in range(n):
        p = subprocess.Popen([voice.PY, "-I", "-c", WORK, *m, str(th)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        p.stdin.write("".join(json.dumps(j) + "\n" for j in jobs[i::n])); p.stdin.close(); ps.append(p)
    out = {}
    for p in ps:
        for l in p.stdout:
            a, s = json.loads(l); out[a] = s
        if p.wait():
            sys.exit("recording failed")
    return out


def num(n, one, many):
    return f"one {one}" if n == 1 else f"{n} {many}"


def standard():
    """{pack: [(key, words)]}; jarvis.js builds its sentences from these keys"""
    P = {}
    add = lambda pack, key, words: P.setdefault(pack, []).append((key, words))
    c = lambda k, w: add("core", k, w)
    for k, w in {"late": "Working late, I see.", "morning": "Good morning.", "afternoon": "Good afternoon.", "evening": "Good evening.", "brief": "Here is your briefing.",
                 "cal0": "Your calendar is clear for the rest of today.", "tmw": "Tomorrow:", "tmw0": "Tomorrow is free as well.", "calerr": "I could not read your calendar just now.", "allday": "All day.", "running": "Running now.",
                 "todo0": "Your to-do list is empty.", "dueone": "It is due.", "dueall": "All of them are due.", "due0": "Nothing is due yet.", "first": "First:", "next": "Next:",
                 "trade0": "No trade is open right now.", "even": "It is about even.", "today": "Today:", "acc": "The practice account stands at about", "new": "Some of this is new, so please read it on the screen.",
                 "news": "In the news:", "newsold": "The latest news I have is not from today.", "news0": "There is no news yet.", "end": "That is everything. I am here if you need me."}.items():
        c(k, w)
    for i, d in enumerate(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]):
        c(f"w{i}", f"It is {d},")
    for n in range(1, 13):
        c(f"cal{n}", f"You have {num(n, 'appointment', 'appointments')} left today.")
        c(f"due{n}", f"{'One is' if n == 1 else str(n) + ' are'} due.")
    for n in range(1, 31):
        c(f"todo{n}", f"You have {num(n, 'to-do', 'to-dos')} open.")
    for n in range(1, 11):
        c(f"req{n}", f"{num(n, 'request needs', 'requests need').capitalize()} your approval.")
        c(f"mail{n}", f"{num(n, 'mail is', 'mails are').capitalize()} waiting for you.")
    for n in range(1, 7):
        c(f"trade{n}", f"{num(n, 'trade is', 'trades are').capitalize()} open.")
    for t in ("Tokyo", "London", "New York", "Weekend"):
        what = "Bitcoin" if t == "Weekend" else "gold"
        for s, did in (("long", "bought"), ("short", "sold")):
            c(f"op-{t}-{s}", f"The {t} team {did} {what}.")
            c(f"last-{t}-{s}", f"The last one was a {t} {'buy' if s == 'long' else 'sell'}.")
    for s, did in (("long", "bought"), ("short", "sold")):
        c(f"op-own-{s}", f"You {did} gold.")
        c(f"last-own-{s}", f"The last one was your own {'buy' if s == 'long' else 'sell'}.")
    for t in ("Tokyo", "London", "New York", "Weekend", "Research"):
        add("league", f"lg-{t}", f"{t} leads the league.")
    d = dt.date(2028, 1, 1)
    while d.year == 2028:  # a leap year, so every date exists
        o = {1: "st", 2: "nd", 3: "rd"}.get(d.day % 10 if d.day not in (11, 12, 13) else 0, "th")
        add(f"d{d.month}", f"d{d.month}-{d.day}", f"the {d.day}{o} of {d:%B}."); d += dt.timedelta(1)
    for m in range(0, 1440, 5):
        h, i = divmod(m, 60)
        add(f"t{h // 3}", f"t{m}", "At midnight." if m == 0 else f"At {h} o'clock." if i == 0 else f"At {h} oh {i}." if i < 10 else f"At {h} {i}.")
    for up in ("up", "down"):
        for n in [*range(1, 201), *range(210, 1001, 10)]:
            add(f"m{up}{min(4, (n - 1) // 50)}", f"{up}{n}", f"{'One dollar' if n == 1 else str(n) + ' dollars'} {up}.")
    for n in range(1500, 4001, 10):
        add(f"a{n // 500}", f"a{n}", f"{n} dollars.")
    return P


def bank(out):
    os.makedirs(os.path.join(out, "raw"), exist_ok=True)
    P = standard(); path = lambda k: os.path.join(out, "raw", k.replace(" ", "_") + ".mp3")
    record([(w, path(k)) for L in P.values() for k, w in L if not os.path.exists(path(k))])
    ix = {}
    for pack, L in P.items():
        at = 0
        with open(os.path.join(out, pack + ".mp3"), "wb") as f:
            for k, _ in L:
                b = open(path(k), "rb").read(); f.write(b); ix[k] = [pack, at, len(b)]; at += len(b)
    json.dump(ix, open(os.path.join(out, "index.json"), "w"), separators=(",", ":"))
    print(len(ix), "sentences in", len(P), "packs,", sum(v[2] for v in ix.values()) // 1024, "KB")


def add_pack(out, name):
    """records one pack and adds it to an existing bank; the other packs stay as they are"""
    L = standard()[name]; raw = os.path.join(out, "raw"); os.makedirs(raw, exist_ok=True)
    path = lambda k: os.path.join(raw, k.replace(" ", "_") + ".mp3")
    record([(w, path(k)) for k, w in L]); ix = json.load(open(os.path.join(out, "index.json"))); at = 0
    with open(os.path.join(out, name + ".mp3"), "wb") as f:
        for k, _ in L:
            b = open(path(k), "rb").read(); f.write(b); ix[k] = [name, at, len(b)]; at += len(b)
            os.remove(path(k))
    json.dump(ix, open(os.path.join(out, "index.json"), "w"), separators=(",", ":"))
    print(len(L), "sentences added in", name)


def clean(t):
    """same rule as line() in jarvis.js: the text is the key"""
    t = re.sub(r"\s+", " ", re.sub(r"https?://\S+", " ", str(t or ""))).strip()
    return re.sub(r"[.\s]+$", "", t[:160])


def rows(path):
    for l in open(path, encoding="utf-8"):
        try:
            r = json.loads(l)
        except ValueError:
            continue
        if isinstance(r, dict) and "data" in r:
            yield str(r.get("id") or ""), r["data"] or {}, r.get("version")


def private(out, files):
    os.makedirs(out, exist_ok=True)
    today = dt.datetime.now(dt.timezone(dt.timedelta(hours=1))).date(); want, have, asked = [], {}, []
    for f in files:
        for i, d, _ in rows(f):
            if "a" in d and "t" in d:
                have[d["t"]] = i
            elif isinstance(d.get("lines"), list):
                asked += [str(x) for x in d["lines"][:40]]
            elif isinstance(d.get("events"), list):
                for e in d["events"]:
                    if str(e.get("to") or e.get("from") or "") >= str(today) and str(e.get("from") or "") <= str(today + dt.timedelta(4)):
                        want.append(e.get("title"))
            elif isinstance(d.get("items"), list):
                want += [x.get("title") for x in (d.get("updates") or [])[:4] + d["items"][:6] if isinstance(x, dict)]
            elif "text" in d and "done" in d and not d["done"]:
                want.append(d["text"])
    want = [w for w in dict.fromkeys(clean(x) for x in want + asked) if w][:60]
    new = [w for w in want if w not in have]; ident = lambda w: hashlib.sha256(w.encode()).hexdigest()[:20]
    path = {w: os.path.join(out, ident(w) + ".mp3") for w in new}
    record([(w + ("" if w[-1] in "?!" else "."), path[w]) for w in new])
    ops = []
    for w in new:
        j = path[w][:-4] + ".json"
        json.dump({"t": w, "a": base64.b64encode(open(path[w], "rb").read()).decode(), "at": int(dt.datetime.now().timestamp() * 1000)}, open(j, "w"))
        ops.append({"op": "set", "path": "voice/" + ident(w), "file_path": j})
    old = [{"op": "delete", "path": "voice/" + i} for t, i in have.items() if t not in want] if len(have) > 80 else []
    json.dump(ops + old, open(os.path.join(out, "ops.json"), "w"))
    print(f"{len(want)} lines, {len(new)} new, {len(old)} to delete")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "bank":
        bank(sys.argv[2])
    elif len(sys.argv) == 4 and sys.argv[1] == "pack":
        add_pack(sys.argv[2], sys.argv[3])
    elif len(sys.argv) > 3 and sys.argv[1] == "private":
        private(sys.argv[2], sys.argv[3:])
    else:
        sys.exit(__doc__)
