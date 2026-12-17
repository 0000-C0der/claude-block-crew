"""Smart-money set-ups for the method lab (practice only): liquidity sweep, fair value gap (FVG),
inverse fair value gap (IFVG), order block (OB) and market structure break (MSB / CHoCH).

The ideas follow the open-source smart-money-concepts library (github.com/joshyattridge/
smart-money-concepts, MIT), rewritten here with the standard library and with one rule that
library does not keep: nothing looks ahead. A set-up only uses 5-minute bars that have already
closed, a swing point only counts two bars after it formed, and a limit fill that touches the
stop in the same bar counts as a loss. The lab (desk/lab.py) tests these like every other
method, walk-forward on unseen days; a team only trades one if it holds up there.

  sweep  a bar pokes past the range high (low) and closes back inside: liquidity taken, trade
         back the other way at the close; stop just past the poke
  fvg    a candle closes out of the range and leaves a gap between the bars before and after it;
         buy (sell) when the price comes back into the gap; stop past the first bar of the gap
  ifvg   a gap in one direction that a later close goes clean through flips: trade the new
         direction at that close; stop past the swing since the gap formed
  ob     the last opposite candle before a close out of the range is the order block: buy (sell)
         when the price comes back to it; stop past the block
  msb    after lower highs (higher lows), a close over the last swing high (under the last swing
         low) breaks the structure: trade with the break at the close; stop past the last swing

The user's own TradingView tools, as the desk's own versions (desk/zones.py; their code is not used):
  htf    FVG/iFVG on the 1h, 4h and daily candles: a 5-minute candle dips into a support zone (a
         bullish FVG, or a bearish one closed through: an iFVG) and closes back above it: buy at the
         close, stop under the zone (sell the same way at resistance). Each zone once a session
  htf15  the same on the 15-minute and 1-hour zones
  msbob  MSB-OB (zigzag 9, fib 0.33): a close past the last swing high by a third of the swing
         (h0 > h1 + 0.33 x (h1 - l0)) is a market structure break; the last opposite candle of
         the leg is the order block: buy (sell) when the price comes back to it; stop past the block
"""

import zones
from learn import protect, re_step, re_watch, stop_R

MODES = ("sweep", "fvg", "ifvg", "ob", "msb", "htf", "htf15", "msbob")
HTF_TFS = {"htf": ("1h", "4h", "D"), "htf15": ("15m", "1h")}
ZZ_LEN, FIB = 9, 0.33   # the user's MSB-OB settings
MIN_RISK = 1.0      # $ per ounce: tighter stops are noise on 5-minute gold
MAX_WAIT = 24       # bars a waiting gap or block stays valid (2 hours)
SWING = 2           # bars on each side of a swing point

LABELS = {
    "sweep": "liquidity sweep of the first %d min (poke out, close back in)",
    "fvg": "fair value gap retest after a break of the first %d min",
    "ifvg": "inverse fair value gap (a gap closed through) after the first %d min",
    "ob": "order block retest after a break of the first %d min",
    "msb": "market structure break (change of character) after the first %d min",
    "htf": "1h/4h/daily FVG or iFVG retest (your TradingView zones) after the first %d min",
    "htf15": "15m/1h FVG or iFVG retest (your TradingView zones) after the first %d min",
    "msbob": "MSB-OB order block retest (zigzag 9, fib 0.33) after the first %d min",
}
KIND = {"sweep": "liquidity sweep", "fvg": "FVG retest", "ifvg": "inverse FVG", "ob": "order block retest",
        "msb": "structure break", "htf": "HTF zone retest", "htf15": "15m/1h zone retest", "msbob": "MSB-OB retest"}


def label(m):
    side = {"both": "buys and sells", "long": "buys only", "short": "sells only"}[m["sides"]]
    return "%s · stop past the set-up · target %gR · %s · up to %d a session" % (
        LABELS[m["mode"]] % (m["range"] * 5), m["target_r"], side, m["max"])


def _bull(b):
    return b["c"] > b["o"]


def _bear(b):
    return b["c"] < b["o"]


def run(D, st, S, m, max_setups):
    """Same result shape as europe.run_rule: "signals" (finished) and the open one or the status."""
    orb, mode, R = m["range"], m["mode"], float(m.get("target_r", st["target_r"]))
    max_setups = min(max_setups, m.get("max", max_setups))
    hi = max(b["h"] for b in D[:orb])
    lo = min(b["l"] for b in D[:orb])
    s = {"high": hi, "low": lo, "status": "waiting", "signals": [], "armed": True}
    cur, watch = None, None
    pend = []        # waiting limit orders: {"side", "entry", "stop", "until"}
    gaps = []        # ifvg: gaps not yet closed through: {"dir", "top", "bottom", "k"}
    swh, swl = [], []  # confirmed swing highs / lows: (bar, level)
    used = set()
    broke = {"long": False, "short": False}
    Z = zones.get(S) if mode in HTF_TFS else None
    if mode in HTF_TFS and Z is None:
        max_setups = 0   # no zones (not gold, or no history): this method has nothing to trade
    zz = {"dir": 0, "ext": None, "highs": [], "lows": []}   # msbob: the zigzag's confirmed swings (bar, level)

    def allowed(side):
        return m.get("sides", "both") in ("both", side)

    def open_(side, entry, stop, i, bar):
        risk = entry - stop if side == "long" else stop - entry
        if risk < MIN_RISK or not allowed(side):
            return None
        tgt = entry + R * risk if side == "long" else entry - R * risk
        return {"n": len(s["signals"]) + 1, "side": side, "bar": bar, "chk": i + 1, "entry": entry, "stop": stop,
                "target": tgt, "risk": risk, "kind": KIND[mode]}

    def close(c, status, px, r):
        c.update(status=status, exit=px, R=r)
        s["signals"].append(c)

    for i in range(len(D)):
        b = D[i]
        # swings confirm SWING bars late (no peeking)
        k = i - SWING
        if k >= SWING:
            win = D[k - SWING:k + SWING + 1]
            if all(D[k]["h"] > x["h"] for x in win if x is not D[k]):
                swh.append((k, D[k]["h"]))
            if all(D[k]["l"] < x["l"] for x in win if x is not D[k]):
                swl.append((k, D[k]["l"]))
        if mode == "msbob" and i >= ZZ_LEN - 1:  # zigzag: a new 9-bar high turns it up, a new 9-bar low down
            win = D[i - ZZ_LEN + 1:i + 1]
            nh, nl = b["h"] >= max(x["h"] for x in win), b["l"] <= min(x["l"] for x in win)
            if nh and not nl and zz["dir"] != 1:
                if zz["dir"] == -1 and zz["ext"]:
                    zz["lows"].append(zz["ext"])   # the down leg's low is now a swing low
                zz["dir"], zz["ext"] = 1, (i, b["h"])
            elif nl and not nh and zz["dir"] != -1:
                if zz["dir"] == 1 and zz["ext"]:
                    zz["highs"].append(zz["ext"])
                zz["dir"], zz["ext"] = -1, (i, b["l"])
            elif zz["dir"] == 1 and b["h"] > zz["ext"][1]:
                zz["ext"] = (i, b["h"])
            elif zz["dir"] == -1 and b["l"] < zz["ext"][1]:
                zz["ext"] = (i, b["l"])
        if mode == "ifvg" and i >= 2:  # every gap in the session, to watch for a close through it
            a, c2 = D[i - 2], D[i]
            if a["h"] < c2["l"]:
                gaps.append({"dir": "up", "top": c2["l"], "bottom": a["h"], "k": i})
            elif a["l"] > c2["h"]:
                gaps.append({"dir": "down", "top": a["l"], "bottom": c2["h"], "k": i})
        if i < orb:
            continue
        if cur is not None:  # manage the open trade
            up = cur["side"] == "long"
            hs = b["l"] <= cur["stop"] if up else b["h"] >= cur["stop"]
            ht = b["h"] >= cur["target"] if up else b["l"] <= cur["target"]
            if hs:
                close(cur, "stop", cur["stop"], stop_R(cur))
                if st.get("rebreak") and cur.get("be") and not cur.get("re"):
                    watch = re_watch(cur, b)
                cur = None
            elif ht:
                close(cur, "target", cur["target"], R)
                cur = None
            else:
                protect(cur, b, st, D, i)
            continue
        if watch and len(s["signals"]) < max_setups and i < S["entry_until"]:  # the re-entry lesson
            got = re_step(watch, b)
            if got == "gone":
                watch = None
            elif got:
                entry, stop = got
                cur = {"n": len(s["signals"]) + 1, "side": watch["side"], "bar": i + 1, "chk": i + 1, "entry": entry,
                       "stop": stop, "target": watch["target"], "risk": abs(entry - stop), "kind": KIND[mode], "re": watch["after"]}
                watch = None
                continue
        if len(s["signals"]) >= max_setups or i >= S["entry_until"]:
            continue
        # waiting limit orders (fvg, ob): filled when the price comes back
        for p in list(pend):
            if i > p["until"]:
                pend.remove(p)
                continue
            up = p["side"] == "long"
            if (b["l"] <= p["entry"]) if up else (b["h"] >= p["entry"]):
                px = min(p["entry"], b["o"]) if up else max(p["entry"], b["o"])
                c = open_(p["side"], px, p["stop"], i, i)
                pend.clear()
                if c:
                    if (b["l"] <= c["stop"]) if up else (b["h"] >= c["stop"]):
                        close(c, "stop", c["stop"], -1.0)  # same bar: count the loss
                    else:
                        cur = c
                break
        if cur is not None or len(s["signals"]) >= max_setups:
            continue
        new = None
        if mode == "sweep":
            if b["h"] > hi and lo <= b["c"] < hi:
                new = open_("short", b["c"], b["h"], i, i + 1)
            elif b["l"] < lo and lo < b["c"] <= hi:
                new = open_("long", b["c"], b["l"], i, i + 1)
        elif mode in ("fvg", "ob"):
            side = "long" if b["c"] > hi else "short" if b["c"] < lo else None
            if side and not broke[side]:
                broke[side] = True  # the first close out of the range on that side sets it up
                if mode == "ob":
                    for j in range(i - 1, max(-1, i - 7), -1):
                        ob = D[j]
                        if (side == "long" and _bear(ob)) or (side == "short" and _bull(ob)):
                            if side == "long" and ob["h"] < b["c"]:
                                pend[:] = [{"side": "long", "entry": ob["h"], "stop": ob["l"], "until": i + MAX_WAIT}]
                            elif side == "short" and ob["l"] > b["c"]:
                                pend[:] = [{"side": "short", "entry": ob["l"], "stop": ob["h"], "until": i + MAX_WAIT}]
                            break
            if mode == "fvg" and i >= orb + 1:
                a, mid = D[i - 2], D[i - 1]
                if a["h"] < b["l"] and _bull(mid) and mid["c"] > hi and ("fvg", i) not in used:
                    used.add(("fvg", i))
                    pend[:] = [{"side": "long", "entry": b["l"], "stop": a["l"], "until": i + MAX_WAIT}]
                elif a["l"] > b["h"] and _bear(mid) and mid["c"] < lo and ("fvg", i) not in used:
                    used.add(("fvg", i))
                    pend[:] = [{"side": "short", "entry": b["h"], "stop": a["h"], "until": i + MAX_WAIT}]
        elif mode == "ifvg":
            for g in list(gaps):
                if i - g["k"] > MAX_WAIT:
                    gaps.remove(g)
                elif g["dir"] == "down" and b["c"] > g["top"] and g["k"] < i:
                    gaps.remove(g)
                    new = open_("long", b["c"], min(x["l"] for x in D[g["k"] - 2:i + 1]), i, i + 1)
                    break
                elif g["dir"] == "up" and b["c"] < g["bottom"] and g["k"] < i:
                    gaps.remove(g)
                    new = open_("short", b["c"], max(x["h"] for x in D[g["k"] - 2:i + 1]), i, i + 1)
                    break
        elif mode in HTF_TFS:  # a dip into a higher-timeframe zone that closes back out: in at the close
            for tf, kind, d, top, bot, since in Z.snapshot(b["t"] - 300):
                if tf not in HTF_TFS[mode] or (tf, top, bot) in used:
                    continue
                if d == "up" and b["l"] <= top and b["c"] > top and b["l"] > bot:
                    new = open_("long", b["c"], bot, i, i + 1)
                elif d == "down" and b["h"] >= bot and b["c"] < bot and b["h"] < top:
                    new = open_("short", b["c"], top, i, i + 1)
                if new:
                    used.add((tf, top, bot))
                    new["zone"] = {"tf": tf, "kind": kind, "top": round(top, 2), "bottom": round(bot, 2)}
                    break
        elif mode == "msbob":
            H, L = zz["highs"], zz["lows"]
            if H and L and L[-1][0] > H[-1][0] and ("bu", H[-1][0]) not in used:
                h1, l0 = H[-1], L[-1]
                if b["c"] > h1[1] + FIB * (h1[1] - l0[1]):
                    used.add(("bu", h1[0]))
                    for j in range(i - 1, l0[0] - 1, -1):   # the last down candle of the leg up: the bullish order block
                        if _bear(D[j]) and D[j]["h"] < b["c"]:
                            pend[:] = [{"side": "long", "entry": D[j]["h"], "stop": D[j]["l"], "until": i + MAX_WAIT}]
                            break
            if H and L and H[-1][0] > L[-1][0] and ("be", L[-1][0]) not in used:
                l1, h0 = L[-1], H[-1]
                if b["c"] < l1[1] - FIB * (h0[1] - l1[1]):
                    used.add(("be", l1[0]))
                    for j in range(i - 1, h0[0] - 1, -1):
                        if _bull(D[j]) and D[j]["l"] > b["c"]:
                            pend[:] = [{"side": "short", "entry": D[j]["l"], "stop": D[j]["h"], "until": i + MAX_WAIT}]
                            break
        elif mode == "msb":
            if len(swh) >= 2 and swh[-1][1] < swh[-2][1] and b["c"] > swh[-1][1] and ("h", swh[-1][0]) not in used and swl:
                used.add(("h", swh[-1][0]))
                new = open_("long", b["c"], swl[-1][1], i, i + 1)
            elif len(swl) >= 2 and swl[-1][1] > swl[-2][1] and b["c"] < swl[-1][1] and ("l", swl[-1][0]) not in used and swh:
                used.add(("l", swl[-1][0]))
                new = open_("short", b["c"], swh[-1][1], i, i + 1)
        if new:
            cur = new
    if cur and len(D) >= S["bars"]:
        c = D[S["last"]]["c"]
        sgn = 1 if cur["side"] == "long" else -1
        close(cur, "close", c, sgn * (c - cur["entry"]) / cur["risk"])
        cur = None
    if cur:
        s.update(cur, status="triggered")
    elif len(s["signals"]) < max_setups and len(D) <= S["entry_until"]:
        s["status"] = "waiting"
    elif s["signals"]:
        s.update(s["signals"][-1])
    else:
        s["status"] = "expired"
    return s
