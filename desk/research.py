"""The research team (P H D): on weekdays it studies new ideas for the three gold teams (practice only).

P studies for Tokyo, H for London, D for New York. Each team already plays its own method (desk/lab.py);
the researchers try ideas on top of it that the method lab does not cover:

  trend    only trade in the direction the session before went (the hand-off)
  counter  only trade against that direction
  calm     skip days whose opening range is wider than usual (the median of the 30 days before)
  wild     only trade days whose opening range is wider than usual
  early    only take signals in the first half of the entry window
  htf      only trade the side of the newest 1h/4h FVG/iFVG zone (made or flipped) before the open:
           the bias from the user's TradingView FVG/iFVG zones (desk/zones.py)

Every idea is replayed on the team's past days and compared with the team's plain method, after the
spread. The days are split in two: the earlier half to find what helps, the later half to check it on
days the idea was not picked on. An idea is handed to the team only if, on the later half, it has at
least MIN_TRADES trades, beats the plain method by MIN_GAIN R a trade, makes at least MIN_AVG R a trade
with t at least MIN_T, and also helped on the earlier half. With 15 tries a day some will look good
by luck; these bars are there so that luck alone rarely passes. At most one idea per team.

The study runs once per weekday, on the first desk run of the day (the result is kept in
page/trading.json and reused for the rest of the day, so a team's rules do not change mid-session).
On Saturdays and Sundays the team rests and the last study stays in place. None of this predicts
the future. Standard library only.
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
AGENTS = {"Tokyo": "P", "London": "H", "New York": "D"}


def _width(D, orb):
    return max(b["h"] for b in D[:orb]) - min(b["l"] for b in D[:orb])


def adjust(study, D, day, S, m, dirs, order, past_d):
    """How a study changes one session: (S, m, skip reason or None)."""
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


def run(st, bars, now, prev=None):
    """The research block for page/trading.json. `prev`: the last published one (reused the same day
    and on weekends)."""
    import europe as E
    from spot import holiday
    utc = datetime.datetime.fromtimestamp(now, datetime.timezone.utc)
    day = utc.date().isoformat()
    if utc.weekday() > 4 or holiday(utc.date()):
        keep = dict(prev or {}, status="resting")
        keep["reason"] = "the research team works Monday to Friday" if utc.weekday() > 4 else "market holiday"
        return keep
    if prev and prev.get("day") == day and prev.get("status") == "done" and prev.get("source") == E.SOURCE["name"]:
        return prev
    teams = [study_team(E, S, st, now, bars) for S in (E.TOKYO, E.LONDON, E.NEW_YORK)]
    tried = sum(len(t["studies"]) for t in teams)
    return {"day": day, "status": "done", "team": "Research", "agents": "PHD", "tried": tried,
            "adopted": {t["team"]: t["adopted"] for t in teams if t["adopted"]},
            "teams": teams, "rule": {"min_trades": MIN_TRADES, "min_gain_R": MIN_GAIN, "min_avg_R": MIN_AVG, "min_t": MIN_T},
            "studied_at": utc.isoformat(timespec="seconds"), "source": E.SOURCE["name"]}


def pick(rb):
    """The idea the research team itself plays in the league today (desk/league.py): the best check in today's
    study among the ideas that were not handed over. None on a day without a study."""
    if not rb or rb.get("status") != "done":
        return None
    c = [(x["check"]["avg_R"], t["team"], x) for t in rb.get("teams") or [] for x in t["studies"]
         if not x.get("adopted") and x["check"]["n"] >= MIN_TRADES]
    if not c:
        return None
    avg, team, x = max(c, key=lambda v: v[0])
    return {"day": rb["day"], "team": team, "agent": AGENTS[team], "study": x["id"], "label": x["label"], "past_avg_R": avg}


def field(st, bars, now, p, rules=None):
    """The finished signals of a pick on its own day: the gold team's rule of that day with the idea on top."""
    import europe as E
    S = {"Tokyo": E.TOKYO, "London": E.LONDON, "New York": E.NEW_YORK}[p["team"]]
    T, dirs = E._team(S, st, now, bars), {}
    for X in (E.TOKYO, E.LONDON, E.NEW_YORK):
        dirs.update(E._team(X, st, now, bars)["dirs"])
    D = T["days"].get(p["day"]) or []
    n = next((i for i, b in enumerate(D) if b is None), len(D))
    rules = rules or {}
    m = dict(rules.get("m") or T["m"])
    if n < m.get("range", E.OR_BARS):
        return []
    D = E.filled(D, n)
    past = [(d, f) for d, f in T["past_d"] if d < p["day"]]
    S2, m2, skip = adjust(p["study"], D, p["day"], S, m, dirs, E.ORDER.get(S["name"], 0), past)
    if skip:
        return []
    if rules.get("be"):
        st = dict(st, be=rules["be"], be_kind=rules.get("kind") or "entry", rebreak=bool(rules.get("re")))
    r = E.run_rule(D, st, S2, m=m2)
    return [{"n": x["n"], "side": x["side"], "R": x["R"], "outcome": x["status"]} for x in r["signals"]]


def crew_lines(rb):
    """One line per researcher for the app."""
    if not rb:
        return {"P": "no study yet", "H": "no study yet", "D": "no study yet"}
    out = {}
    by = {t["team"]: t for t in rb.get("teams") or []}
    for name, k in AGENTS.items():
        t = by.get(name)
        if not t:
            out[k] = "no study yet"
            continue
        a = t.get("adopted")
        pr = [x for x in t["studies"] if x["verdict"] == "promising"]
        line = "%s: tested %d ideas · " % (name, len(t["studies"]))
        if a:
            line += "handed over: " + STUDIES[a]
        elif pr:
            line += "promising, not proven: " + pr[0]["label"]
        else:
            line += "none beat the plain method"
        if rb.get("status") == "resting":
            line += " · resting today (market holiday)" if rb.get("reason") == "market holiday" else " · resting until Monday"
        out[k] = line
    return out
