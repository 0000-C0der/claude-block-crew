"""The research team (P H D): it finds, learns, tests and teaches (practice only). It does not trade or compete.

Research hour: every day 06:00-07:00 Berlin time (desk/study.py). P studies for Tokyo and the Weekend team, H for
London, D for New York. A lesson is one or two filters, and maybe another target, stop or number of trades, on top
of the method the team already plays (desk/lab.py):

  trend    only trade in the direction the session before went (the hand-off)
  counter  only trade against that direction
  calm     skip days whose opening range is wider than usual (the median of the 30 days before)
  wild     only trade days whose opening range is wider than usual
  early    only take signals in the first half of the entry window
  htf      only trade the side of the newest 1h/4h FVG/iFVG zone (made or flipped) before the open:
           the bias from the user's TradingView FVG/iFVG zones (desk/zones.py; gold only)
  t1 t1.5 t2 t3   the target in multiples of the risk
  mid far         the stop at the middle or at the far side of the range
  one             only the first signal of a session

A study id joins them with "+", for example "calm+early+t1.5". How a lesson has to prove itself is written down in
desk/study.py. A team starts a lesson at its next session's open, never in the middle of one, and keeps it until a
later research hour drops or replaces it. If a research hour fails, the next desk run after 07:10 makes the short
study below (`quick`): the six single filters on the later half of the past days. None of this predicts the future.
Standard library only.
"""

import datetime
import statistics

import lab

STUDIES = {
    "trend": "only trades in the direction of the session before",
    "counter": "only trades against the direction of the session before",
    "calm": "skips days with a wider opening range than usual",
    "wild": "only trades days with a wider opening range than usual",
    "early": "only takes signals in the first half of the entry window",
    "htf": "only trades the side of the newest 1h/4h FVG/iFVG zone (your TradingView zones)",
}
MIN_TRADES = 12
MIN_GAIN = 0.10
MIN_AVG = 0.05
MIN_T = 1.65
AGENTS = {"Tokyo": "P", "London": "H", "New York": "D", "Weekend": "P"}
RULES = {"t1": ("target_r", 1.0, "target 1R"), "t1.5": ("target_r", 1.5, "target 1.5R"), "t2": ("target_r", 2.0, "target 2R"), "t3": ("target_r", 3.0, "target 3R"),
         "mid": ("stop_rule", "or-mid", "stop at the middle of the range"), "far": ("stop_rule", "or-low", "stop at the far side of the range"),
         "one": ("max", 1, "only the first signal of a session")}


def label(study):
    """A lesson in words."""
    return ", ".join(STUDIES[x] if x in STUDIES else RULES[x][2] for x in str(study).split("+") if x in STUDIES or x in RULES) or str(study)


def _width(D, orb):
    return max(b["h"] for b in D[:orb]) - min(b["l"] for b in D[:orb])


def adjust(study, D, day, S, m, dirs, order, past_d):
    """How a study changes one session: (S, m, skip reason or None)."""
    for part in str(study).split("+"):
        if part in RULES:
            if m.get("mode") in ("breakout", "fade"):
                m = dict(m, **{RULES[part][0]: RULES[part][1]})
            continue
        S, m, skip = _filter(part, D, day, S, m, dirs, order, past_d)
        if skip:
            return S, m, skip
    return S, m, None


def _filter(study, D, day, S, m, dirs, order, past_d):
    import europe as E
    orb = m.get("range", E.OR_BARS)
    if study in ("trend", "counter"):
        if m.get("mode") not in ("breakout", "fade"):
            return S, m, None
        d = E.handoff(dirs, day, order)
        if d is None:
            return S, m, None
        up = (d == "up") == (study == "trend")
        side = "long" if up else "short"
        if m.get("sides", "both") not in ("both", side):
            return S, m, "the research filter and the method want opposite sides today"
        return S, dict(m, sides=side), None
    if study in ("calm", "wild"):
        ws = [_width(f, orb) for d, f in past_d if d < day][-30:]
        if len(ws) < 10 or len(D) < orb:
            return S, m, None
        wide = _width(D, orb) > statistics.median(ws)
        if wide == (study == "calm"):
            return S, m, "today's opening range is %s than usual" % ("wider" if wide else "narrower")
        return S, m, None
    if study == "htf":
        import zones
        Z = zones.get(S)
        d = Z.bias(D[0]["t"]) if Z and D else None
        if d is None:
            return S, m, None
        side = "long" if d == "up" else "short"
        if m.get("sides", "both") not in ("both", side):
            return S, m, "the zones and the method want opposite sides today"
        return S, dict(m, sides=side), None
    if study == "early":
        return dict(S, entry_until=orb + max(1, (S["entry_until"] - orb) // 2)), m, None
    return S, m, None


def _day_R(E, st, S, m, D, sp):
    r = E.run_rule(D, st, S, m=m)
    return [lab.net(x, sp) for x in r["signals"]]


def study_team(E, S, st, now, bars):
    T = E._team(S, st, now, bars)
    m, past_d = T["m"], T["past_d"]
    dirs = {}
    for X in (E.TOKYO, E.LONDON, E.NEW_YORK):
        dirs.update(E._team(X, st, now, bars)["dirs"])
    order = E.ORDER.get(S["name"], 0)
    sp = S.get("spread", lab.SPREAD)
    base = [_day_R(E, st, S, m, D, sp) for d, D in past_d]
    half = len(past_d) // 2
    flat = lambda rows: [x for day in rows for x in day]
    b1, b2 = lab.stats(flat(base[:half])), lab.stats(flat(base[half:]))
    out = []
    for sid, text in STUDIES.items():
        rows = []
        for d, D in past_d:
            S2, m2, skip = adjust(sid, D, d, S, m, dirs, order, past_d)
            rows.append([] if skip else _day_R(E, st, S2, m2, D, sp))
        s1, s2 = lab.stats(flat(rows[:half])), lab.stats(flat(rows[half:]))
        gain = (s2["avg_R"] - b2["avg_R"]) if s2["n"] and b2["n"] else None
        if s2["n"] < MIN_TRADES:
            verdict = "too few trades"
        elif (gain is not None and gain >= MIN_GAIN and s2["avg_R"] >= MIN_AVG and s2["t"] >= MIN_T
              and s1["n"] and b1["n"] and s1["avg_R"] > b1["avg_R"]):
            verdict = "passed"
        elif gain is not None and gain > 0:
            verdict = "promising"
        else:
            verdict = "rejected"
        out.append({"id": sid, "label": text, "verdict": verdict, "check": s2, "find": s1,
                    "gain_R": round(gain, 3) if gain is not None else None})
    passed = [x for x in out if x["verdict"] == "passed"]
    best = max(passed, key=lambda x: x["check"]["avg_R"]) if passed else None
    for x in out:
        x["adopted"] = x is best
    return {"team": S["name"], "agent": AGENTS[S["name"]], "days": len(past_d), "method": lab.label(m),
            "plain": {"find": b1, "check": b2}, "studies": out, "adopted": best["id"] if best else None}


def hand_over(prev, teams, at):
    """Who plays which lesson from when: the last three hand-overs of each team, newest last. A session uses the
    newest one from before its open, so a new lesson never changes a session that is already running."""
    old = {k: list(v) for k, v in ((prev or {}).get("handed") or {}).items()}
    for t in teams:
        L = old.setdefault(t["team"], [])
        if (L[-1]["id"] if L else None) != t["adopted"]:
            L.append({"id": t["adopted"], "at": at})
        old[t["team"]] = L[-3:]
    return old


def run(st, bars, now, prev=None):
    """The research block for page/trading.json. The research hour (desk/study.py) writes it; here it is only carried
    on, except when the hour gave nothing today: then the short study runs."""
    import europe as E
    from zoneinfo import ZoneInfo
    b = datetime.datetime.fromtimestamp(now, ZoneInfo("Europe/Berlin"))
    day = b.date().isoformat()
    if prev and "handed" in prev and (prev.get("day") == day or b.hour * 60 + b.minute < 430):
        return prev
    teams = [study_team(E, S, st, now, bars) for S in (E.TOKYO, E.LONDON, E.NEW_YORK)]
    return {"day": day, "status": "done", "kind": "quick", "team": "Research", "agents": "PHD", "tried": sum(len(t["studies"]) for t in teams),
            "adopted": {t["team"]: t["adopted"] for t in teams if t["adopted"]}, "handed": hand_over(prev, teams, now),
            "teams": teams, "rule": {"min_trades": MIN_TRADES, "min_gain_R": MIN_GAIN, "min_avg_R": MIN_AVG, "min_t": MIN_T},
            "studied_at": datetime.datetime.fromtimestamp(now, datetime.timezone.utc).isoformat(timespec="seconds"), "source": E.SOURCE["name"]}


def crew_lines(rb):
    """One line per researcher for the app."""
    out = {"P": [], "H": [], "D": []}
    for t in (rb or {}).get("teams") or []:
        a, pr = t.get("adopted"), [x for x in t["studies"] if x["verdict"] == "promising"]
        out[AGENTS[t["team"]]].append("%s: tested %d ideas · " % (t["team"], t.get("tried") or len(t["studies"])) + (
            "teaches: " + label(a) if a else "promising, not proven: " + pr[0]["label"] if pr else "none good enough to teach"))
    return {k: " | ".join(v) or "no study yet" for k, v in out.items()}
