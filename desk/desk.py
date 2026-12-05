#!/usr/bin/env python3
"""Crew Command trading desk (practice only).

Runs the vendored day-trader tools on a small watchlist and writes one JSON
file the Crew Command page reads. Five agents, one job each:

  SCOUT   checks every chart for an opening-range breakout (trader-entry)
  WIRE    collects the watchlist's headlines and moves (trader-news)
  PLAN    sets stop, target and flat-by for each breakout (trader-exit)
  ORACLE  replays each plan 10,000 times + its past sessions (trader-timemachine)
  GUARD   sizes it to the practice account and checks the limits (budget, risk)

Nothing here talks to a broker or places anything. Standard library only.

    python3 desk/desk.py                       # live, writes page/trading.json
    python3 desk/desk.py --now "2026-12-04 11:30"   # replay a past moment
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
WATCH = ["AAPL", "NVDA", "TSLA", "JPM", "XOM", "UNH", "SPY"]
RULES = {
    "budget": 5000, "cash_buffer_pct": 10, "max_position_pct": 75,
    "max_order_usd": 4000, "min_order_usd": 5, "max_loss_per_trade_usd": 50,
    "max_daily_loss_usd": 150, "max_trades_per_day": 3, "max_orders_per_day": 10,
    "min_reward_risk": 1.0, "require_stop": True, "no_entries_before": "09:45",
    "no_entries_after": "15:30", "flat_by": "15:55", "fractional": False,
    "broker": "none", "paper": True, "blocked": [], "allow_options": False,
    "allow_margin": False, "allow_short": False, "pdt_guard": False,
}


def tool(path, *args, cwd, timeout=300):
    cmd = [sys.executable, "-I", os.path.join(TOOLS, path)] + [str(a) for a in args]
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return None, "timed out"
    try:
        return json.loads(p.stdout), None
    except ValueError:
        return None, (p.stderr or p.stdout).strip().splitlines()[-1:] or ["no output"]


def text(path, *args, cwd):
    p = subprocess.run([sys.executable, "-I", os.path.join(TOOLS, path)] + list(args),
                       cwd=cwd, capture_output=True, text=True, timeout=60)
    return p.stdout.strip()


def r2(x):
    return None if x is None else round(float(x), 2)


def workdir(base, name):
    d = os.path.join(base, name)
    os.makedirs(os.path.join(d, "trader"), exist_ok=True)
    with open(os.path.join(d, "trader", "config.json"), "w") as fh:
        json.dump(RULES, fh)
    return d


def check_symbol(sym, base, now):
    d = workdir(base, sym)
    when = ["--now", now] if now else []
    e, err = tool("trader-entry/entry.py", "check", sym, "--setup", "orb", "--json", "--write", *when, cwd=d)
    if not e:
        return {"sym": sym, "status": "error", "reason": " ".join(err or [])}
    last = (e.get("forming") or {}).get("price") or (e.get("last") or {}).get("close")
    prev = e.get("prev_close")
    row = {
        "sym": sym, "status": e.get("status"), "phase": e.get("phase"), "reason": e.get("reason"),
        "price": r2(last), "prev": r2(prev),
        "pct": r2((last - prev) / prev * 100) if last and prev else None,
        "range": {k: r2((e.get("opening_range") or {}).get(k)) for k in ("high", "low")},
    }
    if e.get("status") != "triggered":
        return row
    plan, err = tool("trader-exit/exit.py", "plan", "--target", "2R", "--write", "--json", *when, cwd=d)
    if not plan:
        row["error"] = "exit plan failed: " + " ".join(err or [])
        return row
    tm, _ = tool("trader-timemachine/timemachine.py", "run", "--plan", "trader/plan.json",
                 "--seed", "7", "--write", "--json", *when, cwd=d, timeout=600)
    tool("trader-budget/size.py", "--write", "--json", *when, cwd=d)
    risk, _ = tool("trader-risk/check.py", "--json", *when, cwd=d)
    res = ((risk or {}).get("results") or [{}])[0]
    mc, hist = (tm or {}).get("mc") or {}, (tm or {}).get("history") or {}
    row["trade"] = {
        "time": plan.get("entry_time"), "entry": r2(plan.get("entry")), "stop": r2(plan.get("stop")),
        "target": r2(plan.get("target")), "risk": r2(plan.get("risk_per_share")),
        "flat_by": plan.get("flat_by"), "stop_label": plan.get("stop_label"),
        "shares": res.get("amount"), "value": r2(res.get("value_usd")), "max_loss": r2(res.get("max_loss")),
        "verdict": res.get("verdict"), "reasons": res.get("reasons") or [],
        "odds": {k: mc.get(k) for k in ("p_target", "p_stop", "p_neither", "p_green")} if mc else None,
        "replays": mc.get("replays"),
        "history": {k: hist.get(k) for k in ("sessions", "triggered", "target", "stop", "close")} if hist else None,
        "oracle": (tm or {}).get("verdict"),
    }
    return row


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--now", help='New York time to replay, e.g. "2026-12-04 11:30"')
    ap.add_argument("--out", default=os.path.join(ROOT, "page", "trading.json"))
    a = ap.parse_args()

    base = tempfile.mkdtemp(prefix="crew-desk-")
    rows = [check_symbol(s, base, a.now) for s in WATCH]
    clock = text("trader-alerts/alerts.py", "clock", cwd=workdir(base, "_clock")).splitlines()
    news, _ = tool("trader-news/news.py", "--tickers", *WATCH, "--hours", "18", "--no-sec",
                   "--dry-run", "--json", cwd=workdir(base, "_news"))
    heads = []
    for it in sorted((news or {}).get("items") or [], key=lambda i: i.get("time") or "", reverse=True):
        if it.get("kind") == "headline" and str(it.get("link", "")).startswith("https://"):
            heads.append({"sym": it.get("ticker"), "time": it.get("time"), "title": it.get("title"),
                          "url": it.get("link"), "source": it.get("source")})
        if len(heads) >= 10:
            break

    trades = [r for r in rows if r.get("trade")]
    waiting = [r for r in rows if r.get("status") == "waiting"]
    passed = [r for r in trades if r["trade"].get("verdict") == "PASS"]
    best = max(trades, key=lambda r: ((r["trade"].get("odds") or {}).get("p_target") or 0), default=None)
    crew = {
        "SCOUT": f"Checked {len(rows)} charts: {len(trades)} breakout{'s' if len(trades) != 1 else ''}"
                 + (f" ({', '.join(r['sym'] for r in trades)})" if trades else "") + f", {len(waiting)} waiting.",
        "WIRE": f"{len(heads)} fresh headline{'s' if len(heads) != 1 else ''} on the watchlist.",
        "PLAN": (f"Planned {len(trades)} trade{'s' if len(trades) != 1 else ''}: stop at the range midpoint, "
                 "target 2× the risk, flat by 15:55 New York.") if trades else "No breakout yet, so nothing to plan.",
        "ORACLE": (f"{best['sym']}: target first in {best['trade']['odds']['p_target']*100:.0f}% of 10,000 replays, "
                   f"stop first in {best['trade']['odds']['p_stop']*100:.0f}%.") if best and best["trade"].get("odds")
                  else "No plan to replay yet.",
        "GUARD": (f"{len(passed)} of {len(trades)} pass the limits: $5,000 practice account, max $50 loss a trade."
                  if trades else "Standing guard: $5,000 practice account, max $50 loss a trade, 3 trades a day."),
    }
    out = {
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "replay_of": a.now, "market": clock[:2], "practice": True,
        "rules": {"budget": RULES["budget"], "max_loss": RULES["max_loss_per_trade_usd"],
                  "flat_by": RULES["flat_by"], "trades_per_day": RULES["max_trades_per_day"]},
        "crew": crew, "watch": rows, "headlines": heads,
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, "w") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print(json.dumps(crew, indent=1))
    print("wrote", a.out)


if __name__ == "__main__":
    main()
