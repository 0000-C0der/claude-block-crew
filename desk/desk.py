#!/usr/bin/env python3
"""Crew Command trading desk (practice only).

Runs the vendored day-trader tools and writes page/trading.json for the
Crew Command page. Each agent owns one asset (desk/settings.json "agents"):

  All nine trade the Gold CFD (XAU/USD), in three teams of three:
    London    J scout · A planner · R oracle   (desk/europe.py: range 08:00-08:15
              London on 5-minute gold futures bars, entries until 12:00, flat 14:15)
    New York  V scout · I planner · S oracle   (desk/europe.py: range 9:30-9:45
              New York, same bars, entries until 15:30, flat 15:55)
    Tokyo     T scout · O planner · K oracle   (range 09:00-09:15 Tokyo,
              entries until 14:00, flat 15:00)
  All teams trade both ways: a close above the range is a buy, a close below
  it a sell. The vendored tools still read GLD for the market clock and news.
  Scout: breakout and headlines. Planner: entry, stop, target, size. Oracle:
  10,000 replays of the plan plus the rule on past sessions.

Settings the user gives the agents live in desk/settings.json. Nothing here
talks to a broker or places anything. Standard library only.

    python3 desk/desk.py
    python3 desk/desk.py --now "2026-12-04 11:30"     # replay a past moment
"""

import argparse
import datetime
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves the script's folder out
from europe import DAY_LOCK, LON, RESEARCH, POOLS, asia, europe, fetch_bars, newyork  # noqa: E402
import crypto  # noqa: E402
import league  # noqa: E402
import research  # noqa: E402
import spot  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TOOLS = os.path.join(ROOT, "vendor", "day-trader-skill")
SETTINGS = os.path.join(HERE, "settings.json")
AGENTS = ("J", "A", "R", "V", "I", "S", "T", "O", "K")
# three gold teams of three, one per session of the gold CFD day: Tokyo, London, New York
TEAMS = {"J": "London", "A": "London", "R": "London", "V": "New York", "I": "New York", "S": "New York",
         "T": "Tokyo", "O": "Tokyo", "K": "Tokyo"}
ROLES = {"J": "scout", "A": "planner", "R": "oracle", "V": "scout", "I": "planner", "S": "oracle",
         "T": "scout", "O": "planner", "K": "oracle"}
SESSION_KEY = {"London": "europe", "New York": "newyork", "Tokyo": "asia"}
DEFAULTS = {"agents": {k: "GLD" for k in AGENTS},
            "target_r": 2.0, "stop_rule": "or-mid", "max_loss": 50, "budget": 5000}
NAMES = {"GLD": "Gold CFD", "AAPL": "Apple", "UUP": "US Dollar", "SPY": "S&P 500", "QQQ": "Nasdaq 100",
         "SLV": "Silver", "USO": "Oil", "MSFT": "Microsoft", "NVDA": "Nvidia", "TSLA": "Tesla",
         "AMZN": "Amazon", "GOOGL": "Google", "META": "Meta", "FXE": "Euro"}
RULES = {
    "cash_buffer_pct": 10, "max_position_pct": 75, "max_order_usd": 4000, "min_order_usd": 5,
    "max_daily_loss_usd": 150, "max_trades_per_day": 3, "max_orders_per_day": 10,
    "min_reward_risk": 1.0, "require_stop": True, "no_entries_before": "09:45",
    "no_entries_after": "15:30", "flat_by": "15:55", "fractional": False, "broker": "none",
    "paper": True, "blocked": [], "allow_options": False, "allow_margin": False,
    "allow_short": False, "pdt_guard": False,
}


def load_settings():
    s = dict(DEFAULTS)
    try:
        with open(SETTINGS) as fh:
            s.update({k: v for k, v in json.load(fh).items() if k in DEFAULTS})
    except (OSError, ValueError):
        pass
    ag = s["agents"] if isinstance(s.get("agents"), dict) else {}
    ok = lambda v: bool(re.match(r"^[A-Z][A-Z.\-]{0,5}$", str(v or "").upper()))
    s["agents"] = {k: str(ag.get(k)).upper() if ok(ag.get(k)) else DEFAULTS["agents"][k] for k in AGENTS}
    s["watch"] = list(dict.fromkeys(s["agents"].values()))
    s["target_r"] = min(max(float(s["target_r"]), 1.0), 3.0)
    s["stop_rule"] = s["stop_rule"] if s["stop_rule"] in ("or-mid", "or-low") else "or-mid"
    s["max_loss"] = min(max(float(s["max_loss"]), 10), 200)
    s["budget"] = min(max(float(s["budget"]), 500), 50000)
    return s


def tool(path, *args, cwd, timeout=300):
    cmd = [sys.executable, "-I", os.path.join(TOOLS, path)] + [str(a) for a in args]
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return None, ["timed out"]
    try:
        return json.loads(p.stdout), None
    except ValueError:
        return None, (p.stderr or p.stdout).strip().splitlines()[-1:] or ["no output"]


def r2(x):
    return None if x is None else round(float(x), 2)


def workdir(base, name, cfg):
    d = os.path.join(base, name)
    os.makedirs(os.path.join(d, "trader"), exist_ok=True)
    with open(os.path.join(d, "trader", "config.json"), "w") as fh:
        json.dump(cfg, fh)
    return d


def ny_bar_time(now):
    """The plan-ahead entry time: now in New York, down to the 5-minute bar, as '11:30 AM'."""
    if now:
        t = datetime.datetime.strptime(now, "%Y-%m-%d %H:%M")
    else:
        u = datetime.datetime.now(datetime.timezone.utc)
        y = u.year
        dst_start = datetime.datetime(y, 3, 8 + (6 - datetime.date(y, 3, 8).weekday()) % 7, 7, tzinfo=datetime.timezone.utc)
        dst_end = datetime.datetime(y, 11, 1 + (6 - datetime.date(y, 11, 1).weekday()) % 7, 6, tzinfo=datetime.timezone.utc)
        t = (u + datetime.timedelta(hours=-4 if dst_start <= u < dst_end else -5)).replace(tzinfo=None)
    t = t.replace(minute=t.minute - t.minute % 5)
    return t.strftime("%I:%M %p").lstrip("0")


def outcome(tm, plan, err=None):
    mc, hist = (tm or {}).get("mc") or {}, (tm or {}).get("history") or {}
    if not mc:
        # a plan without odds (e.g. too little 5-minute history for the replays)
        return {"p_target": None, "p_stop": None, "p_neither": None, "bands": [], "history": None,
                "no_odds": " ".join(err or []).replace("timemachine.py: ", "")[:160] or "no odds",
                "entry": r2(plan.get("entry")), "stop": r2(plan.get("stop")), "target": r2(plan.get("target")),
                "time": plan.get("entry_time"), "until": "16:00"}
    bands = mc.get("bands") or []
    step = max(1, len(bands) // 24)
    picked = bands[::step] + ([bands[-1]] if bands and (len(bands) - 1) % step else [])
    return {
        "p_target": mc.get("p_target"), "p_stop": mc.get("p_stop"), "p_neither": mc.get("p_neither"),
        "p_green": mc.get("p_green"), "median_close": r2(mc.get("median_close")),
        "p5_close": r2(mc.get("p5_close")), "p95_close": r2(mc.get("p95_close")),
        "avg_R": mc.get("avg_R"), "replays": mc.get("replays"), "bands": picked,
        "history": {k: hist.get(k) for k in ("sessions", "triggered", "target", "stop", "close", "avg_R")} if hist else None,
        "verdict": (tm or {}).get("verdict"),
        "entry": r2(plan.get("entry")), "stop": r2(plan.get("stop")), "target": r2(plan.get("target")),
        "time": plan.get("entry_time"), "until": "16:00",
    }


def check_symbol(sym, base, now, st, cfg):
    d = workdir(base, sym, cfg)
    when = ["--now", now] if now else []
    e, err = tool("trader-entry/entry.py", "check", sym, "--setup", "orb", "--json", "--write", *when, cwd=d)
    if not e:
        return {"sym": sym, "status": "error", "reason": " ".join(err or [])}
    last = (e.get("forming") or {}).get("price") or (e.get("last") or {}).get("close")
    prev = e.get("prev_close")
    orr = e.get("opening_range") or {}
    closed = not last and prev  # no session yet today: show the last close
    row = {"sym": sym, "status": e.get("status"), "reason": e.get("reason"),
           "price": r2(last or prev), "prev": r2(prev),
           "pct": r2((last - prev) / prev * 100) if last and prev else None,
           "phase": e.get("phase"), "data_time": e.get("data_time"), "next_open": e.get("next_open"),
           "last_close": bool(closed),
           "range": {k: r2(orr.get(k)) for k in ("high", "low")}}
    triggered = e.get("status") == "triggered"
    if not triggered and not (e.get("status") == "waiting" and orr.get("complete")):
        return row
    target = "%gR" % st["target_r"]
    args = ["plan", "--stop", st["stop_rule"], "--target", target, "--write", "--json", *when]
    if not triggered:
        args += ["--entry", orr["high"], "--time", ny_bar_time(now)]
    plan, err = tool("trader-exit/exit.py", *args, cwd=d)
    if not plan:
        row["note"] = "plan failed: " + " ".join(err or [])
        return row
    tm, tm_err = tool("trader-timemachine/timemachine.py", "run", "--plan", "trader/plan.json",
                 "--seed", "7", "--write", "--json", *when, cwd=d, timeout=600)
    row["outcome"] = outcome(tm, plan, tm_err)
    if row["outcome"]:
        row["outcome"]["kind"] = "breakout" if triggered else "if it breaks out"
    if not triggered:
        return row
    tool("trader-budget/size.py", "--write", "--json", *when, cwd=d)
    risk, _ = tool("trader-risk/check.py", "--json", *when, cwd=d)
    res = ((risk or {}).get("results") or [{}])[0]
    row["trade"] = {
        "time": plan.get("entry_time"), "entry": r2(plan.get("entry")), "stop": r2(plan.get("stop")),
        "target": r2(plan.get("target")), "flat_by": plan.get("flat_by"), "stop_label": plan.get("stop_label"),
        "shares": res.get("amount"), "value": r2(res.get("value_usd")), "max_loss": r2(res.get("max_loss")),
        "verdict": res.get("verdict"), "reasons": res.get("reasons") or [],
    }
    block_if_stop_first(row)
    return row


def block_if_stop_first(row):
    """No stop-first limit any more (the user's choice): every setup the crew finds is offered and taken in
    practice, and the lessons learn from how each one ended. The odds are still shown, never used to block.
    Nothing is ever taken by the desk itself: trades live only in the app's practice account."""
    for x in (row.get("outcome") or {}, row.get("outcome_short") or {}):
        x.pop("blocked", None)


def yahoo_daily(sym):
    """Daily closes {date: close} and the latest price from Yahoo's public chart API (GET only)."""
    url = "https://query2.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=1mo" % urllib.request.quote(sym)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        res = json.load(r)["chart"]["result"][0]
    closes = res["indicators"]["quote"][0]["close"]
    days = {}
    for t, c in zip(res.get("timestamp") or [], closes):
        if c is not None:
            days[datetime.datetime.fromtimestamp(t - 5 * 3600, datetime.timezone.utc).strftime("%Y-%m-%d")] = c
    return days, res["meta"].get("regularMarketPrice")


def gold_candles(now, bars=96):
    """Recent 5-minute gold candles (COMEX futures GC=F; Yahoo delays them about 10 minutes)
    as [unix time, open, high, low, close], plus the latest price and its time."""
    url = "https://query2.finance.yahoo.com/v8/finance/chart/GC%3DF?interval=5m&range=5d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        res = json.load(r)["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    cut = None
    if now:  # replay: New York wall time -> unix (EST, close enough for a picture)
        cut = (datetime.datetime.strptime(now, "%Y-%m-%d %H:%M") + datetime.timedelta(hours=5)).replace(
            tzinfo=datetime.timezone.utc).timestamp()
    out = []
    for i, t in enumerate(res.get("timestamp") or []):
        o, h, l, c = (q[k][i] for k in ("open", "high", "low", "close"))
        if None in (o, h, l, c) or (cut and t > cut):
            continue
        out.append([t, r2(o), r2(h), r2(l), r2(c)])
    meta = res.get("meta") or {}
    return out[-bars:], (None if now else meta.get("regularMarketPrice")), (None if now else meta.get("regularMarketTime"))


def gold_cfd(now):
    """Gold CFD view of GLD: gold's price (COMEX futures GC=F, a few dollars from spot / CFD
    quotes) and the gold-per-GLD ratio from the last day both closed, to convert GLD levels."""
    try:
        gc, gc_last = yahoo_daily("GC=F")
        gld, _ = yahoo_daily("GLD")
    except Exception as e:  # network or format trouble: the desk still runs on GLD
        return {"error": str(e)[:120]}
    day = now[:10] if now else None
    both = sorted(d for d in gc if d in gld and (day is None or d <= day))
    if len(both) < 2:
        return {"error": "no common closes"}
    d, prev = both[-1], both[-2]
    if day:  # replay: that day's close stands in for the price
        price = gc[d]
        ratio_day = prev
    else:
        price = gc_last or gc[d]
        ratio_day = d
    try:
        candles, live, live_t = gold_candles(now)
    except Exception:
        candles, live, live_t = [], None, None
    if candles and day:
        price = candles[-1][4]
    elif live:
        price = live
    out = {"sym": "XAUUSD", "name": "Gold CFD", "price": r2(price), "prev": r2(gc[prev] if day else gc[d]),
           "price_time": live_t or (candles[-1][0] + 300 if candles else None), "candles": candles,
           "ratio": round(gc[ratio_day] / gld[ratio_day], 5), "ratio_day": ratio_day,
           "source": "COMEX gold futures (GC=F); levels are GLD levels x ratio"}
    return out if day else spot_cfd(out)


def spot_cfd(out):
    """Live runs: the price and candles from spot gold XAU/USD (desk/spot.py), the app's own feed,
    when that history is current; the GLD ratio is moved from futures to spot by the same factor."""
    try:
        bs = spot.bars()
    except Exception:
        return out
    if len(bs) < 100 or not spot.fresh(bs):
        return out
    last = bs[-1]
    today = datetime.datetime.fromtimestamp(last[0], datetime.timezone.utc).date()
    prev = next((b[4] for b in reversed(bs) if datetime.datetime.fromtimestamp(b[0], datetime.timezone.utc).date() < today), None)
    k = last[4] / out["price"] if out.get("price") else 1
    return dict(out, price=r2(last[4]), prev=r2(prev) if prev else out["prev"], price_time=last[0] + 300,
                candles=[[b[0], r2(b[1]), r2(b[2]), r2(b[3]), r2(b[4])] for b in bs[-96:]],
                zones=_zones(last[4], bs),
                ratio=round(out["ratio"] * k, 5), source="spot gold XAU/USD (Twelve Data); levels are GLD levels x ratio")


def _zones(price, bs):
    """The FVG/iFVG zones live now near the price (desk/zones.py), for the app's chart and the agents."""
    import zones
    try:
        if not zones.INDEX.get("gold"):
            zones.load(bs)
        return zones.live("gold", price=price)
    except Exception:
        return []


def lock_day(path):
    """Each gold team keeps the method and exit rule it started today with (see europe.DAY_LOCK)."""
    try:
        with open(path) as fh:
            prev = json.load(fh)
    except Exception:
        return
    for w in prev.get("watch") or []:
        for key in ("europe", "newyork", "asia"):
            x = w.get(key) or {}
            r = x.get("day_rules")
            if x.get("session") and x.get("day") and isinstance(r, dict):
                DAY_LOCK[x["session"]] = {"day": x["day"], "m": r.get("m"), "be": r.get("be"), "kind": r.get("kind"), "re": r.get("re")}


def keep_newer(row, path):
    """Never let a session go back in time: if this run's bars for today end earlier than the
    last published run's (Yahoo sent an older or gappy series), keep the last run's session,
    so finished trades do not change their result from one run to the next."""
    try:
        with open(path) as fh:
            prev = next((w for w in json.load(fh).get("watch") or [] if w.get("sym") == row.get("sym")), None)
    except Exception:
        return
    for key in ("europe", "newyork", "asia"):
        old, new = (prev or {}).get(key), row.get(key)
        if not (old and new) or old.get("day") != new.get("day"):
            continue
        ob, nb = old.get("bar"), new.get("bar")
        if ob and (not nb or nb < ob):
            row[key] = dict(old, kept="the price feed sent older bars this run; showing the last run's result")


def run_research(st, bars, now, path):
    """The research team (P H D, weekdays): studies ideas on top of each gold team's method and hands
    over what passes (desk/research.py). Never lets a failure stop the gold desk."""
    prev = None
    try:
        with open(path) as fh:
            prev = json.load(fh).get("research")
    except Exception:
        pass
    if not bars:
        return prev
    try:
        rb = research.run(st, bars, now, prev)
    except Exception as e:
        return dict(prev or {}, status="error", reason=str(e)[:120])
    if rb.get("status") == "done":
        at = datetime.datetime.fromisoformat(rb["studied_at"]).timestamp()
        RESEARCH.update({k: {"id": v, "at": at} for k, v in (rb.get("adopted") or {}).items()})
    return rb


def run_league(st, bars, now, path, gold, weekend, rb):
    """The race between the teams (desk/league.py). It only keeps score and never stops the desk."""
    prev = None
    try:
        with open(path) as fh:
            prev = json.load(fh).get("league")
    except Exception:
        pass
    try:
        blocks = [(name, (weekend or {}).get("session") if k == "weekend" else gold.get(k)) for k, name in league.BLOCKS]
        picks, sig = list((prev or {}).get("picks") or []), []
        new = research.pick(rb)
        if new and all(p["day"] != new["day"] for p in picks):
            picks = (picks + [new])[-3:]
        for p in picks if bars else []:
            s = next((b for name, b in blocks if name == p["team"]), None) or {}
            if s.get("day") == p["day"]:  # the gold team's session of that day is still on the desk: same rules, same day
                try:
                    sig.append((p, research.field(st, bars, now, p, s.get("day_rules"))))
                except Exception as e:
                    print("research field test:", str(e)[:120])
        out = league.update(prev, blocks, now, {"picks": picks, "signals": sig})
        print("league:", league.line(out))
        return out
    except Exception as e:
        print("league not updated:", type(e).__name__, str(e)[:120])
        return prev


def second_price(cfd, price):
    """A second, independent gold price (Alpha Vantage spot) next to the desk's own: only a check that
    is shown in the app. It never changes a signal, a stop, a target or a size."""
    ours = (cfd or {}).get("price")
    if not price or not ours or not 100 < price < 1e5:  # nan and inf fail this too
        return None
    diff = (price - ours) / ours * 100
    return {"source": "Alpha Vantage", "price": r2(price), "diff_pct": round(diff, 2), "ok": abs(diff) <= 0.5,
            "at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--now", help='New York time to replay, e.g. "2026-12-04 11:30"')
    ap.add_argument("--out", default=os.path.join(ROOT, "page", "trading.json"))
    ap.add_argument("--spot", action="append", default=[], help="a saved Twelve Data XAU/USD 5min answer to add to desk/spot/")
    ap.add_argument("--second", type=float, help="gold spot price from Alpha Vantage, to check the desk's price against")
    a = ap.parse_args()
    if a.spot:
        try:
            print("spot candles in:", spot.merge(a.spot))
        except Exception as e:  # a bad file never stops the desk: it falls back to futures
            print("spot candles not read:", str(e)[:120])

    st = load_settings()
    cfg = dict(RULES, budget=st["budget"], max_loss_per_trade_usd=st["max_loss"])
    base = tempfile.mkdtemp(prefix="crew-desk-")
    research_block, bars, gold = None, None, {}
    rows = [check_symbol(s, base, a.now, st, cfg) for s in st["watch"]]
    for r in rows:
        if r["sym"] == "GLD":
            r["cfd"] = gold_cfd(a.now)
            if not a.now and (chk := second_price(r["cfd"], a.second)):
                r["cfd"]["second"] = chk
                print("second price:", chk["price"], "%+.2f%%" % chk["diff_pct"], "ok" if chk["ok"] else "PRICES DISAGREE")
            if not a.now:  # the London and New York session desks (live runs only)
                lock_day(a.out)
                try:
                    bars = fetch_bars()
                except Exception:
                    bars = None  # each desk retries and reports the error
                now = datetime.datetime.now(datetime.timezone.utc).timestamp()
                research_block = run_research(st, bars, now, a.out)
                r["europe"] = europe(st, now_utc=now, bars=bars)
                r["newyork"] = newyork(st, now_utc=now, bars=bars)
                r["asia"] = asia(st, now_utc=now, bars=bars)
                for key in ("europe", "newyork", "asia"):
                    block_if_stop_first(r[key])
                keep_newer(r, a.out)
                gold = r
    crypto_block = None
    if not a.now:  # the Weekend team: Bitcoin on Saturdays and Sundays (desk/crypto.py)
        try:
            crypto_block = crypto.block(st)
            if crypto_block.get("session"):
                block_if_stop_first(crypto_block["session"])
        except Exception as e:  # never let the weekend desk stop the gold desk
            crypto_block = {"status": "error", "reason": str(e)[:120]}
    news, _ = tool("trader-news/news.py", "--tickers", *st["watch"], "--hours", "72", "--no-sec",
                   "--dry-run", "--json", cwd=workdir(base, "_news", cfg))
    heads, per = [], {}
    for it in sorted((news or {}).get("items") or [], key=lambda i: i.get("time") or "", reverse=True):
        t = it.get("ticker")
        if it.get("kind") == "headline" and str(it.get("link", "")).startswith("https://") and per.get(t, 0) < 4:
            per[t] = per.get(t, 0) + 1
            heads.append({"sym": t, "time": it.get("time"), "title": it.get("title"),
                          "url": it.get("link"), "source": it.get("source")})

    pl = lambda n, w: f"{n} {w}" + ("" if n == 1 else "s")
    by = {r["sym"]: r for r in rows}
    P = lambda x: f"{(x or 0) * 100:.0f}%"
    U = lambda x: "–" if x is None else f"${x:,.2f}"

    def UC(r, x):
        k = ((r or {}).get("cfd") or {}).get("ratio")
        return U(None if x is None else (x * k if k else x))

    def status_line(r):
        if not r or r.get("status") == "error":
            return "no data"
        if r.get("last_close"):
            c = r.get("cfd") or {}
            return f"market closed · last {U(c['price']) if c.get('price') else UC(r, r.get('price'))}"
        rg = r.get("range") or {}
        if r.get("trade"):
            sig = "sell" if r["trade"].get("side") == "short" else "buy"
            return f"{sig} at {UC(r, r['trade']['entry'])} · in the trade"
        if r.get("status") == "waiting" and rg.get("high"):
            return f"waiting · range {UC(r, rg['low'])}–{UC(r, rg['high'])}"
        return {"waiting": "waiting for the range", "expired": "no entry today", "triggered": "breakout",
                "closed": "session over", "no-data": "no London data yet"}.get(r.get("status"), r.get("status") or "–")

    def odds_line(r):
        o, q = (r or {}).get("outcome"), (r or {}).get("outcome_short")
        if o and o.get("no_odds"):
            return "odds: not enough history yet"
        if o and q and q.get("p_target") is not None:
            return f"TP first: buy {P(o['p_target'])} · sell {P(q['p_target'])}"
        word = "sell: " if o and o.get("side") == "short" else "buy: " if o and o.get("side") else ""
        return f"{word}TP first {P(o['p_target'])}" if o else "no odds yet"

    def plan_line(r):
        o, q = (r or {}).get("outcome"), (r or {}).get("outcome_short")
        if o and q:
            up = o["entry"] >= q["entry"]  # a fade buys under the range and sells over it
            return f"buy {'over' if up else 'under'} {UC(r, o['entry'])} · sell {'under' if up else 'over'} {UC(r, q['entry'])}"
        word = "sell" if o and o.get("side") == "short" else "buy"
        return f"{word} {UC(r, o['entry'])} · stop {UC(r, o['stop'])} · target {UC(r, o['target'])}" if o else "no plan yet"

    def sentry_line(r):
        t, p = (r or {}).get("trade"), (r or {}).get("price")
        if not t or p is None:
            return None
        if p <= t["stop"]:
            return "at/under stop"
        if p >= t["target"]:
            return "at/over target"
        return f"{(p - t['stop']) / (t['target'] - t['stop']) * 100:.0f}% of the way to target"

    def solo(r):
        bits = [status_line(r)]
        if (r or {}).get("outcome"):
            bits.append(odds_line(r))
        if sentry_line(r):
            bits.append(sentry_line(r))
        return " · ".join(bits)

    def eu_row(e):
        """A session block as a row in gold dollars (no GLD ratio)."""
        res = e.get("result")
        status = e.get("status") or "no-data"
        if "holiday" in str(e.get("reason")):
            status = e["reason"]
        sigs = e.get("signals") or []
        if res and status != "triggered":
            word = {"target": "TP hit", "stop": "SL hit", "close": "closed at session end"}[res["outcome"]]
            if res["outcome"] == "stop" and not res.get("R"):
                word = "stopped at the entry (learned exit)"
            elif res["outcome"] == "stop" and res.get("be_stop") is not None and res.get("R", -1) > -1:
                word = "out on a structure break (learned exit)"
            side = "sell" if res.get("side") == "short" else "buy"
            status = f"#{res.get('n') or 1} {side} · {word} ({res['R']:+g}R)"
            if e.get("status") == "waiting":
                status += f" · watching for #{len(sigs) + 1}"
        return {"status": status, "price": e.get("price"), "range": e.get("range") or {}, "result": res,
                "signals": sigs, "trade": e.get("trade"), "outcome": e.get("outcome"),
                "outcome_short": e.get("outcome_short")}

    def past_line(o, where):
        h = (o or {}).get("history") or {}
        if not (h.get("triggered") and h.get("avg_R") is not None):
            return "no odds yet"
        return f"past {where}: {h['target']}/{h['triggered']} hit TP, avg {h['avg_R']:+.2f}R"

    crew, desk = {}, {}
    for k in AGENTS:
        sym = st["agents"][k]
        r = by.get(sym)
        hk = [h for h in heads if h["sym"] == sym]
        if sym == "GLD":  # three gold teams: London (J A R), New York (V I S), Tokyo (T O K)
            e = (r or {}).get(SESSION_KEY[TEAMS[k]]) or {}
            r = eu_row(e)
            hist = {"history": e.get("history")}
            role = ROLES[k]
            res = (r or {}).get("result")
            if role == "scout":
                crew[k] = status_line(r)
            elif role == "planner":
                sigs = r.get("signals") or []
                one = lambda x: f"#{x.get('n') or 1} {'sell' if x.get('side') == 'short' else 'buy'} {x['R']:+g}R"
                crew[k] = (plan_line(r) if r.get("trade") or not res
                           else "today: " + " · ".join(one(x) for x in (sigs or [res])))
            else:
                o = (r or {}).get("outcome")
                crew[k] = odds_line(r) if o and o.get("p_target") is not None else past_line(hist, TEAMS[k])
                lab = e.get("lab") or {}
                if lab.get("works"):
                    crew[k] += " · own method found"
            desk[k] = {"sym": sym, "name": NAMES.get(sym, sym), "team": TEAMS[k]}
            continue
        if k == "J":
            crew[k] = status_line(r)
        elif k == "A":
            crew[k] = pl(len(hk), "headline") + (f" · {hk[0]['title'][:70]}" if hk else "")
        elif k == "R":
            crew[k] = plan_line(r)
        elif k == "V":
            crew[k] = odds_line(r)
        else:
            crew[k] = solo(r)
        desk[k] = {"sym": sym, "name": NAMES.get(sym, sym)}
    if crypto_block is not None:
        crew.update(crypto.crew_lines(crypto_block))
    if not a.now:
        crew.update(research.crew_lines(research_block))
    out = {
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "replay_of": a.now, "practice": True, "settings": st,
        "rules": {"budget": st["budget"], "max_loss": st["max_loss"], "flat_by": RULES["flat_by"],
                  "trades_per_day": RULES["max_trades_per_day"]},
        "crew": crew, "desk": desk, "names": {r["sym"]: NAMES.get(r["sym"], r["sym"]) for r in rows},
        "watch": rows, "headlines": heads, "weekend": crypto_block, "research": research_block,
        "league": None if a.now else run_league(st, bars, datetime.datetime.now(datetime.timezone.utc).timestamp(), a.out, gold, crypto_block, research_block),
        "market": {"phase": next((r.get("phase") for r in rows if r.get("phase")), None),
                   "data_time": max((r.get("data_time") or "" for r in rows), default="") or None,
                   "next_open": next((r.get("next_open") for r in rows if r.get("next_open")), None)},
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    if POOLS and not a.now:  # the replay pools, so the app can work out live odds every minute
        with open(os.path.join(os.path.dirname(a.out), "pools.json"), "w") as fh:
            json.dump(POOLS, fh, separators=(",", ":"))
    with open(a.out, "w") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    print(json.dumps(crew, indent=1, ensure_ascii=False))
    print("wrote", a.out)


if __name__ == "__main__":
    main()
