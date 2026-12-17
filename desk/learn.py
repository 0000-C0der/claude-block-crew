"""Lessons: each gold team learns from every signal it has played, winners and losers alike
(practice only).

1. What kind of signal was it?  Every finished signal is remembered with plain facts that
   trading basics say matter:
     side             buy or sell
     first / repeat   first signal of the day, or a second or third try
     after a stop     right after a stopped-out signal (revenge trades)
     early / late     in the first hour after the range, or later
     narrow / wide    a narrow or a wide opening range (quiet or volatile open)
     with / against   with or against the previous session's direction (trend)
     after a spike    a news-size candle (3x the usual 5-minute range) came before it
     chased           entered more than half the risk past the range edge (late entry)
     tight / wide stop  a stop closer or further than usual
     Monday / Friday  the start and the end of the week
   Each group of signals that share a fact (or a side and a fact) is a lesson candidate:
     avoid   at least MIN_N signals, average -0.25R or worse and t <= -1
     favour  at least MIN_N signals, average +0.25R or better and t >= +1
   Recent sessions count more than old ones (half-life HALF_LIFE sessions), because markets
   change; the counts (n) stay real counts.

2. How did it go?  Every finished signal is also reviewed bar by bar: how far it went in
   the team's favour (MFE) and against it (MAE) before it ended. A loser that was first
   +1R in profit is a different lesson from one that never worked. From that the team
   tests exit rules on its past signals: move the stop to the entry at +1R, or (the lesson
   from trades the entry stop took out right before the target came) move it only under the
   entry's own swing at +1R, so the trade is closed on a structure break, not on a retest of
   the entry. It also counts how often a protective stop-out reached the target later anyway,
   and tests a re-entry: after a protective stop-out, a higher low that holds above the first
   stop and a close through the pullback's high (a structure break the trade's way) takes the
   trade again, stop under that higher low, same target (used once it earned it on past days).

3. The crew works together.  Each team also learns from the other two teams' signals: their
   pooled memory gives crew lessons for facts the team has no lesson of its own on yet (a crew
   lesson only uses signals from before the team's own session, so nothing looks ahead). And
   the teams hand over: Tokyo tells London which way gold went in its session, London tells
   New York, New York tells Tokyo; "with / against the team before" is a fact like the others.

A lesson only changes what a team does if it has earned it on days it had not seen
(walk-forward: each day only knows the days before it):
  helps   skipping the signals it leaned against beat taking every signal (then it skips them)
  backs   the signals it leaned for did better than average and made money (then it backs them)
  exits   an exit rule picked from earlier days beat the standard exit on the later days by at
          least EXIT_GAIN R a trade over at least EXIT_N trades (then it uses that exit)
Otherwise the team only warns or points it out. Lessons never change the size of a trade
or the safety limits. New days join the memory on every desk run, so the lessons keep moving.
Standard library only.
"""

import datetime
import statistics

MIN_N = 20
MIN_DAYS = 20          # memory a walk-forward day needs before its lessons count
EARLY_BARS = 15        # entry within 60 minutes after the 15-minute range: "first hour"
AVOID, FAVOUR = -0.25, 0.25
HALF_LIFE = 30         # sessions: a lesson from 30 sessions ago counts half
SPIKE = 3.0            # a candle this many times the usual 5-minute range is "news-size"
EXITS = (("standard", None), ("be1", 1.0), ("struct1", 1.0))   # the user chose +1R (Dec 16); +0.5R is no longer tried
EXIT_KIND = {"be1": "entry", "struct1": "struct"}  # where the stop goes at +1R: the entry, or the entry's structure low/high
EXIT_LABEL = {"standard": "keep the stop where it is", "be05": "stop to the entry at +0.5R",
              "be1": "stop to the entry at +1R",
              "struct1": "stop under the entry's swing at +1R (out only on a structure break)"}
RE_MIN_RR = 0.75   # a re-entry needs the first target at least this many of its own risks away
RE_N, RE_AVG, RE_T = 10, 0.2, 1.0  # a re-entry on a structure break is used once it earned this on past days
EXIT_N, EXIT_GAIN = 30, 0.03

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
    ("with_trend", "signals with the previous session's direction", {"trend": True}),
    ("against_trend", "signals against the previous session's direction", {"trend": False}),
    ("spike", "signals after a news-size candle", {"spike": True}),
    ("chased", "chased entries (far past the range edge)", {"chased": True}),
    ("tight_stop", "signals with a tighter stop than usual", {"wide_stop": False}),
    ("wide_stop", "signals with a wider stop than usual", {"wide_stop": True}),
    ("with_handoff", "signals with the team before (its session's direction)", {"handoff": True}),
    ("against_handoff", "signals against the team before (its session's direction)", {"handoff": False}),
    ("monday", "Monday signals", {"dow": 0}),
    ("friday", "Friday signals", {"dow": 4}),
]
RULES = list(FACTS)
for sid, sw in (("long", "buys"), ("short", "sells")):
    for fid, fw, cond in FACTS[2:]:
        RULES.append((sid + "_" + fid, sw + " · " + fw, dict(cond, side=sid)))


def features(sig, prev, hi, lo, wmid, ctx=None):
    """The facts of one signal. `prev` is the signal before it that day (or None).
    `ctx` (optional): {"bars", "prev_dir", "bar_mid", "risk_mid", "day"} for the newer facts;
    a fact that cannot be known is None and matches no lesson."""
    ctx = ctx or {}
    e = sig["entry"]
    w = (hi - lo) / e * 100 if e else 0
    f = {"side": sig["side"], "first": sig["n"] == 1, "after_stop": bool(prev and prev.get("status", prev.get("outcome")) == "stop"),
         "early": sig["bar"] <= EARLY_BARS, "wide": None if wmid is None else w > wmid, "width": round(w, 4)}
    pd = ctx.get("prev_dir")
    f["trend"] = None if not pd else (sig["side"] == "long") == (pd == "up")
    ho = ctx.get("handoff")  # the crew: which way gold went in the session just before (another team's)
    f["handoff"] = None if not ho else (sig["side"] == "long") == (ho == "up")
    D, bm = ctx.get("bars"), ctx.get("bar_mid")
    upto = sig.get("chk", sig["bar"])
    f["spike"] = None if not (D and bm) else any(b and (b["h"] - b["l"]) >= SPIKE * bm for b in D[:upto])
    risk = abs(e - sig["stop"]) if sig.get("stop") is not None else None
    if risk:
        past = e - hi if sig["side"] == "long" else lo - e
        f["chased"] = past > 0.5 * risk
    else:
        f["chased"] = None
    rm = ctx.get("risk_mid")
    f["wide_stop"] = None if not (risk and rm) else risk > rm
    day = ctx.get("day")
    try:
        f["dow"] = datetime.date.fromisoformat(day).weekday() if day else None
    except ValueError:
        f["dow"] = None
    return f


def match(f, cond):
    return all(f.get(k) is not None and f.get(k) == v for k, v in cond.items())


def _stats(rs, ws=None):
    """Average R, wins and a t-score; with weights `ws` (recency) the average and t are weighted
    and t uses the effective number of signals."""
    n = len(rs)
    if not n:
        return None
    ws = ws or [1.0] * n
    sw = sum(ws)
    avg = sum(r * w for r, w in zip(rs, ws)) / sw
    var = sum(w * (r - avg) ** 2 for r, w in zip(rs, ws)) / sw
    neff = sw * sw / sum(w * w for w in ws)
    sd = var ** .5
    t = avg / (sd / neff ** .5) if sd > 0 else 0
    return {"n": n, "avg_R": round(avg, 3), "wins": sum(r > 0 for r in rs), "t": round(t, 2)}


def weight(x):
    """How much one lesson counts: winners and losers alike, by size and by how often seen."""
    return x["avg_R"] * x["n"] ** .5


def lean(hit):
    """Net view of the lessons that fit a signal: 'avoid', 'favour' or None."""
    w = sum(weight(x) for x in hit)
    return "avoid" if w < 0 else "favour" if w > 0 else None


def table(mem, now=None):
    """Lesson candidates from remembered signals [(features, R, session index)], strongest first."""
    out = []
    now = max((k for _, _, k in mem), default=0) if now is None else now
    for rid, label, cond in RULES:
        sel = [(r, .5 ** ((now - k) / HALF_LIFE)) for f, r, k in mem if match(f, cond)]
        if len(sel) < MIN_N:
            continue
        st = _stats([r for r, _ in sel], [w for _, w in sel])
        v = "avoid" if st["avg_R"] <= AVOID and st["t"] <= -1 else "favour" if st["avg_R"] >= FAVOUR and st["t"] >= 1 else None
        if v:
            out.append(dict(st, id=rid, label=label, cond=cond, verdict=v))
    out.sort(key=lambda x: -abs(weight(x)))
    return out


def balanced(rules, k=6):
    """The strongest lessons of both kinds, up to k from the winners and k from the losers (the same for both)."""
    good = [x for x in rules if x["verdict"] == "favour"][:k]
    bad = [x for x in rules if x["verdict"] == "avoid"][:k]
    return sorted(good + bad, key=lambda x: -abs(weight(x)))


def struct_level(D, i0, i, up, stop0):
    """The entry's structure: the lowest low (buy) or highest high (sell) from the entry candle
    through bar i, never past the first stop. The trade is only wrong once that swing breaks."""
    xs = [b["l"] if up else b["h"] for b in D[i0:i + 1] if b]
    if not xs:
        return stop0
    return max(min(xs), stop0) if up else min(max(xs), stop0)


def replay(D, sig, be, last, kind="entry", full=False):
    """Bar-by-bar review of one finished signal: (R with the stop moved at +be R, to the entry
    (kind "entry") or under the entry's swing (kind "struct"), or the standard exit if be is None;
    MFE and MAE in R before it ended). With full=True also (exit bar, exit price, moved?, "stop"/"target"/"close")."""
    up = sig["side"] == "long"
    e, stop, tgt = sig["entry"], sig["stop"], sig["target"]
    stop0, risk = stop, abs(e - stop)
    if not D or risk <= 0:
        return None
    sg = 1 if up else -1
    i0 = max(0, sig.get("chk", sig.get("bar", 1)) - 1)   # the entry candle
    moved, mfe, mae = False, 0.0, 0.0
    for i in range(sig.get("chk", sig["bar"]), min(len(D), last + 1)):
        b = D[i]
        if b is None:
            continue
        fav = (b["h"] - e if up else e - b["l"]) / risk
        adv = (e - b["l"] if up else b["h"] - e) / risk
        hs = b["l"] <= stop if up else b["h"] >= stop
        ht = b["h"] >= tgt if up else b["l"] <= tgt
        if hs:  # the stop first when a bar touches both (as the desk counts it)
            r = sg * (stop - e) / risk
            mae = max(mae, min(adv, -r))
            out = (round(r, 4), round(mfe, 2), round(mae, 2))
            return out + (i, stop, moved, "stop") if full else out
        mae = max(mae, adv)
        if ht:
            out = ((tgt - e) / risk * sg, round(max(mfe, fav), 2), round(mae, 2))
            return out + (i, tgt, moved, "target") if full else out
        mfe = max(mfe, fav)
        if be is not None and not moved and fav >= be:
            stop = e if kind == "entry" else struct_level(D, i0, i, up, stop0)
            moved = True
    if len(D) > last and D[last]:
        c = D[last]["c"]
        out = ((c - e) / risk * sg, round(mfe, 2), round(mae, 2))
        return out + (last, c, moved, "close") if full else out
    return None


def protect(cur, b, st, D, i):
    """Live: the team's proven exit lesson on an open trade at bar i. Once it is st["be"] x risk in
    profit, the stop moves (from the next bar) to the entry, or with st["be_kind"] == "struct" under
    the entry's swing. Without the lesson nothing changes."""
    be = st.get("be")
    if not be or cur.get("be"):
        return
    up = cur["side"] == "long"
    if (b["h"] - cur["entry"] if up else cur["entry"] - b["l"]) >= be * cur["risk"]:
        cur["stop0"] = cur["stop"]
        cur["stop"] = (struct_level(D, max(0, cur.get("chk", cur["bar"]) - 1), i, up, cur["stop"])
                       if st.get("be_kind") == "struct" else cur["entry"])
        cur["be"] = True
        cur["be_kind"] = st.get("be_kind") or "entry"


def stop_R(cur):
    """R of a stop-out where the stop sits now (in the first risk): -1, 0 at the entry, in between under the swing."""
    sg = 1 if cur["side"] == "long" else -1
    return round(sg * (cur["stop"] - cur["entry"]) / cur["risk"], 4) if cur.get("be") else -1.0


def re_watch(cur, b):
    """Live: after a protective stop-out on bar b, watch for the structure break (as rebreak)."""
    up = cur["side"] == "long"
    return {"side": cur["side"], "stop0": cur.get("stop0", cur["stop"]), "target": cur["target"],
            "ext": b["h"] if up else b["l"], "piv": b["l"] if up else b["h"], "after": cur["n"]}


def re_step(w, b):
    """One bar of the watch: (entry, stop) when the break comes, "gone" when the idea is gone, else None."""
    up = w["side"] == "long"
    w["piv"] = min(w["piv"], b["l"]) if up else max(w["piv"], b["h"])
    if (w["piv"] <= w["stop0"]) if up else (w["piv"] >= w["stop0"]):
        return "gone"
    if (b["c"] > w["ext"]) if up else (b["c"] < w["ext"]):
        risk = abs(b["c"] - w["piv"])
        if risk <= 0 or (1 if up else -1) * (w["target"] - b["c"]) < RE_MIN_RR * risk:
            return "gone"
        return b["c"], w["piv"]
    w["ext"] = max(w["ext"], b["h"]) if up else min(w["ext"], b["l"])
    return None


def rebreak(D, sig, j, last, until):
    """After a protective exit at bar j (the stop had moved): the market pulls back, holds above the
    first stop (a higher low for a buy) and then closes through the pullback's high: a structure break
    the trade's way. In at that close, stop under the pullback's low, target the first target.
    Returns (R of that re-entry, entry bar) or None when no clean re-entry came (or the target was under RE_MIN_RR of its risk away)."""
    up = sig["side"] == "long"
    sg = 1 if up else -1
    stop0, tgt = sig["stop"], sig["target"]
    b = D[j] if j < len(D) else None
    if not b:
        return None
    ext, piv = (b["h"], b["l"]) if up else (b["l"], b["h"])   # the pullback's high and low (buy)
    for i in range(j + 1, min(until, len(D))):
        b = D[i]
        if b is None:
            continue
        piv = min(piv, b["l"]) if up else max(piv, b["h"])
        if (piv <= stop0) if up else (piv >= stop0):
            return None   # the structure broke the other way: the idea is gone
        if (b["c"] > ext) if up else (b["c"] < ext):
            e2, risk = b["c"], abs(b["c"] - piv)
            if risk <= 0 or sg * (tgt - e2) < RE_MIN_RR * risk:
                return None
            s2 = {"side": sig["side"], "entry": e2, "stop": piv, "target": tgt, "bar": i + 1, "chk": i + 1}
            r = replay(D, s2, None, last)
            return (round(r[0], 4), i) if r else None
        ext = max(ext, b["h"]) if up else min(ext, b["l"])
    return None


def _ctx_of(runs):
    """Per session: the previous session's direction, and the usual 5-minute range and stop size
    up to that session (only earlier days, so nothing looks ahead)."""
    out, ranges, risks, prev_dir = [], [], [], None
    for d in runs:
        out.append({"prev_dir": prev_dir, "bar_mid": statistics.median(ranges) if len(ranges) >= 50 else None,
                    "risk_mid": statistics.median(risks) if len(risks) >= 10 else None, "day": d.get("day"),
                    "bars": d.get("bars"), "handoff": d.get("handoff")})
        D = [b for b in (d.get("bars") or []) if b]
        if D:
            ranges += [b["h"] - b["l"] for b in D]
            prev_dir = "up" if D[-1]["c"] >= D[0]["o"] else "down"
        risks += [abs(s["entry"] - s["stop"]) for s in d["signals"] if s.get("stop") is not None]
    return out


def _how(s, mfe, mae):
    """One plain line on how a finished signal went."""
    if s["status"] == "target":
        return "clean win: never more than %.1fR against" % mae if mae < 0.5 else "won after a %.1fR dip" % mae
    if s["status"] == "stop":
        if s.get("be"):
            return "stopped at the entry after +%.1fR: no loss" % mfe
        if s.get("be") and s["R"] > -1:
            return "out on a structure break after +%.1fR (%+.1fR)" % (mfe, s["R"])
        return "gave back +%.1fR before the stop" % mfe if mfe >= 0.5 else "never worked (best +%.1fR)" % mfe
    return "closed at the session end, best +%.1fR" % mfe


def card(rs):
    """Scorecard of a list of R results: what the team can do."""
    if not rs:
        return None
    eq = peak = dd = 0.0
    streak = worst = 0
    for r in rs:
        eq += r
        peak = max(peak, eq)
        dd = max(dd, peak - eq)
        streak = streak + 1 if r < 0 else 0
        worst = max(worst, streak)
    won = sum(r for r in rs if r > 0)
    lost = -sum(r for r in rs if r < 0)
    return {"n": len(rs), "win_rate": round(sum(r > 0 for r in rs) / len(rs), 3), "avg_R": round(statistics.mean(rs), 3),
            "total_R": round(eq, 2), "profit_factor": round(won / lost, 2) if lost else None,
            "max_drawdown_R": round(dd, 2), "worst_streak": worst}


def _crew_mem(crew):
    """The other teams' signals as [(features, R, (day, order))]: what the crew shares."""
    out = []
    for team in crew or []:
        cx = _ctx_of(team)
        ws = [(d["high"] - d["low"]) / d["signals"][0]["entry"] * 100 for d in team if d["signals"]]
        wmid = statistics.median(ws) if len(ws) >= 10 else None
        for k, d in enumerate(team):
            prev = None
            for s in d["signals"]:
                out.append((features(s, prev, d["high"], d["low"], wmid, cx[k]), s["R"], (d["day"], d.get("order", 0))))
                prev = s
    return out


def crew_table(own, others, now_key, have):
    """Crew lessons: every team's signals before `now_key` pooled; only the ones the team has no
    lesson of its own for (`have`: rule ids). Recency counts by days."""
    pool = [(f, r, key) for f, r, key in own + others if key < now_key]
    if not pool:
        return []
    days = sorted({key[0] for _, _, key in pool})
    ix = {d: i for i, d in enumerate(days)}
    mem = [(f, r, ix[key[0]]) for f, r, key in pool]
    out = [dict(x, src="crew") for x in table(mem, len(days)) if x["id"] not in have]
    return out


def learn(runs, crew=None, handoff_now=None, now_key=None):
    """`runs`: past sessions in date order, each {"day", "high", "low", "signals"} from run_rule,
    and if known "bars" (the session's 5-minute bars), "last" (the session's last bar), "order"
    (0 Tokyo, 1 London, 2 New York) and "handoff" (the session before: "up" or "down").
    `crew`: the other teams' runs the same way: the team also learns from their signals
    (crew lessons), as of each of its own sessions, so nothing looks ahead.
    Returns the lessons block for the app and the desk."""
    ctxs = _ctx_of(runs)
    others = _crew_mem(crew)
    own_k = []   # the team's own signals as (features, R, (day, order)) for the crew pool
    mem, widths, test, reviews = [], [], [], []
    exit_rows = []   # per signal: (session index, {exit id: R})
    mfes = []
    missed = {}      # per protective exit: how often the first target came later in the session anyway
    re_rows = {}     # per protective exit: [(session index, R)] of re-entries on a structure break after it
    for k, d in enumerate(runs):
        wmid = statistics.median(widths) if len(widths) >= 10 else None
        rules = table(mem, k) if len(widths) >= MIN_DAYS else []
        if rules or len(widths) >= MIN_DAYS:
            key = (d["day"], d.get("order", 0))
            rules = rules + crew_table(own_k, others, key, {x["id"] for x in rules}) if others else rules
        prev = None
        for s in d["signals"]:
            f = features(s, prev, d["high"], d["low"], wmid, ctxs[k])
            hit = [x for x in rules if match(f, x["cond"])]
            ln = lean(hit)
            if len(widths) >= MIN_DAYS:
                test.append((s["R"], ln))
            rv = {"day": d["day"], "n": s["n"], "side": s["side"], "outcome": s["status"], "R": round(s["R"], 2),
                  "lean": ln, "warned": [x["label"] for x in hit if x["verdict"] == "avoid"],
                  "backed": [x["label"] for x in hit if x["verdict"] == "favour"]}
            D, last = d.get("bars"), d.get("last")
            if D and last is not None:
                alt = {eid: replay(D, s, be, last, EXIT_KIND.get(eid, "entry"), full=True) for eid, be in EXITS}
                if all(alt.values()):
                    exit_rows.append((k, {eid: v[0] for eid, v in alt.items()}))
                    _, mfe, mae = alt["standard"][:3]
                    mfes.append((s["status"], mfe, mae, s["R"]))
                    rv.update(mfe=mfe, mae=mae, how=_how(s, mfe, mae))
                    for eid, v in alt.items():  # a protective exit that the first target came after anyway
                        if v[5] and v[6] == "stop":
                            m = missed.setdefault(eid, [0, 0])
                            m[0] += 1
                            m[1] += alt["standard"][6] == "target"
                    for eid, v in alt.items():
                        if v[5] and v[6] == "stop":
                            rb = rebreak(D, s, v[3], last, d.get("until", last))
                            if rb:
                                re_rows.setdefault(eid, []).append((k, rb[0]))
            reviews.append(rv)
            mem.append((f, s["R"], k))
            own_k.append((f, s["R"], (d["day"], d.get("order", 0))))
            prev = s
        if d["signals"]:
            widths.append((d["high"] - d["low"]) / d["signals"][0]["entry"] * 100)
    wmid = statistics.median(widths) if len(widths) >= 10 else None
    # the final memory, with the width split everyone shares
    mem2 = []
    for k, d in enumerate(runs):
        prev = None
        for s in d["signals"]:
            mem2.append((features(s, prev, d["high"], d["low"], wmid, ctxs[k]), s["R"], k))
            prev = s
    rules = table(mem2, len(runs) - 1)
    crew_rules = []
    if others:
        own2 = [(f, r, (d["day"], d.get("order", 0))) for (f, r, _), d in zip(mem2, [d for d in runs for _ in d["signals"]])]
        crew_rules = crew_table(own2, others, now_key or ("9999", 9), {x["id"] for x in rules})
    avg = lambda xs: round(statistics.mean(xs), 3) if xs else None
    kept = [r for r, h in test if h != "avoid"]
    skipped = [r for r, h in test if h == "avoid"]
    backed = [r for r, h in test if h == "favour"]
    t = {"signals": len(test), "skipped": len(skipped), "backed": len(backed),
         "all_avg_R": avg([r for r, _ in test]), "kept_avg_R": avg(kept),
         "skipped_avg_R": avg(skipped), "backed_avg_R": avg(backed),
         "backed_wins": sum(r > 0 for r in backed)}
    t["helps"] = bool(skipped and kept and t["kept_avg_R"] >= t["all_avg_R"] + 0.02 and t["skipped_avg_R"] < 0)
    t["backs"] = bool(len(backed) >= 10 and t["backed_avg_R"] >= t["all_avg_R"] + 0.02 and t["backed_avg_R"] > 0)
    # exit lessons, walk-forward: each session plays the exit that was best on the sessions before it
    exits = None
    if exit_rows:
        per = {eid: avg([row[eid] for _, row in exit_rows]) for eid, _ in EXITS}
        unseen, std_unseen, picks = [], [], []
        for k in range(MIN_DAYS, len(runs)):
            before = [row for kk, row in exit_rows if kk < k]
            today = [row for kk, row in exit_rows if kk == k]
            if len(before) < MIN_N or not today:
                continue
            pick = max((eid for eid, _ in EXITS), key=lambda e: (statistics.mean(r[e] for r in before), e == "standard"))
            picks.append(pick)
            unseen += [r[pick] for r in today]
            std_unseen += [r["standard"] for r in today]
        gain = (statistics.mean(unseen) - statistics.mean(std_unseen)) if unseen else None
        best = max((eid for eid, _ in EXITS), key=lambda e: (per[e], e == "standard"))
        proven = bool(unseen and len(unseen) >= EXIT_N and gain >= EXIT_GAIN and best != "standard")
        losers = [m for m in mfes if m[0] == "stop" and m[3] < 0]
        exits = {"avg_R": per, "best": best, "best_label": EXIT_LABEL[best],
                 "test": {"n": len(unseen), "avg_R": avg(unseen), "standard_avg_R": avg(std_unseen),
                          "gain_R": round(gain, 3) if gain is not None else None},
                 "proven": proven, "use": best if proven else "standard",
                 "use_be": dict(EXITS)[best] if proven else None, "use_label": EXIT_LABEL[best if proven else "standard"],
                 "losers": len(losers), "losers_gave_back": sum(1 for m in losers if m[1] >= 1.0),
                 "winners_dipped": sum(1 for m in mfes if m[0] == "target" and m[2] >= 0.5),
                 "winners": sum(1 for m in mfes if m[0] == "target"),
                 "rule": {"min_n": EXIT_N, "min_gain_R": EXIT_GAIN}}
        # lesson from the trades the protective stop took out: did the first target come anyway?
        pe = best if best != "standard" else max((e for e, _ in EXITS if e != "standard"), key=lambda e: per[e])
        mi = missed.get(pe) or [0, 0]
        exits["missed"] = {"exit": pe, "stopped": mi[0], "target_later": mi[1]}
        # ... and would a re-entry on the structure break (a higher low, then a close through the pullback's high) have paid?
        rr = [r for _, r in re_rows.get(pe, [])]
        st_ = _stats(rr) if rr else None
        re_ok = bool(st_ and st_["n"] >= RE_N and st_["avg_R"] >= RE_AVG and st_["t"] >= RE_T)
        exits["reentry"] = {"exit": pe, "n": len(rr), "avg_R": st_["avg_R"] if st_ else None, "wins": st_["wins"] if st_ else 0,
                            "t": st_["t"] if st_ else None, "proven": re_ok, "use": re_ok and proven and pe == best,
                            "rule": {"min_n": RE_N, "min_avg_R": RE_AVG, "min_t": RE_T}}
        exits["use_kind"] = EXIT_KIND.get(best) if proven else None
    allr = [s["R"] for d in runs for s in d["signals"]]
    recent = runs[-20:]
    c = ctxs[-1] if ctxs else {}
    nxt = {"prev_dir": None, "bar_mid": c.get("bar_mid"), "risk_mid": c.get("risk_mid"), "handoff": handoff_now}
    if runs and runs[-1].get("bars"):
        D = [b for b in runs[-1]["bars"] if b]
        if D:
            nxt["prev_dir"] = "up" if D[-1]["c"] >= D[0]["o"] else "down"
        allb = [b["h"] - b["l"] for d in runs for b in (d.get("bars") or []) if b]
        if len(allb) >= 50:
            nxt["bar_mid"] = round(statistics.median(allb), 3)
    rk = [abs(s["entry"] - s["stop"]) for d in runs for s in d["signals"] if s.get("stop") is not None]
    if len(rk) >= 10:
        nxt["risk_mid"] = round(statistics.median(rk), 3)
    keep = ("id", "label", "cond", "verdict", "n", "avg_R", "wins")
    shared = [dict({k: x[k] for k in keep}, src="crew") for x in balanced(crew_rules, 3)]
    return {"rules": [{k: x[k] for k in keep} for x in balanced(rules)] + shared,
            "crew": {"signals": len(others), "lessons": len(shared), "handoff": handoff_now},
            "test": t, "width_mid": round(wmid, 4) if wmid is not None else None, "early_bars": EARLY_BARS,
            "min_n": MIN_N, "memory": len(mem2), "recent": reviews[-5:][::-1],
            "half_life": HALF_LIFE, "facts": len(FACTS), "rules_checked": len(RULES), "ctx": nxt, "exits": exits,
            "card": card(allr), "card_recent": card([s["R"] for d in recent for s in d["signals"]])}


def advice(lessons, sig, prev, hi, lo, day=None, bars=None):
    """The lessons that fit one signal today, and what the team does about them."""
    if not lessons:
        return None
    c = dict(lessons.get("ctx") or {}, day=day, bars=bars)
    f = features(sig, prev, hi, lo, lessons.get("width_mid"), c)
    hit = [x for x in lessons["rules"] if match(f, x["cond"])]
    if not hit:
        return None
    ln, t = lean(hit), lessons["test"]
    if ln is None:
        return None
    act = ("skip" if t.get("helps") else "warn") if ln == "avoid" else ("back" if t.get("backs") else "favour")
    hit.sort(key=lambda x: (x["verdict"] != ln, -abs(weight(x))))  # the side it leans to first
    return {"act": act, "rules": [{k: x[k] for k in ("label", "verdict", "n", "avg_R")} for x in hit[:3]]}
