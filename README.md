# Block Crew

A Claude Code mod that gives a session a futuristic neon look and a **Block Crew** panel: five blocky voxel worker bots (ORE, FLUX, BOLT, NOVA, GRIT) who stand idle, waiting for work.

- **Theme** (desktop and mobile apps, dark mode): a scrolling neon grid horizon with floating voxel cubes, neon colors, and square block-style message bubbles.
- **Crew panel**: when Claude starts a subagent, the first idle bot picks up the job, shows its name and swings a glowing pickaxe. When the job finishes the bot hops and shows a green **✓ DONE** block (or a red **✗ FAILED**) for 8 seconds, then returns to **IDLE**.
- **`/crew`** reopens the panel. In a plain terminal the panel shows as a text list.

## Demo page

`page/index.html` is **Crew Command**, a black-hole trading console you can open in any browser, phone included, or add to your home screen. Six agent stars orbit the black hole and run a **practice** day-trading desk on a small US watchlist:

- **J** (scout) checks each chart for an opening-range breakout.
- **A** (wire) collects the watchlist's headlines.
- **R** (planner) sets entry, stop and target, and plans ahead for stocks still waiting to break out.
- **V** (oracle) replays each plan 10,000 times from the stock's last 60 days, plus every past time the setup fired.
- **I** (guard) sizes breakouts to the practice account and checks the limits.
- **S** (sentry) watches where an open trade sits between its stop and target.

Tap a star to check in with that agent. The **Outcome** window shows how the selected trade most likely ends: a fan of the 10,000 replays with entry, stop and target, and the odds of each ending. In the Claude version of the page you can also talk to each agent and give orders (add or drop a stock, target 1–3R, stop rule, max loss, account size). Orders wait in a queue and `desk/apply_orders.py` applies them, within fixed limits, at the next desk run. Settings live in `desk/settings.json`.

**Live data.** The desk runs on weekdays at 6:37 Nuremberg time and every hour at :47 from 9:47 to 15:47 New York time. Each run pushes fresh prices, breakouts and odds into the page's database, so an open page updates by itself. In the Claude version, the **⟳ live** button (or asking an agent for fresh data) starts a run right away; results arrive in about 3 minutes. Prices are free Yahoo data, which can be up to 15 minutes delayed. When the market is closed, the last close is shown.

**Home screen.** Open https://0000-c0der.github.io/claude-block-crew/page/ in Safari (iPhone) or Chrome (Android), not inside another app, and tap **Install app**.

Tap a stock to see its live TradingView chart (on GitHub Pages), or open it in TradingView.

`desk/desk.py` runs those steps with the tools in `vendor/day-trader-skill` (a reviewed, pinned copy of [Jakeschincariol/day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill), MIT) and writes `page/trading.json`; `desk/embed.py` copies the data into the page.

**Practice only.** Nothing here is connected to a broker, so no real money can move. Prices are free, delayed and unofficial. The odds are a simulation, not a prediction. Most day traders lose money. Not financial advice.

## Install

At the prompt of a terminal Claude Code session:

```
/plugin install block-crew --marketplace 0000-C0der/claude-block-crew
```

Answer `y` to add the marketplace, then pick a scope (user scope is first; press Enter).

From a shell:

```
claude plugin install block-crew --marketplace 0000-C0der/claude-block-crew
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `0000-C0der/claude-block-crew`, then **Add plugin**.

This repository is private: installing works only for people who can read it on GitHub and whose machine already has a git credential for github.com (an SSH key, or `gh auth login` then `gh auth setup-git`).

## License

MIT
