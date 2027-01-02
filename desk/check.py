#!/usr/bin/env python3
"""Daily check of everything that can be tested without touching anything real.

    python3 -I desk/check.py [--agent FILE] [--live FILE]

Runs the trading chain in a throwaway copy without the Telegram keys, looks at the sources it needs, asks Telegram
who the bot is (no message is sent), and tests the app with sample data (jarvis/check/app.cjs).
--agent / --live: files saved by db_list "agent" and db_get "desk/live" (as_file), to see whether they are fresh.
Prints one line per check, the count last; exit code 1 if anything failed. It never prints private text or the token.
"""
import datetime as dt
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JARVIS = "RyJcDSDXPxrTLPga1tg36m"
APP = "https://0000-c0der.github.io/claude-block-crew/app/?go=1"
CLEAN = {k: v for k, v in os.environ.items() if not k.startswith("TELEGRAM_")}


def line(good, what, why=""):
    return f"{'ok  ' if good else 'FAIL'} {what}" + (f" ({str(why)[:200]})" if why and not good else "")


def run(cmd, cwd=ROOT, t=110, env=CLEAN, **k):
    r = subprocess.run(cmd, cwd=cwd, env=env, timeout=t, capture_output=True, text=True, **k)
    return r.returncode, r.stdout, (r.stderr.strip().splitlines() or [""])[-1]


def web(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as r:
        return r.read().decode("utf-8", "replace")


def code():
    out = []
    for f in sorted(glob.glob(ROOT + "/desk/*.py") + glob.glob(ROOT + "/jarvis/*.py")):
        try:
            compile(open(f).read(), f, "exec")
        except SyntaxError as e:
            out.append(line(False, "code: " + os.path.basename(f), e))
    for f in sorted(glob.glob(ROOT + "/jarvis/*.js")):
        c, _, e = run(["node", "--check", f])
        if c:
            out.append(line(False, "code: " + os.path.basename(f), e))
    return out or [line(True, "code: every program file is valid")]


def league(now, c):
    """The Crew League: this run's table is in order, and a made-up race gives the right leader, winner and next round."""
    what = "trading: the race to $10,000 adds up"
    try:
        m = [t["money"] for t in now["teams"]]
        ok = m == sorted(m, reverse=True) and {t["team"] for t in now["teams"]} == {"Tokyo", "London", "New York", "Weekend"} and now["goal"] == 10000
        for t in now["teams"]:
            b = (now["base"].get(t["team"]) or [0])[0]
            ok = ok and t["money"] == b + round(sum(x[4] for x in now["log"] if x[0] == t["team"] and x[1] >= now["round"]["start"]) * now["stake"])
        code = """import sys,datetime as d;sys.path.insert(0,'desk');import league as L
D=d.date(2027,1,4);T=lambda k:d.datetime.combine(D+d.timedelta(k),d.time(12),d.timezone.utc).timestamp()
S=lambda k,*r:{'day':(D+d.timedelta(k)).isoformat(),'signals':[{'n':i+1,'side':'long','R':x,'outcome':'target' if x>0 else 'stop'} for i,x in enumerate(r)]}
b=None;k=0
while not (b and b['titles']):
    bl=[('Tokyo',S(k,2,-1)),('London',S(k,-1))]
    b=L.update(b,bl,T(k));b=L.update(b,bl,T(k));k+=1
print(k,b['titles'][0]['team'],b['titles'][0]['money'],b['titles'][0]['table'][-1],b['round']['n'],[t['money'] for t in b['teams']],len(b['hist']))
b=L.update(b,[('London',S(k,2))],T(k));print(b['leader'],b['teams'][0]['money'],max(x[1] for x in L.seed())<L.START)
b=L.update(None,[('Weekend',S(0,-1))],T(0));print(b['leader'],b['teams'][-1]['team'],[e['kind'] for e in b['events']].count('lead'))"""
        rc, s, e = run([sys.executable, "-I", "-c", code], c)
        return line(ok and s.strip() == "100 Tokyo 10000 ['London', -10000] 2 [0, 0, 0, 0] 0\nLondon 200 True\nNone Weekend 0", what, e or s)
    except Exception as x:
        return line(False, what, repr(x))


def desk():
    """The whole trading chain, in a copy, without keys: nothing is sent, saved or published."""
    out = []
    with tempfile.TemporaryDirectory() as d:
        c = os.path.join(d, "r")
        shutil.copytree(ROOT, c, ignore=shutil.ignore_patterns(".git", "dist", ".mig", "backup", "berri", "sixseven"))
        py = [sys.executable, "-I"]
        t0 = time.time()
        rc, _, e = run(py + ["desk/desk.py"], c)
        try:
            j = json.load(open(c + "/page/trading.json"))
            fresh = dt.datetime.fromisoformat(j["updated"]).timestamp() >= t0 - 5
        except Exception as x:
            j, fresh, e = {}, False, e or x
        out.append(line(rc == 0 and fresh, "trading: a full desk run works", e))
        out.append(line(j.get("practice") is not False and bool(j.get("crew")) and bool(j.get("weekend")), "trading: gold and Bitcoin teams are in the result"))
        out.append(league(j.get("league"), c))
        rc, _, e = run(py + ["desk/study.py", "run", d + "/s.json"], c)
        rc2, s, e2 = run(py + ["desk/study.py", "publish", d + "/s.json"], c)
        out.append(line(rc == 0 and rc2 == 0 and "research:" in s, "trading: the research hour finds, tests and teaches", e or e2))
        o = d + "/o.json"
        json.dump([{"id": "a", "type": "target_r", "value": 2, "at": 1}, {"id": "b", "type": "budget", "value": 10**9, "at": 2},
                   {"id": "c", "type": "buy_real", "value": "x", "at": 3}], open(o, "w"))
        rc, s, e = run(py + ["desk/apply_orders.py", o], c)
        try:
            got = {x["id"]: x["status"] for x in json.loads(s)}
        except Exception:
            got = {}
        out.append(line(got == {"a": "applied", "b": "rejected", "c": "rejected"}, "trading: good orders are taken, bad ones refused", e or got))
        for n, cmd in (("page", ["desk/embed.py"]), ("Lite page", ["desk/lite.py"])):
            rc, s, e = run(py + cmd, c)
            out.append(line(rc == 0, f"trading: the {n} is built", e))
    return out


def sources():
    out = []
    for n, s in (("gold", "GC=F"), ("Bitcoin", "BTC-USD")):
        try:
            m = json.loads(web(f"https://query1.finance.yahoo.com/v8/finance/chart/{s}?interval=5m&range=5d"))["chart"]["result"][0]["meta"]
            out.append(line(m["regularMarketPrice"] > 0, f"prices: {n} arrives"))
        except Exception as e:
            out.append(line(False, f"prices: {n} arrives", type(e).__name__))
    try:
        out.append(line(JARVIS in web(APP), "opening link leads to Jarvis"))
    except Exception as e:
        out.append(line(False, "opening link leads to Jarvis", type(e).__name__))
    rc, _, e = run(["git", "push", "--dry-run", "-q", "origin", "HEAD:main"], env=dict(os.environ))
    out.append(line(rc == 0, "GitHub: saving is possible", e))
    return out


def telegram():
    tok, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not tok or not chat:
        return [line(False, "Telegram: keys are set")]
    out = []
    for n, m in (("the bot answers", "getMe"), ("your chat is reachable", "getChat?chat_id=" + chat)):
        try:
            out.append(line(json.loads(web(f"https://api.telegram.org/bot{tok}/{m}")).get("ok"), "Telegram: " + n))
        except Exception as e:  # never print the address: it holds the token
            out.append(line(False, "Telegram: " + n, f"{type(e).__name__} {getattr(e, 'code', '')}"))
    return out


def voice():
    out = []
    with tempfile.TemporaryDirectory() as d:
        rc, _, e = run([sys.executable, "-I", "desk/voice.py", d + "/x.ogg"], input="Daily check.")
        size = os.path.getsize(d + "/x.ogg") if os.path.exists(d + "/x.ogg") else 0
        out.append(line(rc == 0 and size > 2000, "George: can speak new lines", e or f"{size} bytes"))
    g = ROOT + "/jarvis/dist/george"
    out.append(line(os.path.exists(g + "/index.json") and len(glob.glob(g + "/*.mp3")) > 30, "George: recordings are complete"))
    return out


def app(a):
    i, m = a
    if not os.path.exists(ROOT + "/jarvis/dist/home.html"):
        return [line(False, f"app: {m}", "jarvis/dist/home.html is missing")] if not i else []
    try:
        _, s, e = run(["node", "jarvis/check/app.cjs", m, str(8300 + i)])
    except subprocess.TimeoutExpired:
        return [line(False, f"app: {m}", "took too long")]
    return s.strip().splitlines() or [line(False, f"app: {m}", e)]


def docs(path):
    """id -> data of a file saved by db_list or db_get."""
    out = {}
    for x in open(path):
        try:
            r = json.loads(x)
            out[r["id"].split("/")[-1]] = r["data"]
        except (ValueError, KeyError, TypeError):
            continue
    return out


def fresh(argv):
    out, now = [], time.time()
    b = dt.datetime.now(ZoneInfo("Europe/Berlin"))
    if "--agent" in argv:
        a = docs(argv[argv.index("--agent") + 1])
        n = a.get("news") or {}
        out.append(line(now - max(n.get("at", 0), n.get("checkedAt", 0)) / 1e3 < 26 * 3600, "news: looked at within a day"))
        lim = {0: 74, 6: 66, 5: 42}.get(b.weekday(), 26)  # the brief comes Monday to Friday
        out.append(line(now - (a.get("brief") or {}).get("at", 0) / 1e3 < lim * 3600, "morning brief: is up to date"))
    if "--live" in argv:
        u = (docs(argv[argv.index("--live") + 1]).get("live") or {}).get("updated")
        age = now - dt.datetime.fromisoformat(u).timestamp() if u else 9e9
        out.append(line(age < 16 * 3600, "app: trading data is up to date", f"{age / 3600:.0f} h old"))
    return out


def main():
    with ThreadPoolExecutor(3) as x:  # three at a time, so the browser tests keep a steady clock
        apps = [x.submit(app, a) for a in enumerate(["brief", "talk", "keys", "calendar", "desktop"])]
        rest = [x.submit(f) for f in (desk, voice, sources, telegram, code)]
        out = []
        for f in apps + rest:
            try:
                out += f.result()
            except Exception as e:
                out.append(line(False, "check stopped", type(e).__name__))
    out += fresh(sys.argv)
    n = sum(s.startswith("FAIL") for s in out)
    print("\n".join(out) + f"\n{len(out) - n} of {len(out)} passed")
    sys.exit(bool(n))


if __name__ == "__main__":
    main()
