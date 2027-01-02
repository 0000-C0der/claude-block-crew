"""The Crew League: the four trading teams race to $10,000 profit, losses taken off (practice money only).

Tokyo, London, New York and Weekend are scored on their own finished signals. Every trade stakes $100, so a trade
that ends at +2R earns $200: equal stakes, because the Bitcoin team's real practice trades are much smaller than
the gold teams' (50% margin). The first team whose profits minus losses reach $10,000 wins the round; the next round
starts from zero the day after. The research team does not compete: it finds, tests and teaches (desk/research.py).
The best agent of each kind is named along the way: Scout (share of trades won), Planner (money per trade) and
Oracle (how close the odds were, Brier score). The league only keeps score: it never changes a signal, a stop, a
target or a size.

Everything lives in the "league" block of page/trading.json; each run carries the last one on. Trades older than
KEEP days are folded into `base` (totals) and `hist` (each day's standings, for the chart), so the block stays small.
December 2026 (desk/league_seed.json) is the warm-up. Standard library only.
"""
import datetime as dt
import json
import os
from zoneinfo import ZoneInfo

STAKE, GOAL = 100, 10000
TEAMS = ("Tokyo", "London", "New York", "Weekend")
CREW = {"Tokyo": "TOK", "London": "JAR", "New York": "VIS", "Weekend": "ZEN"}
BLOCKS = (("asia", "Tokyo"), ("europe", "London"), ("newyork", "New York"), ("weekend", "Weekend"))
START = "2027-01-01"  # round 1
END = {"target": "T", "stop": "S"}
MIN_AGENT = 3    # trades before an agent can be the best of its kind
KEEP = 40        # days of single trades kept
POINTS = 150     # most days kept for the chart; older ones are thinned out
# a log row: [team, day, number in the session, B/S, R, T target | S stop | C closed, the Oracle's odds of the target or null]


def seed():
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "league_seed.json")) as f:
        return json.load(f)


def cash(rows):
    return round(sum(x[4] for x in rows) * STAKE)


def money(n):
    return ("+" if n > 0 else "−" if n < 0 else "") + f"${abs(n):,}"


def monday(day):
    d = dt.date.fromisoformat(day)
    return (d - dt.timedelta(d.weekday())).isoformat()


def _take(log, preds, blocks):
    """Put the finished signals of each session's block into the log; a later run may correct the same day."""
    for name, s in blocks:
        day = (s or {}).get("day")
        if not day:
            continue
        t, p = s.get("trade"), (s.get("outcome") or {}).get("p_target")
        if t and p is not None:
            preds.setdefault(f"{name}|{day}|{t.get('n')}", p)
        new = [[name, day, x.get("n") or 1, "S" if x.get("side") == "short" else "B", round((x.get("R") or 0) + 0.0, 2),
                END.get(x["outcome"], "C"), preds.get(f"{name}|{day}|{x.get('n')}")]
               for x in s.get("signals") or [] if x.get("outcome")]
        if new:
            log[:] = [x for x in log if (x[0], x[1]) != (name, day)] + new


def _sum(rows, base=None):
    """{team: [money, trades, won]}, on top of the folded totals."""
    out = {}
    for t in TEAMS:
        b, m = (base or {}).get(t) or [0, 0, 0], [x for x in rows if x[0] == t]
        out[t] = [b[0] + cash(m), b[1] + len(m), b[2] + sum(x[4] > .05 for x in m)]
    return out


def rank(tot):
    """Teams by money. Same money: the one that needed fewer trades stands higher."""
    return sorted(TEAMS, key=lambda t: (-tot[t][0], tot[t][1], TEAMS.index(t)))


def first(tot):
    """The one team clearly in front, or None. A team that has not traded cannot lead, and a loss does not lead
    over a team still at zero."""
    a = rank(tot)
    return a[0] if tot[a[0]][1] and tot[a[0]][0] > tot[a[1]][0] else None


def _form(rows, t):
    mine = sorted((x for x in rows if x[0] == t), key=lambda x: (x[1], x[2]))
    form = ["W" if x[4] > .05 else "L" if x[4] < -.05 else "D" for x in mine]
    run = 0
    for f in reversed(form):
        if f == "D" or run and (f == "W") != (run > 0):
            break
        run += 1 if f == "W" else -1
    return "".join(form[-5:]), run


def awards(rows):
    """The best Scout, Planner and Oracle of the last KEEP days in this round."""
    out = []
    for i, job in enumerate(("Scout", "Planner", "Oracle")):
        best = None
        for t in TEAMS:
            m = [x for x in rows if x[0] == t and (i < 2 or x[6] is not None)]
            if len(m) < MIN_AGENT:
                continue
            v = (sum(x[4] > .05 for x in m) / len(m) * 100 if i == 0 else cash(m) / len(m) if i == 1
                 else 100 * (1 - sum((x[6] - (x[5] == "T")) ** 2 for x in m) / len(m)))
            if best is None or v > best[0]:
                best = (v, t, len(m))
        out.append({"job": job, "agent": CREW[best[1]][i] if best else None, "team": best[1] if best else None,
                    "value": round(best[0]) if best else None, "n": best[2] if best else 0})
    return out


def _fold(log, base, hist, start, cut):
    """Move the round's trades from before `cut` into the totals and the daily standings."""
    old = sorted({x[1] for x in log if start <= x[1] < cut})
    for d in old:
        base = _sum([x for x in log if x[1] == d], base)
        hist.append([d] + [base[t][0] for t in TEAMS])
    while len(hist) > POINTS:
        hist = hist[:1] + hist[1:-60][::2] + hist[-60:]
    return [x for x in log if x[1] >= cut], base, hist


def update(prev, blocks, now):
    """The league block for page/trading.json. prev: the last one; blocks: [(team, session block)]."""
    at = dt.datetime.fromtimestamp(now, ZoneInfo("Europe/Berlin"))
    stamp, today = at.isoformat(timespec="minutes"), at.date().isoformat()
    p = prev if isinstance(prev, dict) and isinstance(prev.get("round"), dict) and isinstance(prev.get("log"), list) else None
    fresh = p is None
    if fresh:
        p = {"log": seed(), "round": {"n": 1, "start": START}, "events": []}
        d = _sum([x for x in p["log"] if x[1] < START])
        p["warmup"] = {"name": "December 2026", "money": {t: d[t][0] for t in TEAMS}}
    log, preds, ev = [list(x) for x in p["log"] if x[0] in TEAMS], dict(p.get("preds") or {}), list(p.get("events") or [])
    rd, base, hist, titles, was = dict(p["round"]), dict(p.get("base") or {}), list(p.get("hist") or []), list(p.get("titles") or []), p.get("leader")
    say = lambda kind, team, text: ev.append({"at": stamp, "kind": kind, "team": team, "text": text})
    if fresh:
        say("start", None, f"The race is on: the first team to make ${GOAL:,} profit wins.")
    _take(log, preds, blocks)
    rows = [x for x in log if x[1] >= rd["start"]]
    tot = _sum(rows, base)
    won = [t for t in rank(tot) if tot[t][0] >= GOAL]
    if won:  # somebody is there: crown the champion; the next round starts tomorrow
        c = won[0]
        days = (at.date() - dt.date.fromisoformat(rd["start"])).days + 1
        titles.append({"round": rd["n"], "start": rd["start"], "end": today, "team": c, "money": tot[c][0], "table": [[t, tot[t][0]] for t in rank(tot)]})
        say("title", c, f"{c} wins round {rd['n']} with {money(tot[c][0])} after {days} days.")
        rd = {"n": rd["n"] + 1, "start": (at.date() + dt.timedelta(1)).isoformat()}
        base, hist, rows, was = {}, [], [], None
        tot = _sum([])
        say("start", None, f"Round {rd['n']} starts tomorrow: everyone begins at zero again.")
    lead = first(tot)
    if lead and lead != was:
        say("lead", lead, f"{lead} takes the lead{' from ' + was if was else ''} with {money(tot[lead][0])}.")
    week = monday(today)
    wk = _sum([x for x in log if x[1] >= week])
    order, before = rank(tot), rank(_sum([x for x in rows if x[1] < today], base))
    had = {x["team"]: x for x in p.get("teams") or []}
    T = []
    for i, t in enumerate(order):
        form, run = _form(rows, t)
        m = tot[t][0]
        T.append({"team": t, "agents": CREW[t], "money": m, "n": tot[t][1], "won": tot[t][2], "form": form, "run": run, "place": i + 1,
                  "before": before.index(t) + 1, "week": wk[t][0], "week_n": wk[t][1], "titles": sum(c["team"] == t for c in titles)})
        o = had.get(t) or {}
        if run >= 3 and run > o.get("run", 0):
            say("streak", t, f"{t} has won {run} in a row.")
        for q in (2500, 5000, 7500):
            if m >= q > (o.get("best") or 0):
                say("mark", t, f"{t} passes ${q:,}: {q * 100 // GOAL} percent of the way.")
        T[-1]["best"] = max(m, o.get("best") or 0) if not won else 0
    cut = min(week, (at.date() - dt.timedelta(KEEP)).isoformat())
    aw = awards(rows)
    log, base, hist = _fold(log, base, hist, rd["start"], cut)
    log.sort(key=lambda x: (x[1], TEAMS.index(x[0]), x[2]))
    keys = {f"{x[0]}|{x[1]}" for x in log} | {f"{name}|{(s or {}).get('day')}" for name, s in blocks}
    return {"updated": stamp, "stake": STAKE, "goal": GOAL, "round": dict(rd, days=max(1, (at.date() - dt.date.fromisoformat(rd["start"])).days + 1)),
            "teams": T, "leader": lead, "week": {"start": week, "leader": first(wk)}, "awards": aw, "titles": titles[-20:], "events": ev[-20:],
            "warmup": p.get("warmup"), "order": list(TEAMS), "base": base, "hist": hist, "log": log,
            "preds": {k: v for k, v in preds.items() if k.rsplit("|", 1)[0] in keys}}


def line(b):
    """One line for the run's output."""
    return " · ".join(f"{x['place']} {x['team']} {money(x['money']) if x['money'] else '$0'}" for x in (b or {}).get("teams") or [])
