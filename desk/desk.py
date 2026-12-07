#!/usr/bin/env python3
"""Crew Command trading desk (practice only).

Runs the vendored day-trader tools and writes page/trading.json for the
Crew Command page. Each agent owns one asset (desk/settings.json "agents"):

  Gold team (GLD, a fund that tracks gold), one job each:
    J  scout    opening-range breakout check (trader-entry)
    A  wire     gold headlines (trader-news)
    R  planner  entry, stop, target (trader-exit)
    V  oracle   10,000 replays of the plan + past sessions (trader-timemachine)
  Solo traders run the whole chain on their own asset, sized and risk-checked:
    S  US Dollar (UUP, a fund that tracks the dollar index)
  The gold desk also trades the London session (desk/europe.py: range
  08:00-08:15 London on 5-minute gold futures bars, flat by 14:15).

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
from europe import LON, europe  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TOOLS = os.path.join(ROOT, "vendor", "day-trader-skill")
SETTINGS = os.path.join(HERE, "settings.json")
AGENTS = ("J", "A", "R", "V", "I", "S")
DEFAULTS = {"agents": {"J": "GLD", "A": "GLD", "R": "GLD", "V": "GLD", "I": "GLD", "S": "UUP"},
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
    return row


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
    return {"sym": "XAUUSD", "name": "Gold CFD", "price": r2(price), "prev": r2(gc[prev] if day else gc[d]),
            "price_time": live_t or (candles[-1][0] + 300 if candles else None), "candles": candles,
            "ratio": round(gc[ratio_day] / gld[ratio_day], 5), "ratio_day": ratio_day,
            "source": "COMEX gold futures (GC=F); levels are GLD levels x ratio"}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--now", help='New York time to replay, e.g. "2026-12-04 11:30"')
    ap.add_argument("--out", default=os.path.join(ROOT, "page", "trading.json"))
    a = ap.parse_args()

    st = load_settings()
    cfg = dict(RULES, budget=st["budget"], max_loss_per_trade_usd=st["max_loss"])
    base = tempfile.mkdtemp(prefix="crew-desk-")
    rows = [check_symbol(s, base, a.now, st, cfg) for s in st["watch"]]
    for r in rows:
        if r["sym"] == "GLD":
            r["cfd"] = gold_cfd(a.now)
            if not a.now:  # the London session desk (live runs only)
                r["europe"] = europe(st)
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
            return f"breakout · in at {UC(r, r['trade']['entry'])}"
        if r.get("status") == "waiting" and rg.get("high"):
            return f"waiting · range {UC(r, rg['low'])}–{UC(r, rg['high'])}"
        return {"waiting": "waiting for the range", "expired": "no entry today", "triggered": "breakout",
                "closed": "session over"}.get(r.get("status"), r.get("status") or "–")

    def odds_line(r):
        o = (r or {}).get("outcome")
        if o and o.get("no_odds"):
            return "odds: not enough history yet"
        return f"target {P(o['p_target'])} · stop {P(o['p_stop'])}" if o else "no odds yet"

    def plan_line(r):
        o = (r or {}).get("outcome")
        return f"in {UC(r, o['entry'])} · stop {UC(r, o['stop'])} · target {UC(r, o['target'])}" if o else "no plan yet"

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

    def eu_active(r):
        """London weekday 07:00-14:30 (until the US setup), or a London trade still open."""
        e = (r or {}).get("europe") or {}
        ln = datetime.datetime.now(LON)
        return bool(e) and e.get("status") not in ("error", "no-data") and (
            (ln.weekday() < 5 and 7 * 60 <= ln.hour * 60 + ln.minute < 14 * 60 + 30) or bool(e.get("trade")))

    def eu_row(e):
        """The London block as a row in gold dollars (no GLD ratio)."""
        res = e.get("result")
        status = e.get("status")
        if res:
            word = {"target": "target hit", "stop": "stopped out", "close": "flat at 14:15"}[res["outcome"]]
            status = f"trade over · {word} at {U(res['exit'])} ({res['R']:+.2f}R)"
        return {"status": status, "price": e.get("price"), "range": e.get("range") or {}, "result": res,
                "trade": e.get("trade"), "outcome": e.get("outcome")}

    crew, desk = {}, {}
    for k in AGENTS:
        sym = st["agents"][k]
        r = by.get(sym)
        if sym == "GLD" and eu_active(r) and k != "A":
            r = eu_row(r["europe"])
            hk = [h for h in heads if h["sym"] == sym]
            e, res = by["GLD"]["europe"], r.get("result")
            h = e.get("history") or {}
            past = (f"past London sessions: {h['target']}/{h['triggered']} hit target, avg {h['avg_R']:+.2f}R"
                    if h.get("triggered") else "no past London sessions yet")
            if res and k == "R":
                crew[k] = f"London · was in {U(res['entry'])} · stop {U(res['stop'])} · target {U(res['target'])}"
            elif k == "V" and (res or not r.get("outcome")):
                crew[k] = "London · " + past
            else:
                crew[k] = "London · " + {"J": status_line, "R": plan_line, "V": odds_line}.get(k, solo)(r)
            desk[k] = {"sym": sym, "name": NAMES.get(sym, sym)}
            continue
        hk = [h for h in heads if h["sym"] == sym]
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
    out = {
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "replay_of": a.now, "practice": True, "settings": st,
        "rules": {"budget": st["budget"], "max_loss": st["max_loss"], "flat_by": RULES["flat_by"],
                  "trades_per_day": RULES["max_trades_per_day"]},
        "crew": crew, "desk": desk, "names": {r["sym"]: NAMES.get(r["sym"], r["sym"]) for r in rows},
        "watch": rows, "headlines": heads,
        "market": {"phase": next((r.get("phase") for r in rows if r.get("phase")), None),
                   "data_time": max((r.get("data_time") or "" for r in rows), default="") or None,
                   "next_open": next((r.get("next_open") for r in rows if r.get("next_open")), None)},
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, "w") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    print(json.dumps(crew, indent=1, ensure_ascii=False))
    print("wrote", a.out)


if __name__ == "__main__":
    main()
