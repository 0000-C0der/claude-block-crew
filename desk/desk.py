#!/usr/bin/env python3
"""Crew Command trading desk (practice only).

Runs the vendored day-trader tools on a watchlist and writes page/trading.json
for the Crew Command page. Six agents, one job each:

  J  scout    checks every chart for an opening-range breakout (trader-entry)
  A  wire     collects the watchlist's headlines (trader-news)
  R  planner  stop, target, flat-by for each breakout, and a plan-ahead
              ("if it breaks out at the range high") for the rest (trader-exit)
  V  oracle   replays each plan 10,000 times + its past sessions (trader-timemachine)
  I  guard    sizes breakouts to the practice account, checks limits (budget, risk)
  S  sentry   where each breakout's price sits between its stop and target

Settings the user gives the agents live in desk/settings.json. Nothing here
talks to a broker or places anything. Standard library only.

    python3 desk/desk.py
    python3 desk/desk.py --now "2026-12-04 11:30"     # replay a past moment
"""

import argparse
import datetime
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TOOLS = os.path.join(ROOT, "vendor", "day-trader-skill")
SETTINGS = os.path.join(HERE, "settings.json")
DEFAULTS = {"watch": ["AAPL", "NVDA", "TSLA", "JPM", "XOM", "UNH", "SPY"],
            "target_r": 2.0, "stop_rule": "or-mid", "max_loss": 50, "budget": 5000}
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
    s["watch"] = [str(x).upper() for x in s["watch"] if str(x).replace(".", "").replace("-", "").isalnum()][:12] or DEFAULTS["watch"]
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


def outcome(tm, plan):
    mc, hist = (tm or {}).get("mc") or {}, (tm or {}).get("history") or {}
    if not mc:
        return None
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
    tm, _ = tool("trader-timemachine/timemachine.py", "run", "--plan", "trader/plan.json",
                 "--seed", "7", "--write", "--json", *when, cwd=d, timeout=600)
    row["outcome"] = outcome(tm, plan)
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


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--now", help='New York time to replay, e.g. "2026-12-04 11:30"')
    ap.add_argument("--out", default=os.path.join(ROOT, "page", "trading.json"))
    a = ap.parse_args()

    st = load_settings()
    cfg = dict(RULES, budget=st["budget"], max_loss_per_trade_usd=st["max_loss"])
    base = tempfile.mkdtemp(prefix="crew-desk-")
    rows = [check_symbol(s, base, a.now, st, cfg) for s in st["watch"]]
    news, _ = tool("trader-news/news.py", "--tickers", *st["watch"], "--hours", "18", "--no-sec",
                   "--dry-run", "--json", cwd=workdir(base, "_news", cfg))
    heads = []
    for it in sorted((news or {}).get("items") or [], key=lambda i: i.get("time") or "", reverse=True):
        if it.get("kind") == "headline" and str(it.get("link", "")).startswith("https://"):
            heads.append({"sym": it.get("ticker"), "time": it.get("time"), "title": it.get("title"),
                          "url": it.get("link"), "source": it.get("source")})
        if len(heads) >= 5:
            break

    trades = [r for r in rows if r.get("trade")]
    planned = [r for r in rows if r.get("outcome")]
    waiting = [r for r in rows if r.get("status") == "waiting"]
    passed = [r for r in trades if r["trade"].get("verdict") == "PASS"]
    pl = lambda n, w: f"{n} {w}" + ("" if n == 1 else "s")
    best = max(planned, key=lambda r: r["outcome"].get("p_target") or 0, default=None)
    sentry = []
    for r in trades:
        t, p = r["trade"], r.get("price")
        if p is None:
            continue
        where = "at/under stop" if p <= t["stop"] else "at/over target" if p >= t["target"] else \
            f"{(p - t['stop']) / (t['target'] - t['stop']) * 100:.0f}% of the way to target"
        sentry.append(f"{r['sym']} {where}")
    crew = {
        "J": (f"{pl(len(trades), 'breakout')} · {len(waiting)} waiting" if any(r.get("phase") not in (None, "closed") for r in rows)
              else "market closed · last close shown"),
        "A": pl(len(heads), "headline"),
        "R": f"{pl(len(planned), 'plan')} · {st['target_r']:g}R · {st['stop_rule']}" if planned else "no range yet",
        "V": f"best {best['sym']} {best['outcome']['p_target']*100:.0f}% target" if best else "idle",
        "I": (f"{len(passed)}/{len(trades)} pass" if trades else f"${st['budget']:,.0f} · ${st['max_loss']:,.0f} max loss"),
        "S": " · ".join(sentry) if sentry else "nothing open",
    }
    out = {
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "replay_of": a.now, "practice": True, "settings": st,
        "rules": {"budget": st["budget"], "max_loss": st["max_loss"], "flat_by": RULES["flat_by"],
                  "trades_per_day": RULES["max_trades_per_day"]},
        "crew": crew, "watch": rows, "headlines": heads,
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
