#!/usr/bin/env python3
"""Copy page/data.json and page/trading.json into page/index.html's fallback
<script type="application/json"> blocks (ids "seed" and "seed-desk"), so the
page shows the latest data even where it cannot fetch its own files."""
import json, os, re, sys

PAGE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "page")
if len(sys.argv) > 1:
    PAGE = sys.argv[1]

html_path = os.path.join(PAGE, "index.html")
html = open(html_path, encoding="utf-8").read()
for name, tag in (("data.json", "seed"), ("trading.json", "seed-desk")):
    path = os.path.join(PAGE, name)
    if not os.path.exists(path):
        continue
    data = json.load(open(path, encoding="utf-8"))
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    pat = r'(<script type="application/json" id="%s">).*?(</script>)' % tag
    html, n = re.subn(pat, lambda m: m.group(1) + blob + m.group(2), html, count=1, flags=re.S)
    if n != 1:
        sys.exit("no %s block in index.html" % tag)
open(html_path, "w", encoding="utf-8").write(html)
print("embedded into", html_path)

# Jarvis, the Telegram bot: a short message only if something new happened since the last commit
import subprocess
subprocess.run([sys.executable, "-I", os.path.join(os.path.dirname(os.path.abspath(__file__)), "notify.py")])
