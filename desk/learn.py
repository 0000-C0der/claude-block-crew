"""Lessons: each gold team learns from every signal it has played (practice only).

Every finished signal is remembered with a few plain facts about it: buy or sell,
first signal of the day or a repeat, right after a stopped-out one or not, in the
first hour after the range or later, on a narrow or a wide range day. Each group
of signals that share a fact (or a side and a fact) is a lesson candidate:

  avoid   at least MIN_N signals, average -0.25R or worse and t <= -1
  favour  at least MIN_N signals, average +0.25R or better and t >= +1

A lesson only changes what a team does if it has earned it: the lessons are
replayed walk-forward (each day only knows the days before it) and "helps" is
true only when skipping the signals the lessons warned about would have given
a better average R than taking every signal. Otherwise the team just watches.
New days are added to the memory on every desk run, so the lessons keep moving.
Standard library only.
"""

import statistics

MIN_N = 20
MIN_DAYS = 20          # memory a walk-forward day needs before its lessons count
EARLY_BARS = 15        # entry within 60 minutes after the 15-minute range: "first hour"
AVOID, FAVOUR = -0.25, 0.25

FACTS = [  # (id, label, condition)
    ("long", "buys", {"side": "long"}),
    ("short", "sells", {"side": "short"}),
    ("first", "first signals of the day", {"first": True}),
    ("repeat", "second and third signals", {"first": False}),
    ("after_stop", "signals right after a stopped-out one", {"after_stop": True}),
    ("early", "signals in the first hour after the range", {"early": True}),
    ("late", "signals later in the session", {"early": False}),
    ("narrow", "signals on narrow-range days", {"wide": False}),
    ("wide", "signals on wide-range days", {"wide": True}),
]
RULES = list(FACTS)
for sid, sw in (("long", "buys"), ("short", "sells")):
    for fid, fw, cond in FACTS[2:]:
        RULES.append((sid + "_" + fid, sw + " · " + fw, dict(cond, side=sid)))


def features(sig, prev, hi, lo, wmid):
    """The facts of one signal. `prev` is the signal before it that day (or None)."""
    w = (hi - lo) / sig["entry"] * 100 if sig["entry"] else 0
    return {"side": sig["side"], "first": sig["n"] == 1, "after_stop": bool(prev and prev.get("status") == "stop"),
            "early": sig["bar"] <= EARLY_BARS, "wide": None if wmid is None else w > wmid, "width": round(w, 4)}


def match(f, cond):
    return all(f.get(k) == v for k, v in cond.items())


def _stats(rs):
    n = len(rs)
    if not n:
        return None
    avg = statistics.mean(rs)
    sd = statistics.pstdev(rs) if n > 1 else 0
    t = avg / (sd / n ** .5) if sd > 0 else 0
    return {"n": n, "avg_R": round(avg, 3), "wins": sum(r > 0 for r in rs), "t": round(t, 2)}


def table(mem):
    """Lesson candidates from remembered signals [(features, R)], strongest first."""
    out = []
    for rid, label, cond in RULES:
        st = _stats([r for f, r in mem if match(f, cond)])
        if not st or st["n"] < MIN_N:
            continue
        v = "avoid" if st["avg_R"] <= AVOID and st["t"] <= -1 else "favour" if st["avg_R"] >= FAVOUR and st["t"] >= 1 else None
        if v:
            out.append(dict(st, id=rid, label=label, cond=cond, verdict=v))
    out.sort(key=lambda x: -abs(x["avg_R"]) * x["n"] ** .5)
    return out


def learn(runs):
    """`runs`: past sessions in date order, each {"day", "high", "low", "signals"} from run_rule.
    Returns the lessons block for the app and the desk."""
    mem, widths, test, reviews = [], [], [], []
    for d in runs:
        wmid = statistics.median(widths) if len(widths) >= 10 else None
        rules = table(mem) if len(widths) >= MIN_DAYS else []
        avoid = [x for x in rules if x["verdict"] == "avoid"]
        prev = None
        for s in d["signals"]:
            f = features(s, prev, d["high"], d["low"], wmid)
            hit = [x for x in avoid if match(f, x["cond"])]
            if len(widths) >= MIN_DAYS:
                test.append((s["R"], bool(hit)))
            reviews.append({"day": d["day"], "n": s["n"], "side": s["side"], "outcome": s["status"], "R": round(s["R"], 2),
                            "warned": [x["label"] for x in hit]})
            mem.append((f, s["R"]))
            prev = s
        if d["signals"]:
            widths.append((d["high"] - d["low"]) / d["signals"][0]["entry"] * 100)
    wmid = statistics.median(widths) if len(widths) >= 10 else None
    # the final memory, with the width split everyone shares
    mem2 = []
    for d in runs:
        prev = None
        for s in d["signals"]:
            mem2.append((features(s, prev, d["high"], d["low"], wmid), s["R"]))
            prev = s
    rules = table(mem2)
    kept = [r for r, h in test if not h]
    skipped = [r for r, h in test if h]
    t = {"signals": len(test), "skipped": len(skipped),
         "all_avg_R": round(statistics.mean(r for r, _ in test), 3) if test else None,
         "kept_avg_R": round(statistics.mean(kept), 3) if kept else None,
         "skipped_avg_R": round(statistics.mean(skipped), 3) if skipped else None}
    t["helps"] = bool(skipped and kept and t["kept_avg_R"] >= t["all_avg_R"] + 0.02 and t["skipped_avg_R"] < 0)
    return {"rules": [{k: x[k] for k in ("id", "label", "cond", "verdict", "n", "avg_R", "wins")} for x in rules[:6]],
            "test": t, "width_mid": round(wmid, 4) if wmid is not None else None, "early_bars": EARLY_BARS,
            "min_n": MIN_N, "memory": len(mem2), "recent": reviews[-5:][::-1]}


def advice(lessons, sig, prev, hi, lo):
    """The lessons that fit one signal today, and what the team does about them."""
    if not lessons:
        return None
    f = features(sig, prev, hi, lo, lessons.get("width_mid"))
    hit = [x for x in lessons["rules"] if match(f, x["cond"])]
    if not hit:
        return None
    av = [x for x in hit if x["verdict"] == "avoid"]
    act = "skip" if av and lessons["test"]["helps"] else "warn" if av else "favour"
    return {"act": act, "rules": [{k: x[k] for k in ("label", "verdict", "n", "avg_R")} for x in hit[:3]]}
