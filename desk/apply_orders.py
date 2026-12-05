#!/usr/bin/env python3
"""Apply orders given to the agents (from the Crew Command page) to desk/settings.json.

Reads a JSON list of {"id", "type", "value", "at"} from a file and prints a JSON list of
{"id", "status": "applied" | "rejected", "why"} to stdout. Only these changes exist,
each checked against fixed limits; anything else is rejected:

  assign                    "<agent>:<ticker>", e.g. "I:MSFT" (agent J A R V I or S)
  target_r                  1, 1.5, 2 or 3
  stop_rule                 or-mid or or-low
  max_loss                  10-200 USD
  budget                    500-50000 USD (practice account)

    python3 -I desk/apply_orders.py orders.json
"""

import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from desk import AGENTS, SETTINGS, load_settings  # noqa: E402

TICKER = re.compile(r"^[A-Z][A-Z.\-]{0,5}$")


def apply(st, o):
    t, v = o.get("type"), o.get("value")
    if t == "assign":
        k, _, s = str(v or "").upper().partition(":")
        k, s = k.strip(), s.strip()
        if k not in AGENTS:
            return "unknown agent"
        if not TICKER.match(s):
            return "bad ticker"
        st["agents"][k] = s
        return None
    try:
        n = float(v)
    except (TypeError, ValueError):
        n = None
    if t == "target_r":
        if n not in (1, 1.5, 2, 3):
            return "target must be 1, 1.5, 2 or 3R"
        st["target_r"] = n
    elif t == "stop_rule":
        if v not in ("or-mid", "or-low"):
            return "stop must be or-mid or or-low"
        st["stop_rule"] = v
    elif t == "max_loss":
        if n is None or not 10 <= n <= 200:
            return "max loss must be 10-200"
        st["max_loss"] = round(n)
    elif t == "budget":
        if n is None or not 500 <= n <= 50000:
            return "account must be 500-50000"
        st["budget"] = round(n)
    else:
        return "unknown order"
    return None


def main():
    with open(sys.argv[1]) as fh:
        orders = json.load(fh)
    st = load_settings()
    out = []
    orders = orders if isinstance(orders, list) else []
    orders = sorted(orders, key=lambda o: str((o or {}).get("at") or "") if isinstance(o, dict) else "")  # oldest first; the latest wins
    for o in orders:
        why = apply(st, o if isinstance(o, dict) else {})
        out.append({"id": (o or {}).get("id"), "status": "rejected" if why else "applied", "why": why})
    st.pop("watch", None)  # derived from the agents
    with open(SETTINGS, "w") as fh:
        json.dump(st, fh, indent=1)
        fh.write("\n")
    print(json.dumps(out))


if __name__ == "__main__":
    main()
