#!/usr/bin/env python3
"""Gold session desks (practice only): an opening-range breakout, both ways, on
5-minute COMEX gold futures bars (GC=F, Yahoo, about 10 minutes behind).

Sessions (weekdays, local time of each session):
  London    08:00-08:15 range · entries until 12:00 · flat 14:15
  New York  09:30-09:45 range · entries until 15:30 · flat 15:55

Rule: after the range, the first 5-minute close above the range high is a buy,
the first close below the range low is a sell (one signal per session,
whichever comes first). Entry at that close. Stop at the range midpoint
("or-mid") or the far side of the range ("or-low"), target in multiples of
risk; both touched in one bar counts as the stop. Odds: 10,000 replays drawn
from the last ~60 days of the same session, the way trader-timemachine draws
them, plus the rule replayed on each past session (split by side). Sizes are
in gold CFD lots (1 lot = 100 oz, steps of 0.01 lot = 1 oz): max loss / risk
per ounce, rounded down to whole ounces, and the margin (5% of the value, a
typical gold CFD) must fit the budget.

No broker, nothing is placed. Standard library only.
"""

import datetime
import json
import random
import statistics
import urllib.request
from zoneinfo import ZoneInfo

OR_BARS = 3
REPLAYS, BAND_PATHS, WINDOW = 10000, 2000, 2
BAND_Q = (0.05, 0.25, 0.5, 0.75, 0.95)
MARGIN = 0.05
POOLS = {}  # per session: the past bars the replays draw from, for the app's live odds (page/pools.json)


def _sess(name, zone, open_hm, until_hm, flat_hm):
    m0 = open_hm[0] * 60 + open_hm[1]
    bar = lambda hm: (hm[0] * 60 + hm[1] - m0) // 5
    S = {"name": name, "zone": ZoneInfo(zone), "open": open_hm,
         "entry_until": bar(until_hm), "last": bar(flat_hm) - 1,
         "open_txt": "%02d:%02d" % open_hm, "until_txt": "%02d:%02d" % until_hm,
         "flat_txt": "%02d:%02d %s" % (flat_hm[0], flat_hm[1], name)}
    S["bars"] = S["last"] + 1
    return S


LONDON = _sess("London", "Europe/London", (8, 0), (12, 0), (14, 15))
NEW_YORK = _sess("New York", "America/New_York", (9, 30), (15, 30), (15, 55))
# kept for older imports
LON, OPEN, ENTRY_UNTIL, LAST, SESSION_BARS = LONDON["zone"], LONDON["open"], LONDON["entry_until"], LONDON["last"], LONDON["bars"]


def r2(x):
    return None if x is None else round(float(x), 2)


def fetch_bars():
    url = "https://query2.finance.yahoo.com/v8/finance/chart/GC%3DF?interval=5m&range=60d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        res = json.load(r)["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    out = []
    for i, t in enumerate(res.get("timestamp") or []):
        o, h, l, c = (q[k][i] for k in ("open", "high", "low", "close"))
        if None not in (o, h, l, c) and h >= l > 0:
            out.append((t, o, h, l, c))
    return out


def sessions(bars, upto, S=LONDON):
    """{local date: [bar 0..k as dict or None]} for weekday sessions, bars starting before `upto`."""
    days = {}
    for t, o, h, l, c in bars:
        if t % 300 or t + 300 > upto:  # only whole, finished 5-minute bars (Yahoo appends a partial one)
            continue
        d = datetime.datetime.fromtimestamp(t, S["zone"])
        if d.weekday() > 4:
            continue
        i = ((d.hour - S["open"][0]) * 60 + d.minute - S["open"][1]) // 5
        if 0 <= i < S["bars"]:
            days.setdefault(d.date().isoformat(), [None] * S["bars"])[i] = {"o": o, "h": h, "l": l, "c": c, "t": t}
    return days


def filled(D, n):
    """Fill gaps with a flat bar at the previous close; None if the session starts with a gap."""
    out = []
    for i in range(n):
        b = D[i]
        if b is None:
            if not out:
                return None
            pc = out[-1]["c"]
            b = {"o": pc, "h": pc, "l": pc, "c": pc, "t": out[-1]["t"] + 300}
        out.append(b)
    return out


def levels(hi, lo, entry, st, side="long"):
    """(stop, target, risk per ounce). A sell's stop sits above the entry, its target below."""
    if side == "short":
        stop = (hi + lo) / 2 if st["stop_rule"] == "or-mid" else hi
        risk = stop - entry
        return stop, entry - st["target_r"] * risk, risk
    stop = (hi + lo) / 2 if st["stop_rule"] == "or-mid" else lo
    risk = entry - stop
    return stop, entry + st["target_r"] * risk, risk


def run_rule(D, st, S=LONDON):
    """Play the rule over bars D[0..]. Returns the state at the last bar."""
    hi = max(b["h"] for b in D[:OR_BARS])
    lo = min(b["l"] for b in D[:OR_BARS])
    s = {"high": hi, "low": lo, "status": "waiting"}
    for i in range(OR_BARS, len(D)):
        b = D[i]
        if s["status"] == "waiting":
            if i >= S["entry_until"]:
                s["status"] = "expired"
                break
            side = "long" if b["c"] > hi else "short" if b["c"] < lo else None
            if side:  # a 5-minute close outside the range: in at that close
                entry = b["c"]
                stop, target, risk = levels(hi, lo, entry, st, side)
                if risk <= 0:
                    continue
                s.update(status="triggered", side=side, bar=i + 1, entry=entry, stop=stop, target=target, risk=risk)
                continue  # stop and target count from the next bar
        if s["status"] == "triggered":
            if s["side"] == "long":
                hit_stop, hit_target = b["l"] <= s["stop"], b["h"] >= s["target"]
            else:
                hit_stop, hit_target = b["h"] >= s["stop"], b["l"] <= s["target"]
            if hit_stop:
                s.update(status="stop", exit=s["stop"], R=-1.0)
            elif hit_target:
                s.update(status="target", exit=s["target"], R=st["target_r"])
    if s["status"] == "triggered" and len(D) >= S["bars"]:
        c = D[S["last"]]["c"]
        sgn = 1 if s["side"] == "long" else -1
        s.update(status="close", exit=c, R=sgn * (c - s["entry"]) / s["risk"])
    if s["status"] == "waiting" and len(D) > S["entry_until"]:
        s["status"] = "expired"
    return s


def simulate(pool, start, entry, stop, target, k, side="long", S=LONDON, seed=7):
    """Replays of bars k+1..last starting at `start`, as trader-timemachine draws them."""
    sgn = 1 if side == "long" else -1
    risk = sgn * (entry - stop)
    r_t = sgn * (target - entry) / risk
    last, nb = S["last"], S["bars"]

    def slot(rng, i):
        return min(nb - 1, max(1, i + rng.randint(-WINDOW, WINDOW)))

    rng = random.Random(seed)
    outs, closes = [], []
    for _ in range(REPLAYS):
        p, out = start, None
        for i in range(k + 1, last + 1):
            o, h, l, c = rng.choice(pool[slot(rng, i)])
            if out is None:
                if side == "long":
                    if p * l <= stop:
                        out = "stop"
                    elif p * h >= target:
                        out = "target"
                elif p * h >= stop:
                    out = "stop"
                elif p * l <= target:
                    out = "target"
            p *= c
        outs.append(out or "close")
        closes.append(p)
    cnt = {x: outs.count(x) for x in ("target", "stop", "close")}
    Rs = [r_t if o == "target" else -1.0 if o == "stop" else sgn * (p - entry) / risk for o, p in zip(outs, closes)]
    srt = sorted(closes)
    pct = lambda a, q: a[min(len(a) - 1, int(q * len(a)))]
    rng = random.Random(seed)
    allp = []
    for _ in range(BAND_PATHS):
        p, path = start, [start]
        for i in range(k + 1, last + 1):
            p *= rng.choice(pool[slot(rng, i)])[3]
            path.append(p)
        allp.append(path)
    bands = [[r2(pct(sorted(pp[j] for pp in allp), q)) for q in BAND_Q] for j in range(last - k + 1)]
    step = max(1, len(bands) // 24)
    picked = bands[::step] + ([bands[-1]] if (len(bands) - 1) % step else [])
    return {"p_target": round(cnt["target"] / REPLAYS, 4), "p_stop": round(cnt["stop"] / REPLAYS, 4),
            "p_neither": round(cnt["close"] / REPLAYS, 4),
            "p_green": round(sum(1 for o, p in zip(outs, closes) if o == "target" or (o == "close" and sgn * (p - entry) > 0)) / REPLAYS, 4),
            "median_close": r2(pct(srt, .5)), "p5_close": r2(pct(srt, .05)), "p95_close": r2(pct(srt, .95)),
            "avg_R": round(statistics.mean(Rs), 3), "replays": REPLAYS, "bands": picked}


def hm(i, S=LONDON):
    m = S["open"][0] * 60 + S["open"][1] + 5 * i
    return "%02d:%02d" % (m // 60, m % 60)


def size(entry, stop, st):
    risk = abs(entry - stop)
    oz = int(st["max_loss"] / risk + 1e-9) if risk > 0 else 0  # whole ounces = 0.01-lot steps
    value, margin = oz * entry, oz * entry * MARGIN
    reasons = []
    if oz < 1:
        reasons.append("the stop is too wide for the max loss")
    if margin > st["budget"]:
        reasons.append("margin %.0f is over the budget" % margin)
    return {"shares": "%.2f lots" % (oz / 100.0), "lots": round(oz / 100.0, 2), "oz": oz, "value": r2(value), "margin": r2(margin), "max_loss": r2(oz * risk),
            "verdict": "FAIL" if reasons else "PASS", "reasons": reasons}


def _hist(runs, n):
    trig = [h for h in runs if "R" in h]
    return {"sessions": n, "triggered": len(trig),
            "target": sum(h["status"] == "target" for h in trig), "stop": sum(h["status"] == "stop" for h in trig),
            "close": sum(h["status"] == "close" for h in trig),
            "avg_R": round(statistics.mean(h["R"] for h in trig), 3) if trig else None}


def session_desk(S, st, now_utc=None, bars=None):
    """One session's block for the gold row. `now_utc` is a unix time (default now)."""
    now = now_utc or datetime.datetime.now(datetime.timezone.utc).timestamp()
    ln = datetime.datetime.fromtimestamp(now, S["zone"])
    day = ln.date().isoformat()
    name = S["name"]
    base = {"session": name, "day": day, "open": S["open_txt"], "entry_until": S["until_txt"], "flat_by": S["flat_txt"],
            "source": "COMEX gold futures GC=F, 5-minute bars, about 10 minutes behind"}
    if ln.weekday() > 4:
        return dict(base, status="no-data", reason="weekend")
    try:
        bars = bars if bars is not None else fetch_bars()
    except Exception as e:
        return dict(base, status="error", reason=str(e)[:120])
    nb = S["bars"]
    days = sessions(bars, now, S)
    past = [f for d, D in sorted(days.items()) if d < day and (f := filled(D, nb)) and sum(b is not None for b in D) >= nb - 5]
    pool = [[] for _ in range(nb)]
    for D in past:
        for i in range(1, nb):
            pc = D[i - 1]["c"]
            pool[i].append((D[i]["o"] / pc, D[i]["h"] / pc, D[i]["l"] / pc, D[i]["c"] / pc))
    POOLS[name] = {"day": day, "sessions": len(past), "bars": nb, "entry_until": S["entry_until"], "last": S["last"],
                   "open": list(S["open"]), "zone": str(S["zone"]),
                   # each slot: flat [high, low, close, ...] as (ratio to the previous close - 1) x 100,000
                   "p": [[round((x - 1) * 1e5) for o, h, l, c in pool[i] for x in (h, l, c)] for i in range(nb)]}
    runs = [run_rule(D, st, S) for D in past]
    history = _hist(runs, len(past))
    history["long"] = _hist([h for h in runs if h.get("side") == "long"], len(past))
    history["short"] = _hist([h for h in runs if h.get("side") == "short"], len(past))
    today = days.get(day) or []
    n = 0
    while n < len(today) and today[n] is not None:
        n += 1
    D = filled(today, n) if n else None
    mins = ln.hour * 60 + ln.minute - (S["open"][0] * 60 + S["open"][1])
    if not D or n < OR_BARS:
        return dict(base, status="waiting", phase="pre-open" if mins < 0 else "range",
                    reason="the %s range is set %s-%s" % (name, S["open_txt"], hm(OR_BARS, S)) if mins < 15 else "waiting for gold bars",
                    price=r2(bars[-1][4]) if bars else None, history=history)
    s = run_rule(D, st, S)
    last = D[-1]
    out = dict(base, status=s["status"], phase="session" if n < nb and mins < nb * 5 else "closed",
               price=r2(last["c"]), price_time=last["t"] + 300, bar=hm(n - 1, S),
               range={"high": r2(s["high"]), "low": r2(s["low"])}, history=history)
    ok = len(past) >= 15
    k = n - 1
    none = {"p_target": None, "p_stop": None, "p_neither": None, "bands": [],
            "no_odds": "fewer than 15 past %s sessions" % name}
    if s["status"] == "waiting" and k < S["entry_until"]:
        for side, key, entry, kind in (("long", "outcome", s["high"], "if it breaks out"),
                                       ("short", "outcome_short", s["low"], "if it breaks down")):
            stop, target, risk = levels(s["high"], s["low"], entry, st, side)
            o = simulate(pool, entry, entry, stop, target, k, side, S) if ok and risk > 0 and k < S["last"] else None
            out[key] = dict(o or none, side=side, entry=r2(entry), stop=r2(stop), target=r2(target), time=hm(k + 1, S),
                            until=S["flat_txt"], kind=kind, history=history[side])
    elif "entry" in s:
        side = s["side"]
        t = {"side": side, "time": hm(s["bar"], S), "entry": r2(s["entry"]), "stop": r2(s["stop"]), "target": r2(s["target"]),
             "flat_by": S["flat_txt"], "stop_label": st["stop_rule"]}
        t.update(size(s["entry"], s["stop"], st))
        if s["status"] == "triggered":
            out["trade"] = t
            o = simulate(pool, last["c"], s["entry"], s["stop"], s["target"], k, side, S) if ok and k < S["last"] else None
            out["outcome"] = dict(o or none, side=side, entry=t["entry"], stop=t["stop"], target=t["target"], time=t["time"],
                                  until=S["flat_txt"], kind="breakout" if side == "long" else "breakdown", history=history[side])
        else:
            out["result"] = dict(t, outcome=s["status"], exit=r2(s["exit"]), R=round(s["R"], 2))
    return out


def europe(st, now_utc=None, bars=None):
    return session_desk(LONDON, st, now_utc, bars)


def newyork(st, now_utc=None, bars=None):
    return session_desk(NEW_YORK, st, now_utc, bars)


if __name__ == "__main__":
    import os
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from desk import load_settings  # noqa: E402
    b = fetch_bars()
    st = load_settings()
    for f in (europe, newyork):
        x = f(st, bars=b)
        for o in ("outcome", "outcome_short"):
            if o in x:
                x[o].pop("bands", None)
        print(json.dumps(x, indent=1)[:2500])
