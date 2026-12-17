"""The method lab: each gold team tests its own trading methods until one holds up (practice only).

Every desk run, a team replays its past sessions with every method in the grid:

  range    the first 15, 30 or 60 minutes of the session
  mode     breakout (trade with a close outside the range) or fade (trade against it)
  stop     at the range midpoint (or-mid) or at the far edge (or-low)
  target   1, 1.5, 2 or 3 times the risk
  sides    buys and sells, buys only, or sells only
  max      1 or 3 signals a session

That is 288 methods, plus 144 smart-money ones (desk/smc.py: liquidity sweep, FVG, inverse
FVG, order block, market structure break, the 1h/4h/daily and the 15m/1h FVG/iFVG zones and
MSB-OB from the user's TradingView chart; 3 ranges x targets 1.5/2/3R x 1 or 3 a session). With that many tries one of them always looks great on the past by luck,
so the best-looking one proves nothing. The test that counts is walk-forward: on each day,
the team picks the method that was best on the days before it only, and plays that pick on a
day it has not seen. A method "works" only if those unseen days, after the spread, add up:

  at least MIN_TRADES unseen trades, average at least MIN_AVG R and t at least MIN_T

Then the team switches to the method that is best on all its past days. If not, it keeps the
desk's standard method and keeps searching on every run as new days come in; a method it
switched to is dropped again as soon as it stops passing. None of this predicts the future.
Standard library only.
"""

import itertools
import statistics

import smc

SPREAD = 0.40       # $ per ounce, the same estimate the app's order ticket uses
MIN_DAYS = 20       # past days a pick needs before it is played on an unseen day
MIN_FIT = 15        # trades a method needs on past days to be picked at all
MIN_TRADES = 30
MIN_AVG = 0.10
MIN_T = 1.65        # one-sided 95 %

GRID = [{"range": r, "mode": mo, "stop_rule": sr, "target_r": tr, "sides": sd, "max": mx}
        for r, mo, sr, tr, sd, mx in itertools.product((3, 6, 12), ("breakout", "fade"), ("or-mid", "or-low"),
                                                       (1.0, 1.5, 2.0, 3.0), ("both", "long", "short"), (1, 3))]
# smart-money set-ups (desk/smc.py): their stop sits past the set-up itself
GRID += [{"range": r, "mode": mo, "stop_rule": "structure", "target_r": tr, "sides": "both", "max": mx}
         for mo, r, tr, mx in itertools.product(smc.MODES, (3, 6, 12), (1.5, 2.0, 3.0), (1, 3))]


def label(m):
    if m.get("mode") in smc.MODES:
        return smc.label(m)
    side = {"both": "buys and sells", "long": "buys only", "short": "sells only"}[m["sides"]]
    return "%s of the first %d min · stop %s · target %gR · %s · up to %d a session" % (
        "breakout" if m["mode"] == "breakout" else "fade", m["range"] * 5, m["stop_rule"][3:], m["target_r"], side, m["max"])


def net(sig, sp=SPREAD):
    """R after the spread: entering costs `sp` dollars per unit (gold: per ounce) of the risk."""
    return sig["R"] - sp / sig["risk"] if sig["risk"] > 0 else sig["R"]


def stats(rs):
    n = len(rs)
    if not n:
        return {"n": 0, "avg_R": None, "t": None, "wins": 0}
    avg = statistics.mean(rs)
    sd = statistics.pstdev(rs) if n > 1 else 0
    return {"n": n, "avg_R": round(avg, 3), "t": round(avg / (sd / n ** .5), 2) if sd > 0 else 0.0,
            "wins": sum(r > 0 for r in rs)}


def score(rs):
    """How a team ranks methods on past days: a t-like score, so a lucky few trades don't win."""
    if len(rs) < MIN_FIT:
        return None
    s = stats(rs)
    return s["t"]


def search(past_d, st, S, run_rule, default):
    """`past_d`: [(day, bars)] in date order. Returns the lab block for the desk and the app."""
    sp = S.get("spread", SPREAD)
    methods = [default] + [m for m in GRID if any(m.get(k) != default.get(k) for k in m)]
    per = []  # per method: [list of net R per day]
    for m in methods:
        days = []
        for d, D in past_d:
            r = run_rule(D, st, S, m=m)
            days.append([net(x, sp) for x in r["signals"]])
        per.append(days)
    nd = len(past_d)
    unseen, picks = [], []
    for i in range(MIN_DAYS, nd):
        best, bs = None, None
        for j in range(len(methods)):
            sc = score([x for day in per[j][:i] for x in day])
            if sc is not None and (bs is None or sc > bs):
                best, bs = j, sc
        if best is None:
            continue
        picks.append(best)
        unseen += per[best][i]
    ranked = []
    for j in range(len(methods)):
        sc = score([x for day in per[j] for x in day])
        if sc is not None:
            ranked.append((sc, j))
    ranked.sort(reverse=True)
    std = stats([x for day in per[0] for x in day])
    std_unseen = stats([x for day in per[0][MIN_DAYS:] for x in day])
    t = stats(unseen)
    works = t["n"] >= MIN_TRADES and t["avg_R"] >= MIN_AVG and t["t"] >= MIN_T
    best_j = ranked[0][1] if ranked else 0
    best = dict(methods[best_j])
    top = []
    for sc, j in ranked[:3]:
        top.append(dict(stats([x for day in per[j] for x in day]), method=methods[j], label=label(methods[j])))
    switches = sum(1 for a, b in zip(picks, picks[1:]) if a != b)
    out = {"tested": len(methods), "days": nd, "unseen_days": len(picks), "works": works,
           "test": t, "standard": dict(std, unseen=std_unseen, label=label(default)),
           "best": dict(stats([x for day in per[best_j] for x in day]), method=best, label=label(best)),
           "top": top, "pick_changes": switches, "spread": sp,
           "rule": {"min_trades": MIN_TRADES, "min_avg_R": MIN_AVG, "min_t": MIN_T, "min_days": MIN_DAYS}}
    out["method"] = best if works else dict(default)
    out["using"] = "found" if works else "standard"
    return out
