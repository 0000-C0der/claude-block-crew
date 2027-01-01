#!/usr/bin/env python3
"""Gold session desks (practice only): an opening-range breakout, both ways, on
5-minute spot gold bars (XAU/USD from Twelve Data, the app's own candles; desk/spot.py),
or COMEX gold futures (GC=F, Yahoo) when the spot history is not current.

Sessions (weekdays, local time of each session):
  London    08:00-08:15 range · entries until 12:00 · flat 14:15
  New York  09:30-09:45 range · entries until 15:30 · flat 15:55
  Tokyo     09:00-09:15 range · entries until 14:00 · flat 15:00

Rule: after the range, the first 5-minute close above the range high is a buy,
the first close below the range low is a sell, whichever comes first. Up to
three signals per session (MAX_SETUPS): when a signal ends at its stop or
target, the price has to close back inside the range once, then the next close
outside it is a new signal (one at a time, new entries only until the entry
cut-off). Entry at that close. Stop at the range midpoint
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

import smc
from lab import search
from spot import shut
from learn import EXITS, advice, learn, protect, re_step, re_watch, stop_R

OR_BARS = 3
REPLAYS, BAND_PATHS, WINDOW = 10000, 2000, 2
BAND_Q = (0.05, 0.25, 0.5, 0.75, 0.95)
MARGIN = 0.05
MAX_SETUPS = 3  # signals per session; the desk rules allow 3 trades a day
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
TOKYO = _sess("Tokyo", "Asia/Tokyo", (9, 0), (14, 0), (15, 0))  # the Asian session: 00:00-06:00 UTC
# kept for older imports
LON, OPEN, ENTRY_UNTIL, LAST, SESSION_BARS = LONDON["zone"], LONDON["open"], LONDON["entry_until"], LONDON["last"], LONDON["bars"]


def r2(x):
    return None if x is None else round(float(x), 2)


def _yahoo_bars(rng):
    url = "https://query2.finance.yahoo.com/v8/finance/chart/GC%3DF?interval=5m&range=" + rng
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


SOURCE = {"name": "COMEX gold futures GC=F, 5-minute bars, about 10 minutes behind", "spot": False}
SPOT_SOURCE = "spot gold XAU/USD (Twelve Data, the same candles as the app), 5-minute bars"


def fetch_bars():
    """The desk's gold bars: spot gold XAU/USD, the same candles the app trades on (desk/spot.py),
    while that history is current; otherwise COMEX futures from Yahoo, which trade a few dollars
    to $20 away from spot (the source is named in every session block)."""
    import spot
    try:
        bs = spot.bars()
    except Exception:
        bs = []
    import zones
    if len(bs) > 2000 and spot.fresh(bs):
        SOURCE.update(name=SPOT_SOURCE, spot=True)
        zones.load(bs)   # the higher-timeframe FVG/iFVG zones (desk/zones.py)
        return bs
    SOURCE.update(name="COMEX gold futures GC=F (spot gold was not current this run), 5-minute bars, about 10 minutes behind", spot=False)
    bs = fetch_futures()
    zones.load(bs)
    return bs


def fetch_futures():
    """60 days of 5-minute bars. Yahoo's 60-day series can lag the live one by an hour or more and
    now and then leaves bars out, so the last two days are fetched three times as well: their
    bars take precedence, and a bar one answer leaves out is filled from another."""
    try:
        bars = {b[0]: b for b in _yahoo_bars("60d")}
    except Exception:
        bars = {}
    for _ in range(3):
        try:
            for b in _yahoo_bars("2d"):
                bars[b[0]] = b
        except Exception:
            pass
    if not bars:
        raise RuntimeError("no gold bars from Yahoo")
    return [bars[t] for t in sorted(bars)]


def sessions(bars, upto, S=LONDON):
    """{local date: [bar 0..k as dict or None]} for weekday sessions, bars starting before `upto`."""
    days = {}
    for t, o, h, l, c in bars:
        if t % 300 or t + 300 > upto:  # only whole, finished 5-minute bars (Yahoo appends a partial one)
            continue
        d = datetime.datetime.fromtimestamp(t, S["zone"])
        if not S.get("all_days") and (d.weekday() > 4 or shut(t)):  # weekends and market holidays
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


def levels(hi, lo, entry, st, side="long", fade=False):
    """(stop, target, risk per ounce). A sell's stop sits above the entry, its target below.
    A fade trades against the break: the risk is the distance from the entry back to the range
    midpoint (or-mid) or to the far edge (or-low), with the stop that far on the other side."""
    if fade:
        ref = (hi + lo) / 2 if st["stop_rule"] == "or-mid" else (lo if side == "short" else hi)
        risk = abs(entry - ref)
        if side == "short":
            return entry + risk, entry - st["target_r"] * risk, risk
        return entry - risk, entry + st["target_r"] * risk, risk
    if side == "short":
        stop = (hi + lo) / 2 if st["stop_rule"] == "or-mid" else hi
        risk = stop - entry
        return stop, entry - st["target_r"] * risk, risk
    stop = (hi + lo) / 2 if st["stop_rule"] == "or-mid" else lo
    risk = entry - stop
    return stop, entry + st["target_r"] * risk, risk


DEFAULT_METHOD = {"range": OR_BARS, "mode": "breakout", "sides": "both", "max": MAX_SETUPS}


def method_st(st, m):
    """The settings a method plays with: its own stop and target if it has them."""
    return dict(st, **{k: m[k] for k in ("stop_rule", "target_r") if k in m})


def run_rule(D, st, S=LONDON, max_setups=MAX_SETUPS, m=None):
    """Play the rule over bars D[0..]. Returns the state at the last bar: "signals" holds every
    finished signal of the session; the top level is the open signal (status "triggered"), or
    "waiting" while another one can still come, or else the last signal's end ("expired" if none).
    `m` is the team's method (desk/lab.py): range length, breakout or fade, which sides, how many signals."""
    m = m or DEFAULT_METHOD
    if m.get("mode") in smc.MODES:  # the smart-money set-ups (desk/smc.py)
        return smc.run(D, method_st(st, m), S, m, max_setups)
    st, orb, fade = method_st(st, m), m.get("range", OR_BARS), m.get("mode") == "fade"
    max_setups = min(max_setups, m.get("max", max_setups))
    hi = max(b["h"] for b in D[:orb])
    lo = min(b["l"] for b in D[:orb])
    s = {"high": hi, "low": lo, "status": "waiting", "signals": [], "armed": True}
    cur, watch = None, None
    for i in range(orb, len(D)):
        b = D[i]
        if cur is None:
            if len(s["signals"]) >= max_setups or i >= S["entry_until"]:
                break
            if watch:  # the re-entry lesson: a structure break the first trade's way after a protective stop
                got = re_step(watch, b)
                if got == "gone":
                    watch = None
                elif got:
                    entry, stop = got
                    cur = {"n": len(s["signals"]) + 1, "side": watch["side"], "bar": i + 1, "chk": i + 1, "entry": entry,
                           "stop": stop, "target": watch["target"], "risk": abs(entry - stop), "re": watch["after"]}
                    watch = None
                    continue
            if not s["armed"]:  # after a signal: wait for a close back inside the range
                s["armed"] = lo <= b["c"] <= hi
                continue
            side = "long" if b["c"] > hi else "short" if b["c"] < lo else None
            if side and fade:
                side = "short" if side == "long" else "long"
            if side and m.get("sides", "both") not in ("both", side):
                continue  # this method leaves that side alone
            if side:  # a 5-minute close outside the range: in at that close
                entry = b["c"]
                stop, target, risk = levels(hi, lo, entry, st, side, fade)
                if risk <= 0:
                    continue
                cur = {"n": len(s["signals"]) + 1, "side": side, "bar": i + 1, "chk": i + 1, "entry": entry, "stop": stop,
                       "target": target, "risk": risk}
            continue  # stop and target count from the next bar
        if cur["side"] == "long":
            hit_stop, hit_target = b["l"] <= cur["stop"], b["h"] >= cur["target"]
        else:
            hit_stop, hit_target = b["h"] >= cur["stop"], b["l"] <= cur["target"]
        if hit_stop or hit_target:
            if hit_stop:
                cur.update(status="stop", exit=cur["stop"], R=stop_R(cur))
                if st.get("rebreak") and cur.get("be") and not cur.get("re"):
                    watch = re_watch(cur, b)
            else:
                sg = 1 if cur["side"] == "long" else -1
                cur.update(status="target", exit=cur["target"], R=round(sg * (cur["target"] - cur["entry"]) / cur["risk"], 4))
            s["signals"].append(cur)
            cur, s["armed"] = None, False
        else:
            protect(cur, b, st, D, i)
    if cur and len(D) >= S["bars"]:
        c = D[S["last"]]["c"]
        sgn = 1 if cur["side"] == "long" else -1
        cur.update(status="close", exit=c, R=sgn * (c - cur["entry"]) / cur["risk"])
        s["signals"].append(cur)
        cur = None
    if cur:
        s.update(cur, status="triggered")
    elif len(s["signals"]) < max_setups and len(D) <= S["entry_until"]:
        s["status"] = "waiting"
    elif s["signals"]:
        s.update(s["signals"][-1])
    else:
        s["status"] = "expired"
    return s


def simulate(pool, start, entry, stop, target, k, side="long", S=LONDON, seed=7, risk0=None):
    """Replays of bars k+1..last starting at `start`, as trader-timemachine draws them.
    risk0: the trade's first risk, when its stop has since moved (to the entry: a stop-out is then 0R)."""
    sgn = 1 if side == "long" else -1
    risk = risk0 if risk0 and risk0 > 0 else sgn * (entry - stop)
    stop_R = round(sgn * (stop - entry) / risk, 6)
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
    Rs = [r_t if o == "target" else stop_R if o == "stop" else sgn * (p - entry) / risk for o, p in zip(outs, closes)]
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


def _hist(trig, n):
    """Counts over finished signals (`trig`) from `n` past sessions."""
    return {"sessions": n, "triggered": len(trig),
            "target": sum(h["status"] == "target" for h in trig), "stop": sum(h["status"] == "stop" for h in trig),
            "close": sum(h["status"] == "close" for h in trig),
            "avg_R": round(statistics.mean(h["R"] for h in trig), 3) if trig else None}


# The day's rules, per team: {session name: {"day", "m", "be"}}. desk.py fills it from the last published
# run, so a team keeps the method and exit it started the day with: a re-learn on a slightly different
# 60-day feed must not change today's trades (or their results) halfway through the session.
DAY_LOCK = {}
RESEARCH = {}   # session name -> the lessons the research team handed over, [{id, at}], newest last (desk/research.py)

ORDER = {"Tokyo": 0, "London": 1, "New York": 2}   # the gold day: Tokyo hands over to London, London to New York
_TEAM = {}


def _team(S, st, now, bars):
    """One team's sessions, method and played signals (cached per desk run, so the other teams can
    read them: that is how the crew shares what it learns)."""
    key = (S["name"], int(now), id(bars), json.dumps(st, sort_keys=True))
    if key in _TEAM:
        return _TEAM[key]
    nb = S["bars"]
    day = datetime.datetime.fromtimestamp(now, S["zone"]).date().isoformat()
    days = sessions(bars, now, S)
    full = [(d, f) for d, D in sorted(days.items()) if (f := filled(D, nb)) and sum(b is not None for b in D) >= nb - 5]
    past_d = [(d, f) for d, f in full if d < day]
    lab = search(past_d, st, S, run_rule, dict(DEFAULT_METHOD, stop_rule=st["stop_rule"], target_r=st["target_r"]))
    m = lab["method"]
    lk = DAY_LOCK.get(S["name"])
    if lk and lk.get("day") == day and isinstance(lk.get("m"), dict):
        m = dict(lk["m"])
    o = S.get("order", ORDER.get(S["name"], 0))
    runs = [dict(run_rule(D, st, S, m=m), day=d, bars=D, last=S["last"], until=S["entry_until"], order=o) for d, D in full]
    dirs = {(d, o): ("up" if D[-1]["c"] >= D[0]["o"] else "down") for d, D in full}
    _TEAM[key] = out = {"day": day, "days": days, "past_d": past_d, "lab": lab, "m": m, "runs": runs, "dirs": dirs}
    return out


def handoff(dirs, d, o):
    """The direction of the session just before (day d, order o): Tokyo -> London -> New York -> Tokyo."""
    before = [k for k in dirs if k < (d, o)]
    return dirs[max(before)] if before else None


def session_desk(S, st, now_utc=None, bars=None):
    """One session's block for the gold row. `now_utc` is a unix time (default now)."""
    now = now_utc or datetime.datetime.now(datetime.timezone.utc).timestamp()
    ln = datetime.datetime.fromtimestamp(now, S["zone"])
    day = ln.date().isoformat()
    name = S["name"]
    base = {"session": name, "day": day, "open": S["open_txt"], "entry_until": S["until_txt"], "flat_by": S["flat_txt"],
            "source": S.get("source", SOURCE["name"])}
    if ln.weekday() > 4 and not S.get("all_days"):
        return dict(base, status="no-data", reason="weekend")
    if not S.get("all_days") and shut(ln.replace(hour=S["open"][0], minute=S["open"][1], second=0, microsecond=0).timestamp()):
        return dict(base, status="no-data", reason="market holiday, gold is closed")
    if S.get("weekend_only") and ln.weekday() < 5:
        return dict(base, status="no-data", reason="weekdays belong to the gold teams")
    try:
        bars = bars if bars is not None else S.get("fetch", fetch_bars)()
    except Exception as e:
        return dict(base, status="error", reason=str(e)[:120])
    nb = S["bars"]
    T = _team(S, st, now, bars)
    others = [_team(X, st, now, bars) for X in S.get("crew", (TOKYO, LONDON, NEW_YORK)) if X is not S]
    days, past_d = T["days"], T["past_d"]
    past = [f for d, f in past_d]
    dirs = dict(T["dirs"])
    for x in others:
        dirs.update(x["dirs"])
    o = S.get("order", ORDER.get(name, 0))
    pool = [[] for _ in range(nb)]
    for D in past:
        for i in range(1, nb):
            pc = D[i - 1]["c"]
            pool[i].append((D[i]["o"] / pc, D[i]["h"] / pc, D[i]["l"] / pc, D[i]["c"] / pc))
    POOLS[name] = {"day": day, "sessions": len(past), "bars": nb, "entry_until": S["entry_until"], "last": S["last"],
                   "open": list(S["open"]), "zone": str(S["zone"]),
                   # each slot: flat [high, low, close, ...] as (ratio to the previous close - 1) x 100,000
                   "p": [[round((x - 1) * 1e5) for o, h, l, c in pool[i] for x in (h, l, c)] for i in range(nb)]}
    lab, m = T["lab"], T["m"]
    mst, orb, fade = method_st(st, m), m["range"], m["mode"] == "fade"
    runs = [dict(x, handoff=handoff(dirs, x["day"], o)) for x in T["runs"] if x["day"] < day]
    crew = [[dict(x, handoff=handoff(dirs, x["day"], x["order"])) for x in t["runs"]] for t in others]
    sigs = [x for r in runs for x in r["signals"]]
    lessons = learn(runs, crew=crew, handoff_now=handoff(dirs, day, o), now_key=(day, o))
    runs = [{k: v for k, v in x.items() if k != "bars"} for x in runs]
    ex = lessons.get("exits") or {}
    be, kind = ex.get("use_be"), ex.get("use_kind") or "entry"
    reb = bool((ex.get("reentry") or {}).get("use"))
    lk = DAY_LOCK.get(name)
    if lk and lk.get("day") == day and "be" in lk and lk["be"] in {v for k, v in EXITS}:  # a rule no longer offered is dropped
        be, kind, reb = lk["be"], lk.get("kind") or "entry", bool(lk.get("re"))
    base["day_rules"] = {"m": m, "be": be, "kind": kind if be else None, "re": reb and bool(be)}
    if be:  # a proven exit lesson: today's trades move their stop at +be R (to the entry, or under the entry's swing)
        st = dict(st, be=be, be_kind=kind, rebreak=reb)
    history = _hist(sigs, len(past))
    history["long"] = _hist([h for h in sigs if h["side"] == "long"], len(past))
    history["short"] = _hist([h for h in sigs if h["side"] == "short"], len(past))
    today = days.get(day) or []
    n = 0
    while n < len(today) and today[n] is not None:
        n += 1
    D = filled(today, n) if n else None
    mins = ln.hour * 60 + ln.minute - (S["open"][0] * 60 + S["open"][1])
    if not D or n < orb:
        return dict(base, status="waiting", phase="pre-open" if mins < 0 else "range",
                    reason="the %s range is set %s-%s" % (name, S["open_txt"], hm(orb, S)) if mins < orb * 5 else "waiting for %s bars" % S.get("asset", "gold"),
                    price=r2(bars[-1][4]) if bars else None, history=history, lessons=lessons, lab=lab)
    study, skip = None, None
    opened = ln.replace(hour=S["open"][0], minute=S["open"][1], second=0, microsecond=0).timestamp()
    handed = RESEARCH.get(name) or []
    started = [x for x in handed if x["at"] <= opened]  # a lesson starts at a session's open, never mid-session
    study, newest = started[-1]["id"] if started else None, handed[-1]["id"] if handed else None
    if study:
        import research
        S, m, skip = research.adjust(study, D, day, S, m, dirs, o, past_d)
        mst = method_st(st, m)
        if skip:
            m = dict(m, max=0)
    s = run_rule(D, st, S, max_setups=0 if skip else MAX_SETUPS, m=m)
    last = D[-1]
    out = dict(base, status=s["status"], phase="session" if n < nb and mins < nb * 5 else "closed",
               price=r2(last["c"]), price_time=last["t"] + 300, bar=hm(n - 1, S),
               range={"high": r2(s["high"]), "low": r2(s["low"])}, history=history)

    def plan(x):
        stop = x.get("stop0", x["stop"])  # the stop the trade was taken with (sizing); be_stop: where it sits now
        t = {"n": x["n"], "side": x["side"], "time": hm(x["bar"], S), "entry": r2(x["entry"]), "stop": r2(stop),
             "target": r2(x["target"]), "flat_by": S["flat_txt"], "stop_label": mst["stop_rule"]}
        if x.get("be"):
            t["be_stop"] = r2(x["stop"])
            t["be_kind"] = x.get("be_kind") or "entry"
        if x.get("re"):
            t["re"] = x["re"]  # a re-entry on the structure break after signal #re
        t.update(S.get("size", size)(x["entry"], stop, st))
        return t

    done = [dict(plan(x), outcome=x["status"], exit=r2(x["exit"]), R=round(x["R"], 2),
                 lesson=advice(lessons, x, s["signals"][j - 1] if j else None, s["high"], s["low"], day, D))
            for j, x in enumerate(s["signals"])]
    if study:
        import research
        # m and until: what the live app needs to play the same lesson between two desk runs
        out["research"] = {"study": study, "label": research.label(study), "skip": skip, "m": m, "until": S["entry_until"]}
    elif newest:
        import research
        out["research"] = {"study": newest, "label": research.label(newest), "starts": "next session"}
    out["lessons"] = lessons
    out["lab"] = lab
    out["signals"] = done
    mx = min(MAX_SETUPS, m["max"])
    out["setups"] = {"max": mx, "done": len(done), "armed": s["armed"]}
    if done:
        out["result"] = done[-1]
    ok = len(past) >= 15
    k = n - 1
    none = {"p_target": None, "p_stop": None, "p_neither": None, "bands": [],
            "no_odds": "fewer than 15 past %s sessions" % name}
    if s["status"] == "waiting" and k < S["entry_until"] and m["mode"] not in smc.MODES:
        sides = (("long", "outcome", s["low"], "if it breaks down (fade)"), ("short", "outcome_short", s["high"], "if it breaks out (fade)")) if fade \
            else (("long", "outcome", s["high"], "if it breaks out"), ("short", "outcome_short", s["low"], "if it breaks down"))
        for side, key, entry, kind in sides:
            if m["sides"] not in ("both", side) or len(s["signals"]) >= mx:
                continue
            stop, target, risk = levels(s["high"], s["low"], entry, mst, side, fade)
            o = simulate(pool, entry, entry, stop, target, k, side, S) if ok and risk > 0 and k < S["last"] else None
            out[key] = dict(o or none, side=side, entry=r2(entry), stop=r2(stop), target=r2(target), time=hm(k + 1, S),
                            until=S["flat_txt"], kind=kind, history=history[side],
                            lesson=advice(lessons, {"n": len(s["signals"]) + 1, "side": side, "bar": k + 1, "entry": entry, "stop": stop},
                                          s["signals"][-1] if s["signals"] else None, s["high"], s["low"], day, D))
    elif s["status"] == "triggered":
        side = s["side"]
        t = out["trade"] = plan(s)
        t["lesson"] = advice(lessons, s, s["signals"][-1] if s["signals"] else None, s["high"], s["low"], day, D)
        o = simulate(pool, last["c"], s["entry"], s["stop"], s["target"], k, side, S, risk0=s.get("risk")) if ok and k < S["last"] else None
        out["outcome"] = dict(o or none, side=side, entry=t["entry"], stop=t["stop"], target=t["target"], time=t["time"],
                              until=S["flat_txt"], kind=s.get("kind") or ("fade " if fade else "") + ("breakout" if (side == "long") != fade else "breakdown"),
                              history=history[side])
    return out


def europe(st, now_utc=None, bars=None):
    return session_desk(LONDON, st, now_utc, bars)


def newyork(st, now_utc=None, bars=None):
    return session_desk(NEW_YORK, st, now_utc, bars)


def asia(st, now_utc=None, bars=None):
    return session_desk(TOKYO, st, now_utc, bars)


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
