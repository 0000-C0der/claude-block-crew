#!/usr/bin/env python3
"""European-session gold desk (practice only): an opening-range breakout on the
London session, run on 5-minute COMEX gold futures bars (GC=F, Yahoo, about
10 minutes behind).

Session (London time, weekdays):
  08:00-08:15  opening range (three 5-minute bars)
  08:15-12:00  a buy breakout above the range high may enter
  14:15        flat, before the crew's US setup at 9:30 New York (14:30 London)

Same rules as the US desk: long only, in at the first 5-minute close above the
range high, stop at the range midpoint ("or-mid") or low ("or-low"), target in
multiples of risk, both touched in one bar counts as the stop. Odds: 10,000 replays drawn from the last ~60 days of London sessions,
the same way trader-timemachine draws them, plus the rule replayed on each
past session. Sizes are in ounces: max loss / risk per ounce, and the margin
(5% of the value, a typical gold CFD) must fit the budget.

No broker, nothing is placed. Standard library only.
"""

import datetime
import json
import random
import statistics
import urllib.request
from zoneinfo import ZoneInfo

LON = ZoneInfo("Europe/London")
OPEN = (8, 0)
OR_BARS = 3
ENTRY_UNTIL = 48     # bar index of 12:00
LAST = 74            # bar index of 14:10-14:15
SESSION_BARS = LAST + 1
REPLAYS, BAND_PATHS, WINDOW = 10000, 2000, 2
BAND_Q = (0.05, 0.25, 0.5, 0.75, 0.95)
MARGIN = 0.05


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


def sessions(bars, upto):
    """{London date: [bar 0..k as dict or None]} for weekday sessions, bars starting before `upto`."""
    days = {}
    for t, o, h, l, c in bars:
        if t % 300 or t + 300 > upto:  # only whole, finished 5-minute bars (Yahoo appends a partial one)
            continue
        d = datetime.datetime.fromtimestamp(t, LON)
        if d.weekday() > 4:
            continue
        i = ((d.hour - OPEN[0]) * 60 + d.minute - OPEN[1]) // 5
        if 0 <= i < SESSION_BARS:
            days.setdefault(d.date().isoformat(), [None] * SESSION_BARS)[i] = {"o": o, "h": h, "l": l, "c": c, "t": t}
    return days


def filled(D, n=SESSION_BARS):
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


def levels(hi, lo, entry, st):
    stop = (hi + lo) / 2 if st["stop_rule"] == "or-mid" else lo
    risk = entry - stop
    return stop, entry + st["target_r"] * risk, risk


def run_rule(D, st, upto=None):
    """Play the rule over bars D[0..]. Returns the state at the last bar."""
    hi = max(b["h"] for b in D[:OR_BARS])
    lo = min(b["l"] for b in D[:OR_BARS])
    s = {"high": hi, "low": lo, "status": "waiting"}
    for i in range(OR_BARS, len(D)):
        b = D[i]
        if s["status"] == "waiting":
            if i >= ENTRY_UNTIL:
                s["status"] = "expired"
                break
            if b["c"] > hi:  # a 5-minute close above the range: in at that close
                entry = b["c"]
                stop, target, risk = levels(hi, lo, entry, st)
                if risk <= 0:
                    continue
                s.update(status="triggered", bar=i + 1, entry=entry, stop=stop, target=target, risk=risk)
                continue  # stop and target count from the next bar
        if s["status"] == "triggered":
            if b["l"] <= s["stop"]:
                s.update(status="stop", exit=s["stop"], R=-1.0)
            elif b["h"] >= s["target"]:
                s.update(status="target", exit=s["target"], R=st["target_r"])
    if s["status"] == "triggered" and len(D) >= SESSION_BARS:
        c = D[LAST]["c"]
        s.update(status="close", exit=c, R=(c - s["entry"]) / s["risk"])
    if s["status"] == "waiting" and len(D) > ENTRY_UNTIL:
        s["status"] = "expired"
    return s


def simulate(pool, start, entry, stop, target, k, seed=7):
    """Replays of bars k+1..LAST starting at `start`, as trader-timemachine draws them."""
    risk = entry - stop
    r_t = (target - entry) / risk

    def slot(rng, i):
        return min(SESSION_BARS - 1, max(1, i + rng.randint(-WINDOW, WINDOW)))

    rng = random.Random(seed)
    outs, closes = [], []
    for _ in range(REPLAYS):
        p, out = start, None
        for i in range(k + 1, LAST + 1):
            o, h, l, c = rng.choice(pool[slot(rng, i)])
            if out is None:
                if p * l <= stop:
                    out = "stop"
                elif p * h >= target:
                    out = "target"
            p *= c
        outs.append(out or "close")
        closes.append(p)
    cnt = {x: outs.count(x) for x in ("target", "stop", "close")}
    Rs = [r_t if o == "target" else -1.0 if o == "stop" else (p - entry) / risk for o, p in zip(outs, closes)]
    srt = sorted(closes)
    pct = lambda a, q: a[min(len(a) - 1, int(q * len(a)))]
    rng = random.Random(seed)
    allp = []
    for _ in range(BAND_PATHS):
        p, path = start, [start]
        for i in range(k + 1, LAST + 1):
            p *= rng.choice(pool[slot(rng, i)])[3]
            path.append(p)
        allp.append(path)
    bands = [[r2(pct(sorted(pp[j] for pp in allp), q)) for q in BAND_Q] for j in range(LAST - k + 1)]
    step = max(1, len(bands) // 24)
    picked = bands[::step] + ([bands[-1]] if (len(bands) - 1) % step else [])
    return {"p_target": round(cnt["target"] / REPLAYS, 4), "p_stop": round(cnt["stop"] / REPLAYS, 4),
            "p_neither": round(cnt["close"] / REPLAYS, 4),
            "p_green": round(sum(1 for o, p in zip(outs, closes) if o == "target" or (o == "close" and p > entry)) / REPLAYS, 4),
            "median_close": r2(pct(srt, .5)), "p5_close": r2(pct(srt, .05)), "p95_close": r2(pct(srt, .95)),
            "avg_R": round(statistics.mean(Rs), 3), "replays": REPLAYS, "bands": picked}


def hm(i):
    m = OPEN[0] * 60 + OPEN[1] + 5 * i
    return "%02d:%02d" % (m // 60, m % 60)


def size(entry, stop, st):
    risk = entry - stop
    oz = int(st["max_loss"] / risk * 100) / 100 if risk > 0 else 0
    value, margin = oz * entry, oz * entry * MARGIN
    reasons = []
    if oz < 0.01:
        reasons.append("the stop is too wide for the max loss")
    if margin > st["budget"]:
        reasons.append("margin %.0f is over the budget" % margin)
    return {"shares": "%.2f oz" % oz, "value": r2(value), "margin": r2(margin), "max_loss": r2(oz * risk),
            "verdict": "FAIL" if reasons else "PASS", "reasons": reasons}


def europe(st, now_utc=None):
    """The London-session block for the gold row. `now_utc` is a unix time (default now)."""
    now = now_utc or datetime.datetime.now(datetime.timezone.utc).timestamp()
    ln = datetime.datetime.fromtimestamp(now, LON)
    day = ln.date().isoformat()
    base = {"session": "London", "day": day, "open": "08:00", "entry_until": "12:00", "flat_by": "14:15",
            "source": "COMEX gold futures GC=F, 5-minute bars, about 10 minutes behind"}
    if ln.weekday() > 4:
        return dict(base, status="no-data", reason="weekend")
    try:
        bars = fetch_bars()
    except Exception as e:
        return dict(base, status="error", reason=str(e)[:120])
    days = sessions(bars, now)
    past = [f for d, D in sorted(days.items()) if d < day and (f := filled(D)) and sum(b is not None for b in D) >= SESSION_BARS - 5]
    pool = [[] for _ in range(SESSION_BARS)]
    for D in past:
        for i in range(1, SESSION_BARS):
            pc = D[i - 1]["c"]
            pool[i].append((D[i]["o"] / pc, D[i]["h"] / pc, D[i]["l"] / pc, D[i]["c"] / pc))
    hist = [run_rule(D, st) for D in past]
    trig = [h for h in hist if "R" in h]
    history = {"sessions": len(past), "triggered": len(trig),
               "target": sum(h["status"] == "target" for h in trig), "stop": sum(h["status"] == "stop" for h in trig),
               "close": sum(h["status"] == "close" for h in trig),
               "avg_R": round(statistics.mean(h["R"] for h in trig), 3) if trig else None}
    today = days.get(day) or []
    n = 0
    while n < len(today) and today[n] is not None:
        n += 1
    D = filled(today, n) if n else None
    mins = ln.hour * 60 + ln.minute - (OPEN[0] * 60 + OPEN[1])
    if not D or n < OR_BARS:
        return dict(base, status="waiting", phase="pre-open" if mins < 0 else "range",
                    reason="the London range is set 08:00-08:15" if mins < 15 else "waiting for gold bars",
                    price=r2(bars[-1][4]) if bars else None, history=history)
    s = run_rule(D, st)
    last = D[-1]
    out = dict(base, status=s["status"], phase="session" if n < SESSION_BARS and mins < (LAST + 1) * 5 else "closed",
               price=r2(last["c"]), price_time=last["t"] + 300, bar=hm(n - 1),
               range={"high": r2(s["high"]), "low": r2(s["low"])}, history=history)
    ok = len(past) >= 15
    k = n - 1
    if s["status"] == "waiting" and k < ENTRY_UNTIL:
        entry = s["high"]
        stop, target, risk = levels(s["high"], s["low"], entry, st)
        o = simulate(pool, entry, entry, stop, target, k) if ok and risk > 0 and k < LAST else None
        out["outcome"] = dict(o or {"p_target": None, "p_stop": None, "p_neither": None, "bands": [],
                                    "no_odds": "fewer than 15 past London sessions"},
                              entry=r2(entry), stop=r2(stop), target=r2(target), time=hm(k + 1),
                              until="14:15 London", kind="if it breaks out", history=history)
    elif "entry" in s:
        t = {"time": hm(s["bar"]), "entry": r2(s["entry"]), "stop": r2(s["stop"]), "target": r2(s["target"]),
             "flat_by": "14:15 London", "stop_label": st["stop_rule"]}
        t.update(size(s["entry"], s["stop"], st))
        if s["status"] == "triggered":
            out["trade"] = t
            o = simulate(pool, last["c"], s["entry"], s["stop"], s["target"], k) if ok and k < LAST else None
            out["outcome"] = dict(o or {"p_target": None, "p_stop": None, "p_neither": None, "bands": [],
                                        "no_odds": "fewer than 15 past London sessions"},
                                  entry=t["entry"], stop=t["stop"], target=t["target"], time=t["time"],
                                  until="14:15 London", kind="breakout", history=history)
        else:
            out["result"] = dict(t, outcome=s["status"], exit=r2(s["exit"]), R=round(s["R"], 2))
    return out


if __name__ == "__main__":
    import os
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from desk import load_settings  # noqa: E402
    print(json.dumps(europe(load_settings()), indent=1)[:4000])
