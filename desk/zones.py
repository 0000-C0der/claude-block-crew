"""Higher-timeframe fair value gaps for the gold teams (practice only).

The user's TradingView chart runs "FVG/iFVG" with the 15m, 1h, 4h and daily timeframes, mitigation
on a close, 300 bars back and 10 zones each. This is the desk's own version of that idea (the
indicator's code is not used):

  FVG    three candles of a timeframe where the third candle's low is above the first one's high
         (bullish: a gap the price left going up, support) or its high below the first one's low
         (bearish: resistance). The zone is the gap between them. It exists once the third candle closed.
  iFVG   an FVG that a 5-minute candle closes through (all the way past its far side) flips: a
         bullish FVG closed under becomes resistance, a bearish one closed over becomes support.
         An iFVG closed back through is gone.

Higher-timeframe candles are built from the desk's 5-minute spot candles, on the gold day
(18:00 New York): 15m and 1h on the clock, 4h at 18, 22, 02, 06, 10, 14 New York, the day 18:00-17:00.
Up to MAX_ZONES live zones per timeframe and kind; zones older than LOOKBACK candles of their timeframe
are dropped. Everything is known only from candles that had closed by then (nothing looks ahead).
Standard library only.
"""

import bisect
import datetime
import zoneinfo

NY = zoneinfo.ZoneInfo("America/New_York")
TFS = (("15m", 15), ("1h", 60), ("4h", 240), ("D", 1440))
MAX_ZONES = 10
LOOKBACK = 300
MIN_GAP = 0.30   # $: smaller gaps are noise on gold

INDEX = {}       # asset -> Zones (the desk fills "gold" from its spot candles)


def _bucket(t, mins):
    """Start time of the higher-timeframe candle that the 5-minute candle at t belongs to."""
    if mins <= 60:
        return t - t % (mins * 60)
    d = datetime.datetime.fromtimestamp(t, NY)
    day0 = d.replace(hour=18, minute=0, second=0, microsecond=0)
    if d < day0:
        day0 -= datetime.timedelta(days=1)
    if mins == 1440:
        return int(day0.timestamp())
    k = int((d - day0).total_seconds() // (mins * 60))
    return int((day0 + datetime.timedelta(minutes=k * mins)).timestamp())


def candles(bars, mins):
    """[(start, end, o, h, l, c)] of one timeframe from 5-minute [t, o, h, l, c]; end = last 5-minute close time."""
    out, cur = [], None
    for t, o, h, l, c in bars:
        k = _bucket(t, mins)
        if cur and cur[0] == k:
            cur[1], cur[3], cur[4], cur[5] = t + 300, max(cur[3], h), min(cur[4], l), c
        else:
            if cur:
                out.append(tuple(cur))
            cur = [k, t + 300, o, h, l, c]
    if cur:
        out.append(tuple(cur))
    return out


class Zones:
    """The live zones at every 5-minute candle: snapshot(t) gives those known at the close of the candle at t."""

    def __init__(self, bars):
        bars = sorted(b for b in bars if b and not b[0] % 300)
        self.times = [b[0] for b in bars]
        made = []   # (known at, tf, dir, top, bottom, born)
        for tf, mins in TFS:
            cs = candles(bars, mins)
            for i in range(2, len(cs)):
                a, c = cs[i - 2], cs[i]
                # a candle that has not finished yet (the last one) is not a candle yet
                if i == len(cs) - 1 and c[0] + mins * 60 > bars[-1][0] + 300:
                    continue
                known = c[0] + mins * 60
                if c[4] > a[3] + MIN_GAP:
                    made.append((known, tf, "up", c[4], a[3], i))
                elif c[3] < a[4] - MIN_GAP:
                    made.append((known, tf, "down", a[4], c[3], i))
        made.sort()
        self.snaps = []
        live = []   # dicts: tf, kind "fvg"/"ifvg", dir "up" (support) / "down" (resistance), top, bottom, born, since
        j = 0
        for t, o, h, l, c in bars:
            while j < len(made) and made[j][0] <= t + 300:
                kn, tf, d, top, bot, born = made[j]
                live.append({"tf": tf, "kind": "fvg", "dir": d, "top": top, "bottom": bot, "since": kn, "born": born})
                j += 1
            keep = []
            for z in live:
                if z["kind"] == "fvg":
                    if z["dir"] == "up" and c < z["bottom"]:
                        z = dict(z, kind="ifvg", dir="down", since=t + 300)
                    elif z["dir"] == "down" and c > z["top"]:
                        z = dict(z, kind="ifvg", dir="up", since=t + 300)
                elif (z["dir"] == "down" and c > z["top"]) or (z["dir"] == "up" and c < z["bottom"]):
                    continue   # an iFVG closed back through: gone
                keep.append(z)
            live = self._trim(keep, t)
            self.snaps.append(tuple((z["tf"], z["kind"], z["dir"], z["top"], z["bottom"], z["since"]) for z in live))

    @staticmethod
    def _trim(zs, t):
        out, seen = [], {}
        for z in sorted(zs, key=lambda z: -z["since"]):
            mins = dict(TFS)[z["tf"]]
            if t - z["since"] > LOOKBACK * mins * 60:
                continue
            k = (z["tf"], z["kind"])
            seen[k] = seen.get(k, 0) + 1
            if seen[k] <= MAX_ZONES:
                out.append(z)
        return out

    def snapshot(self, t):
        """Zones live after the 5-minute candle starting at t closed (or the last one before t)."""
        i = bisect.bisect_right(self.times, t) - 1
        return self.snaps[i] if i >= 0 else ()

    def bias(self, t, tfs=("1h", "4h")):
        """'up' / 'down': the side of the newest zone event (an FVG made or flipped) on those timeframes before t."""
        zs = [z for z in self.snapshot(t - 300) if z[0] in tfs]
        if not zs:
            return None
        return max(zs, key=lambda z: z[5])[2]


def load(bars, asset="gold"):
    INDEX[asset] = Zones(bars) if bars else None
    return INDEX[asset]


def get(S):
    """The zones for a session's asset (gold only; Bitcoin has none)."""
    return INDEX.get("gold") if S.get("asset", "gold") == "gold" else None


def live(asset="gold", t=None, price=None, near=60.0):
    """The zones to draw on the app's chart now: within `near` dollars of the price."""
    Z = INDEX.get(asset)
    if not Z or not Z.times:
        return []
    t = Z.times[-1] if t is None else t
    out = []
    for tf, kind, d, top, bot, since in Z.snapshot(t):
        if price is not None and (bot > price + near or top < price - near):
            continue
        out.append({"tf": tf, "kind": kind, "dir": d, "top": round(top, 2), "bottom": round(bot, 2), "since": since})
    return out
