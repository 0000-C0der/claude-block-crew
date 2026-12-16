"""Crew Command Lite: a read-only snapshot page for phones whose browser can't open the full desk.

python3 -I desk/lite.py [trades-dump.txt]   ->  page-lite/index.html
The trades dump is a db_list(as_file) export of the artifact's "trades" collection (one JSON object per line).
No scripts beyond formatting times in your own clock; nothing here can place or change a trade.
"""
import datetime as dt
import html
import json
import os
import sys
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, "page", "trading.json")))
TEAMS = [("asia", "Tokyo", "Asia/Tokyo", "TOK", "#ff8cfc"), ("europe", "London", "Europe/London", "JAR", "#eb4dff"),
         ("newyork", "New York", "America/New_York", "VIS", "#7a2eff")]
SHORT = {"XAU-A": "Tokyo", "XAU-L": "London", "XAU-N": "New York", "XAU-M": "my own", "BTC-W": "Weekend · Bitcoin"}
DONE = ("stop", "target", "flat", "closed")
TST = {"stop": "SL hit", "target": "TP hit", "flat": "closed at session end", "closed": "closed"}
e = html.escape


def usd(v):
    return "–" if v is None else f"${v:,.2f}"


def money(v):
    v = v or 0
    return ("+" if v > 0 else "−" if v < 0 else "") + f"${abs(v):,.2f}"


def cl(v):
    return "up" if (v or 0) > 0 else "down" if (v or 0) < 0 else ""


def when(ts, fmt="hm"):
    if not ts:
        return ""
    u = dt.datetime.fromtimestamp(int(ts), dt.timezone.utc).strftime("%a %H:%M UTC")
    return f'<time data-t="{int(ts)}" data-f="{fmt}">{u}</time>'


def trades(path):
    out = []
    if path and os.path.exists(path):
        for line in open(path):
            try:
                o = json.loads(line)
            except ValueError:
                continue
            d = o.get("data") or {}
            if isinstance(d, dict):
                out.append(d)
    out.sort(key=lambda t: -(t.get("taken_at") or 0))
    return out


def chart(c, W=640, H=170):
    c = [b for b in (c or []) if len(b) >= 5][-72:]
    if len(c) < 2:
        return ""
    lo, hi = min(b[3] for b in c), max(b[2] for b in c)
    pad = (hi - lo) * .06 or 1
    lo, hi = lo - pad, hi + pad
    R, B = 62, 18
    y = lambda v: 6 + (hi - v) / (hi - lo) * (H - 6 - B)
    st = (W - R) / len(c)
    g = []
    for i, b in enumerate(c):
        x, col = i * st + st / 2, "#b45cff" if b[4] >= b[1] else "#ff3bc1"
        t, bt = y(max(b[1], b[4])), y(min(b[1], b[4]))
        g.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{y(b[2]):.1f}" y2="{y(b[3]):.1f}" stroke="{col}"/>'
                 f'<rect x="{x - st * .31:.1f}" y="{t:.1f}" width="{max(1, st * .62):.1f}" height="{max(1, bt - t):.1f}" fill="{col}"/>')
    last = c[-1][4]
    g.append(f'<text x="{W - R + 6}" y="{y(last) + 4:.1f}" fill="#f2f2f2">{last:,.1f}</text>')
    for f in (0, .5, 1):
        i = round(f * (len(c) - 1))
        a = "start" if f == 0 else "end" if f == 1 else "middle"
        g.append(f'<text x="{i * st + st / 2:.1f}" y="{H - 4}" fill="#9e84b0" text-anchor="{a}">{when(c[i][0]).replace("<time", "<tspan").replace("</time>", "</tspan>")}</text>')
    return f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Gold, last 6 hours of 5-minute candles">{"".join(g)}</svg>'


def team(key, name, zone, agents, col, w):
    s = w.get(key) or {}
    crew = D.get("crew") or {}
    sig = s.get("signals") or []
    rows = []
    for x in sig:
        try:
            h, m = map(int, str(x.get("time", "")).split(":"))
            ts = dt.datetime.fromisoformat(s["day"]).replace(hour=h, minute=m, tzinfo=ZoneInfo(zone)).timestamp()
        except (ValueError, KeyError, TypeError):
            ts = None
        oc = x.get("outcome")
        res = f'<b class="{cl(x.get("R"))}">{TST.get(oc, oc)} · {x["R"]:+.1f}R</b>' if oc and x.get("R") is not None else "<b>in the trade</b>"
        side = "SELL" if x.get("side") == "short" else "BUY"
        rows.append(f'<li><span><b class="{"down" if side == "SELL" else "up"}">#{x.get("n", 1)} {side}</b> {when(ts)} · '
                    f'{usd(x.get("entry"))} · SL {usd(x.get("stop"))} · TP {usd(x.get("target"))}</span>{res}</li>')
    lines = "".join(f'<p><b>{a}</b> {e(str(crew.get(a, "")))}</p>' for a in agents if a in crew)
    st = e(str(s.get("reason") or s.get("status") or "idle"))
    return (f'<section class="tm" style="--c:{col}"><h3>{name}</h3>'
            f'{"<ul>" + "".join(rows) + "</ul>" if rows else f"<p class=note>No signals today · {st}</p>"}{lines}</section>')


def build(tr):
    w = (D.get("watch") or [{}])[0]
    budget = float((D.get("settings") or {}).get("budget") or 2500)
    done = [t for t in tr if t.get("status") in DONE]
    net = sum(float(t.get("pnl") or 0) for t in done)
    days = sorted({t.get("day") for t in done if t.get("day")})
    today = days[-1] if days else None
    day = sum(float(t.get("pnl") or 0) for t in done if t.get("day") == today)
    opn = [t for t in tr if t.get("status") == "open"]
    last3 = done[:3]
    l3 = "".join(
        f'<div class="l3 {cl(t.get("pnl"))}"><span><b class="{"down" if t.get("side") == "short" else "up"}">{"SELL" if t.get("side") == "short" else "BUY"}</b> '
        f'{e(SHORT.get(t.get("team"), t.get("session") or ""))}{" #" + str(t["sig"]) if (t.get("sig") or 1) > 1 else ""} · {when(t.get("taken_at"), "dhm")}'
        f'<small>{usd(t.get("entry"))} → {usd(t.get("exit"))} · {TST.get(t.get("status"), t.get("status"))}</small></span>'
        f'<b class="{cl(t.get("pnl"))}">{money(t.get("pnl"))}</b></div>' for t in last3) or '<p class="note">No closed trades yet.</p>'
    s3 = sum(float(t.get("pnl") or 0) for t in last3)
    cfd = w.get("cfd") or {}
    wd = D.get("weekend") or {}
    wk = ""
    if wd.get("session"):
        coins = " · ".join(f'{e(x["name"])} <b>{usd(x.get("price"))}</b>' for x in wd.get("watch") or [])
        wk = (team("weekend", "Weekend · Bitcoin", "UTC", "ZEN", "#9a6bff", {"weekend": wd["session"]})
              .replace("</h3>", f'</h3><p class="note">{coins} · practice, apart from the gold account</p>', 1))
    upd = int(dt.datetime.fromisoformat(D["updated"]).timestamp()) if D.get("updated") else None
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Crew Command Lite</title>
<meta name="claude:search" content="A read-only snapshot of a practice gold trading desk for small screens. It shows the practice balance, the last three closed trades with profit or loss, a gold candle chart and each session team's signals. Dark, compact dashboard, also called a trading journal or desk summary.">
<style>
:root{{color-scheme:dark;--bg:#060507;--ink:#f2f2f2;--mute:#9e84b0;--line:#ffffff14}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,-apple-system,sans-serif;overflow-x:clip}}
main{{max-width:760px;margin:0 auto;padding:18px 16px 40px}}
h1{{font-size:32px;line-height:1.05;margin:4px 0 4px}}h2{{font-size:20px;margin:26px 0 10px}}h3{{margin:0 0 8px;color:var(--c);font-size:18px}}
.note,small{{color:var(--mute);font-size:14px}}.up{{color:#b45cff}}.down{{color:#ff3bc1}}
.big{{font-size:44px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin:10px 0 2px}}
.row{{display:flex;flex-wrap:wrap;gap:8px 22px;font-size:15px}}.row b{{font-variant-numeric:tabular-nums}}
.l3{{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 12px;margin:0 0 8px;border:1px solid var(--line);border-left:3px solid var(--mute);border-radius:10px;background:#ffffff06}}
.l3.up{{border-left-color:#b45cff}}.l3.down{{border-left-color:#ff3bc1}}.l3 small{{display:block}}.l3>b{{white-space:nowrap;font-size:17px}}
.ch{{border:1px solid var(--line);border-radius:8px;background:#0a090b;padding:6px}}.ch svg{{display:block}}.ch text{{font:600 11px system-ui,sans-serif}}
.tm{{border:1px solid var(--line);border-left:3px solid var(--c);border-radius:12px;padding:12px 14px;margin:0 0 10px;background:#ffffff06}}
.tm ul{{list-style:none;margin:0 0 6px;padding:0}}.tm li{{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line);font-size:14px}}
.tm li:first-child{{border-top:0}}.tm p{{margin:4px 0 0;font-size:14px;color:#d7cfdd}}.tm p b{{color:var(--c)}}
.warn{{border:1px solid #7a2eff55;background:#7a2eff12;border-radius:10px;padding:10px 12px;font-size:14px}}
</style></head><body><main>
<p class="note">Practice only · read-only snapshot</p>
<h1>Crew Command Lite</h1>
<p class="note">Desk updated {when(upd, "dhm")} · open trades: {len(opn)}</p>
<div class="big {cl(net)}">{usd(budget + net)}</div>
<div class="row"><span>{"Today" if today==dt.date.today().isoformat() else "Last trading day"} <b class="{cl(day)}">{money(day)}</b></span><span>All time <b class="{cl(net)}">{money(net)}</b></span><span>Gold <b>{usd(cfd.get("price"))}</b></span></div>
<h2>Last 3 trades <span class="{cl(s3)}">{money(s3) if last3 else ""}</span></h2>
{l3}
<h2>Gold, last 6 hours</h2>
<div class="ch">{chart(cfd.get("candles"))}</div>
<p class="note">Desk futures prices in CFD dollars, about 10 minutes behind.</p>
<h2>The teams today</h2>
{"".join(team(*t, w) for t in TEAMS)}
{wk}
<p class="warn">The full Crew Command needs iOS 26.2 or later. This page refreshes with every desk run; the bots keep trading (practice) either way.</p>
</main>
<script>{{const o={{hm:{{hour:'2-digit',minute:'2-digit'}},dhm:{{weekday:'short',hour:'2-digit',minute:'2-digit'}}}};
for(const el of document.querySelectorAll('[data-t]')){{try{{el.textContent=new Date(+el.dataset.t*1000).toLocaleString(undefined,o[el.dataset.f]||o.hm)}}catch(_){{}}}}}}</script>
</body></html>
"""


if __name__ == "__main__":
    out = os.path.join(ROOT, "page-lite")
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "index.html"), "w").write(build(trades(sys.argv[1] if len(sys.argv) > 1 else None)))
    print("wrote", os.path.join(out, "index.html"))
