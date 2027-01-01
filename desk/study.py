"""The research hour: every day 06:00-07:00 Berlin time, P, H and D find, learn, test and teach (practice only).

  python3 -I desk/study.py add FILE...                 put older Twelve Data candles into desk/history/
  python3 -I desk/study.py run OUT [--until HH:MM]      study until that Berlin time (default: one pass), writing OUT
  python3 -I desk/study.py publish OUT                 put the result into page/trading.json

Find    every lesson from one or two filters, a target, a stop and the number of trades is replayed on the earlier
        half of the team's past days, on top of the method the team plays, after the spread.
Learn   only the TOP lessons of that half with enough trades go on. The later half stays unseen until here.
Test    on the later half a lesson needs at least MIN_TRADES trades, MIN_GAIN R a trade more than the plain method,
        MIN_AVG R a trade and t of MIN_T, like before. Two harder tests come on top:
        luck   the later days are redrawn thousands of times with every lesson's average set to zero: how often does the
               best of the TOP look as good as this one by chance? At most MAX_LUCK of the time.
        shake  the past is replayed with jittered prices and a spread up to twice as wide, again and again until the
               hour is over: the lesson has to make money and beat the plain method in MIN_SHAKE of those replays.
Teach   the best lesson that passes everything goes to the team, from its next session's open. Mostly nothing
        passes: that is the point of the tests. None of this predicts the future.

Gold history: desk/spot/ (the desk's last 75 days) plus desk/history/ (older candles, up to KEEP days back, one more
block a day). Bitcoin: Yahoo's 60 days, every day of the week. Standard library only.
"""
import datetime as dt
import glob
import itertools
import json
import os
import random
import statistics
import sys
import time
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import crypto  # noqa: E402
import europe as E  # noqa: E402
import lab  # noqa: E402
import research as R  # noqa: E402
import spot  # noqa: E402
import zones  # noqa: E402

DIR, PAGE = os.path.join(HERE, "history"), os.path.join(os.path.dirname(HERE), "page", "trading.json")
BERLIN = ZoneInfo("Europe/Berlin")
KEEP = 400            # days of older candles
TOP = 8
MAX_LUCK, MIN_SHAKE, MIN_SHAKES = 0.10, 0.80, 30
JITTER = 0.15         # of a usual bar's height
FILTERS = ("trend", "counter", "calm", "wild", "early", "htf")
NOT_BOTH = ({"trend", "counter"}, {"calm", "wild"})
flat = lambda rows: [x for d in rows for x in d]


def add(paths):
    """Older candles into desk/history/, one file per UTC day; days the desk still keeps itself are left out."""
    os.makedirs(DIR, exist_ok=True)
    own = {os.path.basename(f) for f in glob.glob(spot.DIR + "/*.json")}
    by = {}
    for p in paths:
        for t, b in spot.parse(p).items():
            by.setdefault(spot._day(t) + ".json", {})[t] = b
    for name, rows in by.items():
        f = os.path.join(DIR, name)
        if name in own and name != min(own):
            continue
        if os.path.exists(f):
            rows = {**{int(b[0]): tuple(b) for b in json.load(open(f))}, **rows}
        with open(f, "w") as fh:
            json.dump([list(rows[t]) for t in sorted(rows)], fh, separators=(",", ":"))
    return keep()


def keep():
    """Carry days over from desk/spot before the desk drops them, and drop what is older than KEEP days."""
    os.makedirs(DIR, exist_ok=True)
    for f in sorted(glob.glob(spot.DIR + "/*.json"))[:12]:
        g = os.path.join(DIR, os.path.basename(f))
        a = json.load(open(f))
        if not os.path.exists(g) or len(json.load(open(g))) < len(a):
            with open(g, "w") as fh:
                json.dump(a, fh, separators=(",", ":"))
    fs = sorted(glob.glob(DIR + "/*.json"))
    cut = (dt.date.today() - dt.timedelta(KEEP)).isoformat()
    for f in fs:
        if os.path.basename(f)[:10] < cut:
            os.remove(f)
    fs = [os.path.basename(f)[:10] for f in fs if os.path.basename(f)[:10] >= cut]
    return fs[0] if fs else None


def gold():
    by = {}
    for f in glob.glob(DIR + "/*.json"):
        by.update({b[0]: tuple(b) for b in json.load(open(f)) if not spot.shut(b[0])})
    by.update({b[0]: b for b in spot.bars()})
    return [by[t] for t in sorted(by)]


def lessons(m, name):
    """Every study id for a team that plays method m."""
    fl = [f for f in FILTERS if not (f == "htf" and name == "Weekend") and not (m.get("sides", "both") != "both" and f in ("trend", "counter", "htf"))]
    combos = [()] + [(f,) for f in fl] + [c for c in itertools.combinations(fl, 2) if not any(set(c) == n for n in NOT_BOTH)]
    if m.get("mode") not in ("breakout", "fade"):
        return ["+".join(c) for c in combos if c]
    T = [""] + [k for k in ("t1", "t1.5", "t2", "t3") if R.RULES[k][1] != m["target_r"]]
    P = [""] + [k for k in ("mid", "far") if R.RULES[k][1] != m["stop_rule"]]
    O = ["", "one"] if m.get("max", 3) != 1 else [""]
    return [i for c, t, p, o in itertools.product(combos, T, P, O) if (i := "+".join([x for x in (*c, t, p, o) if x]))]


class Team:
    """One team's past: sessions, plain method and the direction of every session before."""

    def __init__(self, S, st, now, bars, short):
        self.S, self.st, self.name = S, st, S["name"]
        self.m = E._team(S, st, now, short)["m"]
        day, nb = dt.datetime.fromtimestamp(now, S["zone"]).date().isoformat(), S["bars"]
        self.days = [(d, f) for d, D in sorted(E.sessions(bars, now, S).items())
                     if d < day and (f := E.filled(D, nb)) and sum(b is not None for b in D) >= nb - 5]
        self.order, self.sp = S.get("order", E.ORDER.get(self.name, 0)), S.get("spread", lab.SPREAD)
        self.dirs = {(d, self.order): "up" if D[-1]["c"] >= D[0]["o"] else "down" for d, D in self.days}

    def play(self, study, days, dirs, sp, pre=None):
        """Net R per trade for every day of `days`; pre caches the filters' answers."""
        parts = study.split("+") if study else []
        f, rules = "+".join(x for x in parts if x in FILTERS), [x for x in parts if x in R.RULES]
        out = []
        for d, D in days:
            k = (f, d)
            if pre is None or k not in pre:
                got = R.adjust(f, D, d, self.S, self.m, dirs, self.order, days) if f else (self.S, self.m, None)
                if pre is not None:
                    pre[k] = got
            else:
                got = pre[k]
            S, m, skip = got
            if skip:
                out.append([])
                continue
            if rules:
                _, m, _ = R.adjust("+".join(rules), D, d, S, m, dirs, self.order, days)
            out.append([lab.net(x, sp) for x in E.run_rule(D, self.st, S, m=m)["signals"]])
        return out


def luck(rows, n, rng):
    """How often the best of several lessons looks this good by chance: each lesson's profit per day is moved to an
    average of zero, the days are redrawn, and the best t of a redraw is compared with each lesson's own t."""
    days = [[sum(x) for x in r] for r in rows]
    N, T, C = len(days[0]), [], []
    for d in days:
        a, sd = statistics.mean(d), statistics.pstdev(d) or 1e9
        T.append(a / sd * N ** .5)
        C.append([(x - a) / sd for x in d])
    hit = [0] * len(rows)
    for _ in range(n):
        ix = [rng.randrange(N) for _ in range(N)]
        top = max(sum(map(c.__getitem__, ix)) for c in C) / N ** .5
        for j, t in enumerate(T):
            hit[j] += top >= t
    return [(h + 1) / (n + 1) for h in hit]


def shaken(days, rng):
    """The same past with slightly different prices, as if the candles came from another broker."""
    sd = JITTER * statistics.median(b["h"] - b["l"] for _, D in days[::5] for b in D)
    out = []
    for d, D in days:
        N = []
        for b in D:
            e = [rng.gauss(0, sd) for _ in range(4)]
            o, c = b["o"] + e[0], b["c"] + e[1]
            N.append(dict(b, o=o, c=c, h=max(o, c, b["h"] + e[2]), l=min(o, c, b["l"] + e[3])))
        out.append((d, N))
    return out


def study(out, until=None):
    t0, rng = time.time(), random.Random(int(time.time()) // 86400)
    import desk
    st = desk.load_settings()
    first = keep()
    short, now = E.fetch_bars(), time.time()
    long = gold()
    gs = [Team(S, st, now, long, short) for S in (E.TOKYO, E.LONDON, E.NEW_YORK)]
    zones.load(long)
    dirs = {}
    for t in gs:
        dirs.update(t.dirs)
    teams = [(t, dirs) for t in gs]
    try:
        b = crypto.fetch()
        w = Team(crypto.WEEKEND, dict(st, stop_rule=crypto.STOP_RULE), now, b, b)
        teams.append((w, w.dirs))
    except Exception as e:
        print("no Bitcoin study:", str(e)[:100])
    work = []
    for t, dr in teams:
        half, pre = len(t.days) // 2, {}
        base = t.play("", t.days, dr, t.sp)
        b1, b2 = lab.stats(flat(base[:half])), lab.stats(flat(base[half:]))
        ids = lessons(t.m, t.name)
        rows = {i: t.play(i, t.days, dr, t.sp, pre) for i in ids}
        found = []
        for i in ids:
            s1 = lab.stats(flat(rows[i][:half]))
            if s1["n"] >= R.MIN_TRADES and b1["n"] and s1["avg_R"] > max(0, b1["avg_R"]):
                found.append((s1["t"], i, s1))
        top, seen = [], set()
        for _, i, s1 in sorted(found, reverse=True):
            key = json.dumps(rows[i][:half])
            if key not in seen and len(top) < TOP:  # two lessons with the same trades are one
                seen.add(key)
                top.append((i, s1))
        p = luck([rows[i][half:] for i, _ in top], 4000, rng) if top else []
        L = []
        for (i, s1), pv in zip(top, p):
            s2 = lab.stats(flat(rows[i][half:]))
            gain = s2["avg_R"] - b2["avg_R"] if s2["n"] and b2["n"] else None
            L.append({"id": i, "label": R.label(i), "find": s1, "check": s2, "gain_R": round(gain, 3) if gain is not None else None,
                      "luck": round(pv, 3), "shake": None, "_n": 0, "_ok": 0})
        work.append({"t": t, "dirs": dr, "half": half, "tried": len(ids), "b": (b1, b2), "L": L})
        print(t.name, len(t.days), "days ·", len(ids), "lessons ·", len(found), "better on the earlier half ·", len(top), "checked", flush=True)

    def write(done):
        res = []
        for w in work:
            t, (b1, b2), cand = w["t"], w["b"], []
            for x in w["L"]:
                c, g = x["check"], x["gain_R"]
                x["shake"] = round(x["_ok"] / x["_n"], 2) if x["_n"] else None
                base_ok = c["n"] >= R.MIN_TRADES and g is not None and g >= R.MIN_GAIN and c["avg_R"] >= R.MIN_AVG and c["t"] >= R.MIN_T
                ok = base_ok and x["luck"] <= MAX_LUCK and x["_n"] >= MIN_SHAKES and x["shake"] >= MIN_SHAKE
                x["verdict"] = "passed" if ok else "too few trades" if c["n"] < R.MIN_TRADES else "promising" if g and g > 0 and c["avg_R"] > 0 else "rejected"
                if ok:
                    cand.append(x)
            best = max(cand, key=lambda x: x["check"]["avg_R"]) if cand else None
            res.append({"team": t.name, "agent": R.AGENTS[t.name], "days": len(t.days), "from": t.days[0][0], "method": lab.label(t.m), "tried": w["tried"],
                        "plain": {"find": b1, "check": b2}, "adopted": best["id"] if best else None,
                        "studies": [dict({k: v for k, v in x.items() if k[0] != "_"}, adopted=x is best) for x in w["L"]]})
        now_, b = time.time(), dt.datetime.now(BERLIN)
        block = {"day": b.date().isoformat(), "status": "done", "kind": "hour", "team": "Research", "agents": "PHD", "tried": sum(w["tried"] for w in work),
                 "shakes": min((x["_n"] for w in work for x in w["L"]), default=0), "minutes": round((now_ - t0) / 60), "history_from": first,
                 "adopted": {r["team"]: r["adopted"] for r in res if r["adopted"]}, "teams": res,
                 "rule": {"min_trades": R.MIN_TRADES, "min_gain_R": R.MIN_GAIN, "min_avg_R": R.MIN_AVG, "min_t": R.MIN_T, "max_luck": MAX_LUCK, "min_shake": MIN_SHAKE},
                 "studied_at": dt.datetime.fromtimestamp(now_, dt.timezone.utc).isoformat(timespec="seconds"), "source": E.SOURCE["name"], "finished": done}
        with open(out + ".tmp", "w") as f:
            json.dump(block, f, ensure_ascii=False)
        os.replace(out + ".tmp", out)
        return block

    n, last = 0, time.time()
    write(False)
    while n < MIN_SHAKES or until and time.time() < until:
        for w in work:
            t, hv = w["t"], w["half"]
            days = shaken(t.days, rng)
            sp = t.sp * rng.uniform(1, 2)
            b2 = lab.stats(flat(t.play("", days, w["dirs"], sp)[hv:]))
            pre = {}
            for x in w["L"]:
                s = lab.stats(flat(t.play(x["id"], days, w["dirs"], sp, pre)[hv:]))
                x["_n"] += 1
                x["_ok"] += bool(s["n"] and b2["n"] and s["avg_R"] > 0 and s["avg_R"] > b2["avg_R"])
        n += 1
        if time.time() - last > 60:
            write(False)
            last = time.time()
    b = write(True)
    print("%d lessons, %d shakes, %d min:" % (b["tried"], n, b["minutes"]), b["adopted"] or "nothing good enough to teach")


def publish(path):
    """Put a finished (or cut short) research hour into page/trading.json."""
    b, d = json.load(open(path)), json.load(open(PAGE, encoding="utf-8"))
    if b["day"] != dt.datetime.now(BERLIN).date().isoformat() or not b["teams"] or b["shakes"] < MIN_SHAKES:
        sys.exit("no usable study of today in " + path)
    at = dt.datetime.fromisoformat(b["studied_at"]).timestamp()
    b["handed"] = R.hand_over(d.get("research"), b["teams"], at)
    d["research"] = b
    d["crew"].update(R.crew_lines(b))
    with open(PAGE, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print("research:", b["adopted"] or "nothing good enough to teach")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["add"]:
        print("history from", add(a[1:]))
    elif a[:1] == ["run"] and len(a) in (2, 4):
        end = None
        if len(a) == 4:
            h, m = map(int, a[3].split(":"))
            end = min(dt.datetime.now(BERLIN).replace(hour=h, minute=m, second=0).timestamp(), time.time() + 3600)
        study(a[1], end)
    elif a[:1] == ["publish"] and len(a) == 2:
        publish(a[1])
    else:
        sys.exit(__doc__)
