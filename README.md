# Block Crew

A Claude Code mod that gives a session a futuristic neon look and a **Block Crew** panel: five blocky voxel worker bots (ORE, FLUX, BOLT, NOVA, GRIT) who stand idle, waiting for work.

- **Theme** (desktop and mobile apps, dark mode): a scrolling neon grid horizon with floating voxel cubes, neon colors, and square block-style message bubbles.
- **Crew panel**: when Claude starts a subagent, the first idle bot picks up the job, shows its name and swings a glowing pickaxe. When the job finishes the bot hops and shows a green **✓ DONE** block (or a red **✗ FAILED**) for 8 seconds, then returns to **IDLE**.
- **`/crew`** reopens the panel. In a plain terminal the panel shows as a text list.

## Demo page

`page/index.html` is **Crew Command**, a black-hole trading console. Six agent stars orbit the black hole; each one owns an asset:

| Desk | Agents | What they trade |
|---|---|---|
| **Gold CFD** (XAU/USD) | J (scout), A (news), R (plan), V (odds), I (sizes and takes the trade) | Shown in gold-CFD dollars per ounce: the maths runs on GLD (a fund that tracks gold) and is converted with the gold-futures/GLD price ratio, so it can be a few dollars off a broker quote |
| **US Dollar** | S | UUP, a fund that tracks the dollar index |

The **Desks** overview shows each asset's price, whether it's waiting or in a trade, the entry/stop/target, and the most likely ending. Tap a star or a desk to check in with that agent. The **Outcome** window shows the 10,000-replay fan chart for that asset. UUP trades thinly, so the dollar desk shows odds only once there are 20 full sessions of 5-minute data.

**Chat in the app.** The Claude version (https://claude.ai/artifact/7xYiYZ7fSqirtJSxw3QqS7) is the app: talk with each agent, give orders (switch an agent to another ticker, target 1–3R, stop rule, max loss), and fetch live data. Add it to your home screen from Safari (Share → Add to Home Screen) or Chrome (⋮ → Add to Home screen). Orders wait in a queue and `desk/apply_orders.py` applies them, within fixed limits, at the next desk run. Settings live in `desk/settings.json`.

**Two gold sessions.** The gold crew (J A R V I) trades the London session as well as New York. London: the range is 08:00-08:15 London time (09:00-09:15 in Germany), a buy comes on the first 5-minute close above it until 12:00, and the trade is flat by 14:15, before the New York setup at 9:30. It runs on 5-minute gold futures bars (about 10 minutes behind), shifted to live spot when Twelve Data is connected, with the same stop, target, max-loss and odds rules (desk/europe.py). The app shows how the London rule did on the last ~60 days of sessions; when that is negative, it says so. A run every hour from 08:27 to 13:27 London keeps it up to date. Practice only.

**Gold chart.** The GitHub Pages version opens straight into TradingView's real-time OANDA gold CFD candles (XAU/USD), but has no chat. The Claude version pulls live spot gold (XAU/USD, 5-minute candles) from your Twelve Data connector every minute while the page is open, and moves the gold price and the trade's entry, stop and target lines from futures onto spot. The free Twelve Data plan allows 800 calls a day, about 13 hours of the page open. Without the connector it falls back to the desk's gold-futures candles, about 10 minutes behind. Its **Real-time chart** button opens TradingView.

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
