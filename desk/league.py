"""The Crew League: the five teams compete for the most money (practice money only).

A season is a calendar month (Berlin time). Every team starts it with a fresh purse of $2,500 and every trade
stakes $100, so a trade that ends at +2R earns $200. Equal stakes make the race fair: the Bitcoin team's real
practice trades are much smaller than the gold teams' (50% margin). The practice accounts are not touched.

Tokyo, London, New York and Weekend are scored on their own finished signals. Research plays one idea a day: the
untested-in-the-field idea with the best check in today's study, on that gold team's session (desk/research.py
`field`). It is picked from past days only, before its session is known.

Besides the season title there is a weekly cup (Monday to Sunday) and a prize for the best agent of each kind:
Scout (share of trades won), Planner (money per trade), Oracle (how close the odds were, Brier score).
The league only keeps score: it never changes a signal, a stop, a target or a size.

Everything lives in the "league" block of page/trading.json; each run carries the last one on. December 2026
(desk/league_seed.json) is the warm-up before season 1. Standard library only.
"""
import datetime as dt
import json
import os
from zoneinfo import ZoneInfo

STAKE, PURSE = 100, 2500
TEAMS = ("Tokyo", "London", "New York", "Weekend", "Research")
CREW = {"Tokyo": "TOK", "London": "JAR", "New York": "VIS", "Weekend": "ZEN", "Research": "PHD"}
BLOCKS = (("asia", "Tokyo"), ("europe", "London"), ("newyork", "New York"), ("weekend", "Weekend"))
END = {"target": "T", "stop": "S"}
MIN_AGENT = 3    # trades before an agent can win its prize
MIN_TITLE = 5    # trades before a team can win the season
KEEP = 40        # days of trades kept: the season and the week that reaches back into the month before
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


def month_name(m):
    return dt.date.fromisoformat(m + "-01").strftime("%B %Y")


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


def rank(rows):
    """Teams by money. Same money: the one that needed fewer trades stands higher."""
    by = {t: [x for x in rows if x[0] == t] for t in TEAMS}
    return sorted(TEAMS, key=lambda t: (-cash(by[t]), len(by[t]), TEAMS.index(t))), by


def first(rows, least=1):
    """The one team clearly in front, or None. A team that has not traded cannot lead."""
    order, by = rank([x for x in rows])
    a = [t for t in order if len(by[t]) >= least]
    if not a or len(a) > 1 and cash(by[a[0]]) == cash(by[a[1]]):
        return None
    return a[0]


def _row(t, rows, log, place):
    mine = sorted((x for x in rows if x[0] == t), key=lambda x: (x[1], x[2]))
    form = ["W" if x[4] > .05 else "L" if x[4] < -.05 else "D" for x in mine]
    run = 0
    for f in reversed(form):
        if f == "D" or run and (f == "W") != (run > 0):
            break
        run += 1 if f == "W" else -1
    days = {}
    for x in mine:
        days[x[1]] = days.get(x[1], 0) + round(x[4] * STAKE)
    return {"team": t, "agents": CREW[t], "money": cash(mine), "purse": PURSE + cash(mine), "n": len(mine), "won": form.count("W"),
            "form": "".join(form[-5:]), "run": run, "days": days, "place": place}


def awards(rows):
    """The best Scout, Planner and Oracle of the four trading teams."""
    out = []
    for i, (job, unit) in enumerate((("Scout", "won"), ("Planner", "a trade"), ("Oracle", "odds score"))):
        best = None
        for t in TEAMS[:4]:
            m = [x for x in rows if x[0] == t and (i < 2 or x[6] is not None)]
            if len(m) < MIN_AGENT:
                continue
            v = (sum(x[4] > .05 for x in m) / len(m) * 100 if i == 0 else cash(m) / len(m) if i == 1
                 else 100 * (1 - sum((x[6] - (x[5] == "T")) ** 2 for x in m) / len(m)))
            if best is None or v > best[0]:
                best = (v, t, len(m))
        out.append({"job": job, "agent": CREW[best[1]][i] if best else None, "team": best[1] if best else None,
                    "value": round(best[0]) if best else None, "unit": unit, "n": best[2] if best else 0})
    return out


def update(prev, blocks, now, research=None):
    """The league block for page/trading.json. prev: the last one; blocks: [(team, session block)];
    research: {"picks": [...], "signals": [(pick, [signals])]} from desk/research.py."""
    at = dt.datetime.fromtimestamp(now, ZoneInfo("Europe/Berlin"))
    stamp, today = at.isoformat(timespec="minutes"), at.date().isoformat()
    month, week = today[:7], monday(today)
    p = prev if isinstance(prev, dict) and isinstance(prev.get("log"), list) else None
    fresh = p is None
    if fresh:
        p = {"log": seed(), "season": None, "week": {"start": week}, "cups": [], "titles": [], "events": []}
        d = [x for x in p["log"] if x[1] < month + "-01"]
        p["warmup"] = {"name": month_name("2026-12"), "money": {t: cash([x for x in d if x[0] == t]) for t in TEAMS[:4]}}
    log, preds, ev = [list(x) for x in p["log"]], dict(p.get("preds") or {}), list(p.get("events") or [])
    cups, titles = list(p.get("cups") or []), list(p.get("titles") or [])
    was = p.get("leader")
    say = lambda kind, team, text: ev.append({"at": stamp, "kind": kind, "team": team, "text": text})
    _take(log, preds, blocks)
    for pick, sig in (research or {}).get("signals") or []:
        _take(log, preds, [("Research", {"day": pick["day"], "signals": sig})])
    old = p.get("season") or {}
    if old.get("month") and old["month"] != month:  # the month is over: crown the champion, everybody starts again
        rows = [x for x in log if x[1][:7] == old["month"]]
        c = first(rows, MIN_TITLE)
        titles.append({"season": old["n"], "month": old["month"], "team": c, "money": cash([x for x in rows if x[0] == c]),
                       "table": [[t, cash([x for x in rows if x[0] == t])] for t in rank(rows)[0]]})
        say("title", c, f"{c} is the champion of season {old['n']} with {money(titles[-1]['money'])}." if c else f"Season {old['n']} ends without a champion.")
        was = None
    n = old.get("n", 0) + (1 if old.get("month") != month else 0)
    if old.get("month") != month:
        say("start", None, f"Season {n} starts: {month_name(month)}. Five teams, ${PURSE:,} each.")
    wk = p.get("week") or {}
    if wk.get("start") and wk["start"] != week:
        end = (dt.date.fromisoformat(wk["start"]) + dt.timedelta(6)).isoformat()
        rows = [x for x in log if wk["start"] <= x[1] <= end]
        c = first(rows)
        m = cash([x for x in rows if x[0] == c])
        if c and m > 0:
            cups.append({"week": wk["start"], "team": c, "money": m})
            say("cup", c, f"{c} wins the weekly cup with {money(m)}.")
        elif rows:
            say("nocup", None, "No team earned money this week, so the weekly cup stays in the cabinet.")
    rows = [x for x in log if x[1][:7] == month]
    wrows = [x for x in log if week <= x[1] <= (dt.date.fromisoformat(week) + dt.timedelta(6)).isoformat()]
    order, _ = rank(rows)
    before, _ = rank([x for x in rows if x[1] < today])
    lead = first(rows)
    if lead and lead != was:
        m = cash([x for x in rows if x[0] == lead])
        say("lead", lead, f"{lead} takes the lead{' from ' + was if was else ''} with {money(m)}.")
    T = [dict(_row(t, rows, log, i + 1), before=before.index(t) + 1, week=cash([x for x in wrows if x[0] == t]),
              week_n=sum(x[0] == t for x in wrows), cups=sum(c["team"] == t for c in cups), titles=sum(c["team"] == t for c in titles))
         for i, t in enumerate(order)]
    had = {x["team"]: x.get("run", 0) for x in p.get("teams") or []}
    for x in T:
        if x["run"] >= 3 and x["run"] > had.get(x["team"], 0):
            say("streak", x["team"], f"{x['team']} has won {x['run']} in a row.")
    last = (dt.date.fromisoformat(month + "-28") + dt.timedelta(4)).replace(day=1) - dt.timedelta(1)
    cut = min(month + "-01", week, (at.date() - dt.timedelta(KEEP)).isoformat())
    log = sorted((x for x in log if x[1] >= cut), key=lambda x: (x[1], TEAMS.index(x[0]), x[2]))
    keys = {f"{x[0]}|{x[1]}" for x in log} | {f"{name}|{(s or {}).get('day')}" for name, s in blocks}
    return {"updated": stamp, "stake": STAKE, "purse": PURSE, "season": {"n": n, "month": month, "name": month_name(month), "end": last.isoformat(),
            "left": (last - at.date()).days}, "teams": T, "leader": lead, "week": {"start": week, "leader": first(wrows)},
            "awards": awards(rows), "cups": cups[-60:], "titles": titles, "events": ev[-20:], "warmup": p.get("warmup"),
            "picks": (research or {}).get("picks") or p.get("picks") or [], "log": log,
            "preds": {k: v for k, v in preds.items() if k.rsplit("|", 1)[0] in keys}}


def line(b):
    """One line for the run's output."""
    return " · ".join(f"{x['place']} {x['team']} {money(x['money']) if x['money'] else '$0'}" for x in (b or {}).get("teams") or [])
