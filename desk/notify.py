"""Jarvis: short Telegram updates about the practice desk.

Compares the previous page/trading.json (from git HEAD) with the new one and sends a
message only when something new happened: a new signal, a trade that closed (TP, SL or
end of session), an open trade that moved by at least half a risk unit since the last run, and each session's day result,
or the Crew League has news (a new leader, a milestone, a winner).
New trades, closed trades and day results also come as a voice message (desk/voice.py).

Usage: python3 -I desk/notify.py [OLD.json NEW.json] [--dry]
(no files: git HEAD's page/trading.json vs the current one; desk/embed.py runs it that way)
       python3 -I desk/notify.py --chats   (chat ids of people who wrote to the bot)
       python3 -I desk/notify.py --test    (sends one test message and one voice message)
Reads TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID from the environment. Without them, or
with --dry, it only prints the message. It only calls sendMessage, sendVoice and getUpdates: it cannot trade.
Practice only: nothing here connects to a broker.
"""
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

SESS = (("asia", "Tokyo"), ("europe", "London"), ("newyork", "New York"), ("weekend", "Weekend"))


def usd(x):
    return f"${x:,.2f}"


def money(x):
    return ("+" if x >= 0 else "−") + f"${abs(x):,.0f}"


def side(s):
    return "SELL" if s.get("side") == "short" else "BUY"


def pnl(s, px):
    d = 1 if s.get("side") != "short" else -1
    return d * (px - s["entry"]) * (s.get("oz") or 0)


def r_of(s, px):
    risk = abs(s["entry"] - s["stop"]) or 1
    d = 1 if s.get("side") != "short" else -1
    return d * (px - s["entry"]) / risk


def rr(x):
    return f"{x + 0.0:+.1f}R".replace("-", "−") if round(x, 1) else "0.0R"


def key(sess, s):
    return (sess.get("day"), s.get("n"))


def pick(d):
    try:
        r = dict((d.get("watch") or [{}])[0])
        w = d.get("weekend") or {}
        if w.get("session"):  # the Weekend team's Bitcoin session (desk/crypto.py)
            r["weekend"] = w["session"]
        r["race"] = race(d)
        return r
    except Exception:
        return {}


def race(d):
    """The Crew League's news (desk/league.py) and what the research team teaches (desk/study.py)."""
    try:
        out = [(e.get("at"), e.get("kind"), e.get("text")) for e in (d.get("league") or {}).get("events") or []]
        for t in (d.get("research") or {}).get("teams") or []:
            x = next((x for x in t.get("studies") or [] if x.get("adopted")), None)
            if x:
                out.append((None, "lesson", f"Research teaches {t['team']}: {x['label']}."))
        return out
    except Exception:
        return []


def race_news(old, new, say):
    """New leaders, milestones, winners and round starts since the last run."""
    out, seen = [], set(old)
    icon = {"start": "🏁", "lead": "👑", "mark": "📈", "title": "🏆", "lesson": "🎓"}
    for e in new:
        if e in seen or e[1] not in icon:
            continue
        out.append(f"{icon[e[1]]} {'' if e[1] == 'lesson' else 'League: '}{e[2]}")
        say.append(re.sub(r"([+−]?)\$([\d,]+)", lambda m: ("minus " if m[1] == "−" else "") + m[2] + " dollars", e[2]))
    return out


def load(p):
    try:
        with open(p) as f:
            return pick(json.load(f))
    except Exception:
        return {}


def spoken(x):
    n = round(abs(x))
    return f"{n:,} dollar{'' if n == 1 else 's'} {'profit' if x > 0 else 'loss'}" if n else "break even"


def events(old, new, say=None):
    """The text lines; new and closed trades and session results also go into `say`, as sentences to speak."""
    out, say = [], [] if say is None else say
    news = race_news(old.get("race") or [], new.get("race") or [], talk := []) if "race" in old else []
    for k, name in SESS:
        o, n = old.get(k) or {}, new.get(k) or {}
        if not n:
            continue
        asset = "Bitcoin" if k == "weekend" else "gold"
        o_sigs = {key(o, s): s for s in o.get("signals") or []}
        o_open = o.get("trade")
        o_keys = set(o_sigs) | ({key(o, o_open)} if o_open else set())
        # new signals (open now, or opened and closed since the last run)
        for s in sorted(([n["trade"]] if n.get("trade") else []) + list(n.get("signals") or []), key=lambda x: x.get("n") or 0):
            if key(n, s) in o_keys:
                continue
            o_keys.add(key(n, s))
            risk = pnl(s, s["stop"])
            gain = pnl(s, s["target"])
            did = "SOLD" if s.get("side") == "short" else "BOUGHT"
            say += [f"New trade. The {name} team {did.lower()} {asset} at {s['entry']:,.0f} dollars.",
                    f"It risks {abs(risk):,.0f} dollars to make {abs(gain):,.0f}."]
            out.append(f"🛸 {name} #{s.get('n')}: bots {did} {asset} at {usd(s['entry'])} · "
                       f"SL {usd(s['stop'])} ({money(risk)}) · TP {usd(s['target'])} ({money(gain)}) · {s.get('shares', '')}")
        # closed trades
        for s in n.get("signals") or []:
            if not s.get("outcome") or s.get("exit") is None:
                continue
            was = o_sigs.get(key(n, s))
            if was and was.get("outcome"):
                continue
            why = {"target": "reached its target", "stop": "was stopped out"}.get(s["outcome"], "closed at the end of the session")
            say += [f"The {name} team's {asset} trade {why}.", f"{spoken(pnl(s, s['exit']))}.".capitalize()]
            how = {"target": "TP hit ✅", "stop": "SL hit ❌"}.get(s["outcome"], "closed at session end")
            if s["outcome"] == "stop" and not s.get("R"):
                how = "stopped at the entry (learned exit) ⚖️"
            elif s["outcome"] == "stop" and s.get("be_stop") is not None and (s.get("R") or -1) > -1:
                how = "out on a structure break (learned exit) ⚖️"
            out.append(f"{name} #{s.get('n')} {side(s).lower()}: {how} at {usd(s['exit'])} · "
                       f"{rr(s.get('R') or 0)} ({money(pnl(s, s['exit']))})")
        # open trade moved by at least half a risk unit since the last run
        t, px = n.get("trade"), (n.get("cfd") or {}).get("price") or n.get("price")
        if t and px and o_open and key(o, o_open) == key(n, t):
            opx = (o.get("cfd") or {}).get("price") or o.get("price")
            if opx and abs(r_of(t, px) - r_of(t, opx)) >= 0.5:
                out.append(f"📈 {name} #{t.get('n')} {side(t).lower()} open: {asset} {usd(px)} · "
                           f"{rr(r_of(t, px))} ({money(pnl(t, px))})")
        # day result once the session is over
        done = [s for s in n.get("signals") or [] if s.get("outcome") and s.get("exit") is not None]
        if done and not n.get("trade") and n.get("phase") == "closed" and o.get("phase") != "closed":
            tot = sum(pnl(s, s["exit"]) for s in done)
            totr = sum(s.get("R") or 0 for s in done)
            say += [f"The {name} team is finished for today, with {len(done)} trade{'s' if len(done) != 1 else ''}.", f"The result is {spoken(tot)}."]
            out.append(f"🏁 {name} day: {len(done)} trade{'s' if len(done) != 1 else ''} · {rr(totr)} ({money(tot)})")
    say += talk
    return out + news


def send(text):
    tok, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not tok or not chat:
        return "no token/chat set: not sent"
    data = urllib.parse.urlencode({"chat_id": chat, "text": text, "disable_web_page_preview": "true"}).encode()
    with urllib.request.urlopen(f"https://api.telegram.org/bot{tok}/sendMessage", data=data, timeout=20) as r:
        return "sent" if json.load(r).get("ok") else "Telegram refused"


def send_voice(text):
    """Speaks the text (desk/voice.py, on this machine) and sends it as a voice message."""
    tok, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not tok or not chat:
        return "voice: no token/chat set: not sent"
    with tempfile.TemporaryDirectory() as d:
        ogg = os.path.join(d, "jarvis.ogg")
        subprocess.run([sys.executable, "-I", os.path.join(os.path.dirname(os.path.abspath(__file__)), "voice.py"), ogg],
                       input=text, text=True, check=True, timeout=300, stdout=subprocess.DEVNULL)
        with open(ogg, "rb") as f:
            audio = f.read()
    b = "jarvis" + os.urandom(12).hex()
    body = (f'--{b}\r\nContent-Disposition: form-data; name="chat_id"\r\n\r\n{chat}\r\n'
            f'--{b}\r\nContent-Disposition: form-data; name="voice"; filename="jarvis.ogg"\r\nContent-Type: audio/ogg\r\n\r\n'
            ).encode() + audio + f"\r\n--{b}--\r\n".encode()
    rq = urllib.request.Request(f"https://api.telegram.org/bot{tok}/sendVoice", data=body,
                                headers={"Content-Type": f"multipart/form-data; boundary={b}"})
    with urllib.request.urlopen(rq, timeout=60) as r:
        return "voice sent" if json.load(r).get("ok") else "voice: Telegram refused"


def chats():
    """Who has written to the bot: chat ids and first names only, never the messages."""
    tok = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not tok:
        return "no token set"
    with urllib.request.urlopen(f"https://api.telegram.org/bot{tok}/getUpdates", timeout=20) as r:
        up = json.load(r).get("result") or []
    c = {}
    for u in up:
        m = u.get("message") or {}
        if (m.get("chat") or {}).get("type") == "private":
            c[m["chat"]["id"]] = str(m["chat"].get("first_name", ""))[:40]
    return json.dumps(c, ensure_ascii=False) if c else "nobody has written to the bot yet"


def test():
    r = send("Jarvis online. Trading updates will arrive here (practice only).")
    return r + ", " + send_voice("Jarvis online.\nI will tell you here how your practice trades are doing.")


def main():
    for flag, f in (("--chats", chats), ("--test", test)):
        if flag in sys.argv:
            try:
                print(f())
            except Exception as e:  # never print the URL: it holds the token
                print("failed:", type(e).__name__, getattr(e, "code", ""))
            return
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    say = []
    if not a:  # default: last committed desk data vs the one desk.py just wrote
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        try:
            old = json.loads(subprocess.run(["git", "-C", root, "show", "HEAD:page/trading.json"],
                                            capture_output=True, check=True).stdout)
            old = pick(old)
        except Exception:
            old = {}
        ev = events(old, load(os.path.join(root, "page", "trading.json")), say)
    elif len(a) == 2:
        ev = events(load(a[0]), load(a[1]), say)
    else:
        sys.exit(__doc__)
    if not ev:
        print("Jarvis: nothing new")
        return
    text = "Jarvis · practice\n" + "\n".join(ev)
    print(text)
    if "--dry" not in sys.argv:
        try:
            print(send(text))
        except Exception as e:  # never print the URL: it holds the token
            print("not sent:", type(e).__name__)
        if say:  # the text is already out: a voice problem never costs a message
            try:
                print(send_voice("\n".join(["Jarvis here."] + say)))
            except Exception as e:
                print("voice not sent:", type(e).__name__)
    elif say:
        print("spoken:", " ".join(say))


if __name__ == "__main__":
    main()
