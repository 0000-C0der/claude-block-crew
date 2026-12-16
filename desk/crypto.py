"""The Weekend team (practice only): Bitcoin while gold is shut.

Agents  Z scout · E planner · N oracle
Market  Bitcoin (BTC-USD, Yahoo 5-minute bars), open 24/7, so the only big market trading on Saturdays and Sundays.
Session 08:00-08:15 UTC range · entries until 20:00 UTC · flat 21:00 UTC, on Saturdays and Sundays.
        The team learns from every day of the last ~60 (Bitcoin trades daily, so weekdays are good practice data),
        but only trades at the weekend: weekdays belong to the gold teams.
Method  the same engine as the gold teams (desk/europe.py): opening-range rule, the lab's walk-forward method search,
        lessons v2 with exit tests, 10,000-replay odds. A backtest of the plain breakout on the last 60 days:
        +0.20R a trade over 121 signals (all days), +0.29R over 34 weekend signals, before costs.
Stop    at the far side of the range (see STOP_RULE), target 2R as the desk's settings say.
Sizing  a Bitcoin CFD in BTC, steps of 0.01 BTC; a retail crypto CFD needs 50% margin, so the size is the smaller of
        max loss / risk and what the budget's margin allows. The lab charges a $40 spread per BTC.

No broker, nothing is placed. Standard library only.
"""

import json
import math
import urllib.request

import europe as E


def _berlin(h, m):
    """A UTC clock time as the user's Berlin time today, e.g. "09:00 Berlin"."""
    import datetime
    import zoneinfo
    now = datetime.datetime.now(datetime.timezone.utc).replace(hour=h, minute=m, second=0, microsecond=0)
    return now.astimezone(zoneinfo.ZoneInfo("Europe/Berlin")).strftime("%H:%M") + " Berlin"

MARGIN = 0.50       # retail crypto CFDs: 2:1
SPREAD = 40.0       # $ per BTC, a typical CFD spread


def fetch(sym="BTC-USD", rng="60d"):
    url = "https://query2.finance.yahoo.com/v8/finance/chart/%s?interval=5m&range=%s" % (sym, rng)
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


def size(entry, stop, st):
    risk = abs(entry - stop)
    by_loss = st["max_loss"] / risk if risk > 0 else 0
    by_margin = st["budget"] / (entry * MARGIN) if entry > 0 else 0
    units = math.floor(min(by_loss, by_margin) * 100 + 1e-9) / 100.0
    reasons = []
    if units < 0.01:
        reasons.append("the stop is too wide for the max loss" if by_loss < by_margin else "the margin is over the budget")
    value = units * entry
    return {"shares": "%.2f BTC" % units, "lots": units, "oz": units, "units": "BTC", "value": E.r2(value),
            "margin": E.r2(value * MARGIN), "max_loss": E.r2(units * risk),
            "capped": by_margin < by_loss, "verdict": "FAIL" if reasons else "PASS", "reasons": reasons}


WEEKEND = E._sess("Weekend", "UTC", (8, 0), (20, 0), (21, 0))   # entries until 21:00 Berlin, flat 22:00 Berlin (winter)
WEEKEND.update(all_days=True, weekend_only=True, crew=(), order=0, asset="Bitcoin", fetch=fetch, size=size,
               spread=SPREAD, source="Bitcoin BTC-USD, Yahoo 5-minute bars, a few minutes behind")


STOP_RULE = "or-low"  # Bitcoin's ranges are tight next to its spread: a stop at the far side of the range keeps the
                     # edge after costs (60-day test, $40 spread: +0.16R a trade vs -0.14R with the stop at the midpoint)


def weekend(st, now_utc=None, bars=None):
    return E.session_desk(WEEKEND, dict(st, stop_rule=STOP_RULE), now_utc, bars)


def block(st, now_utc=None):
    """The Weekend team's block for page/trading.json: the session desk plus a chart and the watched coins."""
    try:
        bars = fetch()
    except Exception as e:
        return {"status": "error", "reason": str(e)[:120]}
    out = {"team": "Weekend", "agents": "ZEN", "sym": "BTCUSD", "name": "Bitcoin",
           "price": E.r2(bars[-1][4]) if bars else None, "price_time": (bars[-1][0] + 300) if bars else None,
           "candles": [[t, E.r2(o), E.r2(h), E.r2(l), E.r2(c)] for t, o, h, l, c in bars[-96:]],
           "session": weekend(st, now_utc, bars)}
    watch = []
    for sym, name in (("BTC-USD", "Bitcoin"), ("ETH-USD", "Ether")):
        try:
            b = bars if sym == "BTC-USD" else fetch(sym, "5d")
            day = [x for x in b if x[0] >= b[-1][0] - 86400]
            watch.append({"sym": sym, "name": name, "price": E.r2(b[-1][4]),
                          "pct": round((b[-1][4] / day[0][1] - 1) * 100, 2) if day else None})
        except Exception:
            pass
    out["watch"] = watch
    return out


def crew_lines(b):
    """Short lines for the Weekend agents Z (scout), E (planner), N (oracle), like the gold crew's."""
    U = lambda x: "–" if x is None else f"${x:,.2f}"
    s = (b or {}).get("session") or {}
    sig = s.get("signals") or []
    st = s.get("status")
    if not s or st == "error":
        r = (b or {}).get("reason") or s.get("reason") or "no Bitcoin data"
        return {"Z": "Bitcoin data error: " + r, "E": "no plan", "N": "no odds"}
    if st == "no-data":
        nxt = "Saturday " + _berlin(8, 0)
        return {"Z": f"Bitcoin {U(b.get('price'))} · weekdays belong to gold · next range {nxt}",
                "E": "no plan until the weekend", "N": _past(s)}
    res = lambda x: f"#{x['n']} {'sell' if x['side'] == 'short' else 'buy'} " + (
        {"target": "TP hit", "stop": "SL hit", "close": "closed"}.get(x.get("outcome"), "in the trade") + (f" ({x['R']:+g}R)" if x.get("outcome") else ""))
    t = s.get("trade")
    if t:
        z = f"{'sell' if t['side'] == 'short' else 'buy'} at {U(t['entry'])} · in the trade"
        e = f"{'sell' if t['side'] == 'short' else 'buy'} {U(t['entry'])} · stop {U(t['stop'])} · target {U(t['target'])} · {t['shares']}"
        o = s.get("outcome") or {}
        n = f"{'sell' if t['side'] == 'short' else 'buy'}: TP first {round((o.get('p_target') or 0) * 100)}%" if o.get("p_target") is not None else _past(s)
        return {"Z": z, "E": e, "N": n}
    if sig:
        return {"Z": res(sig[-1]), "E": "today: " + " · ".join(f"#{x['n']} {'sell' if x['side'] == 'short' else 'buy'} {x['R']:+g}R" for x in sig if x.get("outcome")), "N": _past(s)}
    rg = s.get("range") or {}
    if st == "waiting" and rg.get("high"):
        o, q = s.get("outcome") or {}, s.get("outcome_short") or {}
        n = (f"TP first: buy {round((o.get('p_target') or 0) * 100)}% · sell {round((q.get('p_target') or 0) * 100)}%"
             if o.get("p_target") is not None and q.get("p_target") is not None else _past(s))
        return {"Z": f"range {U(rg.get('low'))}–{U(rg.get('high'))} · watching both ways",
                "E": f"buy over {U(o.get('entry'))} · sell under {U(q.get('entry'))}" if o and q else "planning", "N": n}
    return {"Z": f"Bitcoin {U(b.get('price'))} · " + (s.get("reason") or "waiting for the " + _berlin(8, 0) + " range"), "E": "no plan yet", "N": _past(s)}


def _past(s):
    h = s.get("history") or {}
    if not h.get("triggered"):
        return "no odds yet"
    return f"past Bitcoin sessions: {h['target']}/{h['triggered']} hit TP, avg {h['avg_R']:+.2f}R"
