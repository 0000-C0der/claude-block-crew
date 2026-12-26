"""Spot gold (XAU/USD) for the desk: the same 5-minute candles the app shows (Twelve Data).

The desk cannot call Twelve Data itself (it has no key and the host is not reachable from here), so
each desk run first asks the Twelve Data connector for the latest candles and saves the answer to
a file; `merge` reads such files into a history kept in desk/spot/, one small file per UTC day, so
only today's file changes from run to run. `bars` returns that history in the form fetch_bars uses.

Twelve Data dates forex candles in Sydney time; they are converted to UTC here. While gold is shut
(weekends, market holidays and the daily 17:00-18:00 New York break) the feed keeps printing filler candles: those
are dropped. Standard library only.
"""

import datetime
import glob
import json
import os
import re
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, "spot")
SYD, NY, UTC = ZoneInfo("Australia/Sydney"), ZoneInfo("America/New_York"), datetime.timezone.utc
KEEP_DAYS = 75
ROW = re.compile(r"^(\d{4}-\d\d-\d\d \d\d:\d\d):\d\d;([\d.]+);([\d.]+);([\d.]+);([\d.]+)")


def holiday(d):
    """Is gold shut all day on this date? New Year's Day, Good Friday and Christmas Day (on the Monday when
    New Year's Day or Christmas falls on a Sunday, on the Friday when Christmas falls on a Saturday).
    Days with only an early close still trade."""
    if (d.month, d.day) in ((1, 1), (12, 25)):
        return True
    if d.weekday() == 0 and (d.month, d.day) in ((1, 2), (12, 26)):
        return True
    if d.weekday() == 4 and (d.month, d.day) == (12, 24):
        return True
    a, (b, c) = d.year % 19, divmod(d.year, 100)  # Easter Sunday (Gregorian calendar)
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    k = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * k) // 451
    mo, dy = divmod(h + k - 7 * m + 114, 31)
    return d == datetime.date(d.year, mo, dy + 1) - datetime.timedelta(days=2)


def shut(t):
    """Is this moment inside a market holiday? Gold's day runs from 18:00 to 17:00 New York."""
    return holiday((datetime.datetime.fromtimestamp(t, NY) + datetime.timedelta(hours=6)).date())


def gold_open(t):
    """Gold CFDs trade Sunday 18:00 to Friday 17:00 New York, with a 17:00-18:00 break each day and the
    market holidays above."""
    if shut(t):
        return False
    d = datetime.datetime.fromtimestamp(t, NY)
    wd, m = d.weekday(), d.hour * 60 + d.minute
    if wd == 5:
        return False
    if wd == 6:
        return m >= 1080
    if wd == 4:
        return m < 1020
    return m < 1020 or m >= 1080


def parse(path):
    """Candles from a saved Twelve Data answer (its JSON {"result": text}, or the text itself)."""
    raw = open(path, encoding="utf-8").read()
    if os.path.getsize(path) > 5_000_000:
        raise ValueError("spot file too large")
    try:
        j = json.loads(raw)
        raw = j.get("result", "") if isinstance(j, dict) else ""
    except ValueError:
        pass
    out = {}
    for ln in str(raw).splitlines():
        m = ROW.match(ln.strip())
        if not m:
            continue
        local = datetime.datetime.strptime(m.group(1), "%Y-%m-%d %H:%M").replace(tzinfo=SYD)
        t = int(local.timestamp())
        o, h, l, c = (float(x) for x in m.group(2, 3, 4, 5))
        if t % 300 or not (0 < l <= h < 1e6 and l <= o <= h and l <= c <= h) or not gold_open(t):
            continue
        out[t] = (t, round(o, 3), round(h, 3), round(l, 3), round(c, 3))
    return out


def _day(t):
    return datetime.datetime.fromtimestamp(t, UTC).date().isoformat()


def merge(paths, now=None):
    """Add the candles in `paths` to the history; returns how many came in. A newer answer wins
    over an older one for the same candle (the newest candle is still forming)."""
    os.makedirs(DIR, exist_ok=True)
    new = {}
    for p in paths:
        new.update(parse(p))
    by = {}
    for t, b in new.items():
        by.setdefault(_day(t), {})[t] = b
    for day, rows in by.items():
        f = os.path.join(DIR, day + ".json")
        old = {}
        if os.path.exists(f):
            old = {int(b[0]): tuple(b) for b in json.load(open(f))}
        old.update(rows)
        with open(f, "w") as fh:
            json.dump([list(old[t]) for t in sorted(old)], fh, separators=(",", ":"))
    cut = _day((now or datetime.datetime.now(UTC).timestamp()) - KEEP_DAYS * 86400)
    for f in glob.glob(os.path.join(DIR, "*.json")):
        if os.path.basename(f)[:10] < cut:
            os.remove(f)
    return len(new)


def bars():
    """The whole history, oldest first, as (unix time, open, high, low, close)."""
    out = []
    for f in sorted(glob.glob(os.path.join(DIR, "*.json"))):
        out.extend(tuple(b) for b in json.load(open(f)) if not shut(b[0]))
    out.sort()
    return out


def fresh(bs, now=None, max_min=40):
    """Is the newest candle current (or is gold shut anyway)?"""
    now = now or datetime.datetime.now(UTC).timestamp()
    if not bs:
        return False
    if not gold_open(now - 300):
        return True
    return now - bs[-1][0] <= max_min * 60
