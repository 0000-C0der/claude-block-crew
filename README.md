# Block Crew

A Claude Code mod that gives a session a futuristic neon look and a **Block Crew** panel: five blocky voxel worker bots (ORE, FLUX, BOLT, NOVA, GRIT) who stand idle, waiting for work.

- **Theme** (desktop and mobile apps, dark mode): a scrolling neon grid horizon with floating voxel cubes, neon colors, and square block-style message bubbles.
- **Crew panel**: when Claude starts a subagent, the first idle bot picks up the job, shows its name and swings a glowing pickaxe. When the job finishes the bot hops and shows a green **✓ DONE** block (or a red **✗ FAILED**) for 8 seconds, then returns to **IDLE**.
- **`/crew`** reopens the panel. In a plain terminal the panel shows as a text list.

## Demo page

`page/index.html` is **Crew Command**, a black-hole trading console you can open in any browser, phone included, or add to your home screen. Its five agents orbit a black hole and run a **practice** day-trading desk on a small US watchlist (AAPL, NVDA, TSLA, JPM, XOM, UNH, SPY):

- **SCOUT** checks each chart for an opening-range breakout.
- **WIRE** collects the watchlist's headlines.
- **PLAN** sets the stop (range midpoint), the target (2× the risk) and flat-by 15:55 New York.
- **ORACLE** replays each plan 10,000 times from the stock's last 60 days, plus every past time the setup fired.
- **GUARD** sizes it to a $5,000 practice account (max $50 loss a trade) and checks the limits.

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
