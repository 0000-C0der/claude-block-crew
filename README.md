# Block Crew

A Claude Code mod that gives a session a futuristic neon look and a **Block Crew** panel: five blocky voxel worker bots (ORE, FLUX, BOLT, NOVA, GRIT) who stand idle, waiting for work.

- **Theme** (desktop and mobile apps, dark mode): a scrolling neon grid horizon with floating voxel cubes, neon colors, and square block-style message bubbles.
- **Crew panel**: when Claude starts a subagent, the first idle bot picks up the job, shows its name and swings a glowing pickaxe. When the job finishes the bot hops and shows a green **✓ DONE** block (or a red **✗ FAILED**) for 8 seconds, then returns to **IDLE**.
- **`/crew`** reopens the panel. In a plain terminal the panel shows as a text list.

## Demo page

`page/index.html` is **Crew Command**, a black-hole trading console. Six agent stars orbit the black hole, in two gold teams of three:

| Desk | Agents | What they trade |
|---|---|---|
| **Gold · London** (XAU/USD) | J (scout + news), A (plan + size), R (odds) | Range 08:00-08:15 London, entries until 12:00, flat by 14:15. Runs on 5-minute gold futures bars (desk/europe.py) |
| **Gold · New York** (XAU/USD) | V (scout + news), I (plan + size), S (odds) | Range 9:30-9:45 New York, entries until 15:30, flat by 15:55. Same gold-futures engine as London (desk/europe.py) |

The **Desks** overview shows each team's gold price, whether it's waiting, between sessions or in a trade, the entry/stop/target, and the most likely ending. Tap a star or a desk to check in with that agent. The **Outcome** window shows the 10,000-replay fan chart for that team's trade, and how the rule did on past sessions. All prices are shifted to live spot gold when Twelve Data is connected.

**Jarvis.** The Claude version now opens as Jarvis, a film-style command centre around this console: `jarvis/` holds its shell and `python3 -I jarvis/build.py` builds it. See HANDOVER.md before publishing.

**Chat in the app.** The Claude version (https://claude.ai/artifact/RyJcDSDXPxrTLPga1tg36m) is the app: talk with each agent, give orders (switch an agent to another ticker, target 1–3R, stop rule, max loss), and fetch live data. Add it to your home screen from Safari (Share → Add to Home Screen) or Chrome (⋮ → Add to Home screen). Orders wait in a queue and `desk/apply_orders.py` applies them, within fixed limits, at the next desk run. Settings live in `desk/settings.json`.

**Two gold sessions.** The gold crew (J A R V I) trades the London session as well as New York. London: the range is 08:00-08:15 London time (09:00-09:15 in Germany), a buy comes on a 5-minute close above it, a sell on a close below it (up to three signals per session, see below) until 12:00, and the trade is flat by 14:15, before the New York setup at 9:30. It runs on 5-minute gold futures bars (about 10 minutes behind), shifted to live spot when Twelve Data is connected, with the same stop, target, max-loss and odds rules (desk/europe.py). The app shows how each session's rule did on the last ~60 days, overall and separately for buys and sells; when that is negative, it says so. A run every hour from 08:27 to 13:27 London keeps it up to date. Practice only.

**Both directions.** Both teams trade long and short. A sell (short) has its stop at the range midpoint, or at the range high with the `or-low` rule, and its target the same number of R below the entry. While a team waits for the range to break, it shows both plans: *buy over* the range high, *sell under* the range low, each with its own odds.

**Live, every minute.** In the Claude version the app runs the same rule itself on live spot gold candles (Twelve Data, refreshed every minute while the app is open): the range, a buy or sell signal, stop, target, size and the 10,000-replay odds update as each 5-minute candle closes, without waiting for the hourly desk run. The replays draw on `page/pools.json`, the last ~60 days of each session that the desk publishes. The news and the past-session record still come from the hourly run. Twelve Data's free plan allows 800 requests a day; one a minute is about 13 hours of the app being open.

**Your practice account.** A banner at the top shows your balance (it starts at your budget and adds every closed trade's profit or loss), open profit or loss, today's result, total profits and losses, how many trades you took, won and lost, the win rate, and a card for each trade with its entry, exit and outcome.

**Your own trades.** *+ My own trade* opens a form: buy (long) or sell (short), size in gold CFD lots (1 lot = 100 oz, steps of 0.01 lot), stop and target. The entry is the live price. The app checks that the stop and target sit on the right sides, shows the risk, the reward and the R multiple, and during the London or New York session the 10,000-replay odds. It warns when the loss at the stop is above your max loss, the margin is above your balance, or the stop-first odds are above 67%, and then asks you once more. You can also tell an agent in the chat; it suggests levels and opens the form for you to check, it never takes the trade. Own trades close on their stop or target, or when you tap *Close now*.

**Trade chart.** When you have taken a trade, a chart of it sits in your practice account: the live gold candles around it, the entry (with a buy or sell arrow), stop and target lines, green and red shading for the profit and loss zones, the way out and the result in dollars and R. An open trade shows a pulsing dot at today's price. Tap any trade in the list to see its chart. Trades older than the live feed (about two days) show the levels only. The start-up briefing shows the same chart for your newest trade.

**Trade signals panel.** At the top of the app, always visible: one line per team saying what it is doing (range forming, watching for a breakout above/below which price, today's signal and its result, or the next chance). When a team has a signal you may take, a card with **Buy (practice)** / **Sell (practice)** and **Skip** appears there, and a green bar at the bottom of the screen ("1 signal waiting for your OK · Review") jumps to it. Signals that break the safety rules (stop-first odds above 67%) are shown as *Not offered* with the reason.

**Alien agents.** The six agents are small aliens, each in its own colour (J green, A cyan, R lime for London; V red, I violet, S amber for New York). Tap one and choose **Chat**, to talk to it, or **Task**, to stay on the black hole and see what it is doing right now (its status, plan, odds and the desk rules).

**Simple trades.** *+ New trade* opens a short form: Buy or Sell, size in lots with − and + buttons, stop and target, and three boxes that say what you lose at the stop, what you win at the target and the reward-to-risk. Any warning (for example a loss above your per-trade limit) is shown on the form and the button turns into *Take anyway*, so no pop-up is needed. *Close now* asks for a second tap instead of a pop-up (pop-ups can be blocked inside the Claude app, which made closing a trade fail). If the live gold feed is off, a trade is opened and followed on the desk's delayed gold futures price instead, and it is always closed on the same price feed it was opened on.

**Live black hole.** The accretion disk turns: clumps of hot gas orbit (inner rings faster, like real orbits), slip behind the shadow and come round again, the photon ring pulses and light runs along the lensed arc. It pauses when the black hole is off screen or the app is in the background, and stays still if your device asks for reduced motion.

**Talk to one agent or the whole crew.** The tabs above the chat pick *All* or one of J A R V I S. In *All*, the one to three agents whose job fits your question answer in one group chat.

**Start-up briefing.** Every time the app opens, a card pops up and steps through the most important updates one after another: balance and today's result, each team's trade set-up (and any signal waiting for your OK), profits and losses with the win rate, and your latest trades. It moves on by itself; tap the right side or swipe for the next slide, the left side to go back, hold to pause, ✕ or Esc to close.

**Fact-checked answers.** Before an agent answers, the app works out the facts itself (the time for you, in London and in New York, each team's state and levels, the gold price, your account) and the agent is told to use only those and the desk data. Any gold price in an answer that isn't in that data gets an *App check* line under it, and a refresh request always gets an *App:* line saying whether a desk run really started.

**Chats are kept.** Conversations with the agents are saved privately in the app (the `chats` collection, visible only to you), so a reload or a new version of the page no longer wipes them. *Clear chat* empties one.

**You confirm every trade.** The agents never take a trade by themselves. When a team sees a breakout (buy) or a breakdown (sell), the Claude version shows it under **Your trades**, marked BUY or SELL, with the entry, stop, target, size and odds, plus *Take practice buy/sell* and *Skip* buttons. A buy or sell whose odds of hitting the stop first are above **67%** is never offered; it shows as blocked, with the reason. The desk's own breakout is called a *signal*, so it is not confused with your trades. Trades you take are saved in the app (the `trades` collection, visible only to you) and closed on stop, target or the session's end, using the live 5-minute candles while the app is open.

**Gold chart.** The GitHub Pages version opens straight into TradingView's real-time OANDA gold CFD candles (XAU/USD), but has no chat. The Claude version pulls live spot gold (XAU/USD, 5-minute candles) from your Twelve Data connector every minute while the page is open, and moves the gold price and the trade's entry, stop and target lines from futures onto spot. The free Twelve Data plan allows 800 calls a day, about 13 hours of the page open. Without the connector it falls back to the desk's gold-futures candles, about 10 minutes behind. Its **Real-time chart** button opens TradingView.

`desk/desk.py` runs those steps with the tools in `vendor/day-trader-skill` (a reviewed, pinned copy of [Jakeschincariol/day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill), MIT) and writes `page/trading.json`; `desk/embed.py` copies the data into the page.

**Practice only.** Nothing here is connected to a broker, so no real money can move. Prices are free, delayed and unofficial. The odds are a simulation, not a prediction. Most day traders lose money. Not financial advice.

**Strategy tests.** The *Strategy tests* box shows trading rules that were tried on past prices, each with its result, a comparison with just holding the coin, a month-by-month curve and the kinds of market in which it won or lost. *+ Test a new idea* takes a rule in plain words, shows for free what would be tested, and runs it only after a second tap, through the user's own Text to Quant connector. Its free plan has 5 tests in all, crypto only, on 1-hour candles or longer. Results are saved in the app's private `tests` collection, and the agents can talk about them in the chat. A test never places a trade and never changes a desk setting. The first saved test (a Bitcoin breakout of the 08:00 UTC hour, three years, 1,014 trades) lost 81%.

## German time and the second gold price

Every time in the app is shown in German time (Europe/Berlin), whatever the device is set to. The
sessions still follow their own markets, so they move by an hour in German time when only one side
changes its clock (Tokyo in summer, New York for a few weeks in March and around the end of October).

Each weekday desk run also asks the Alpha Vantage connector once for spot gold and shows under the chart
whether it agrees with the desk's own price (within 0.5%). It is only a check: it never changes a
signal, a stop, a target or a size. The free Alpha Vantage plan allows 25 calls a day; a weekday uses about 20.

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

## Several setups a session

Each team can now see and take up to three signals per session instead of one. When a signal ends at its stop or target, the price has to close back inside the opening range once; the next 5-minute close outside the range is the next signal (a buy above, a sell below), until the entry cut-off (12:00 London, 15:30 New York). Only one signal runs at a time. Each signal gets its own Buy/Sell/Skip card ("signal 2 of 3"), and taking or skipping one doesn't affect the next; you can only have one open trade per team at a time. The status line lists every signal of the day with its result and what you did with it. The past-60-day odds and history now count every signal, not just the first. The same rule runs in desk/europe.py (run_rule, MAX_SETUPS) and in the page's live engine (liveRun, MAXSIG). Practice only.

## Auto-take

The practice account has an "Auto-take signals" switch (stored in the app's database as desk/prefs, so it is the same on every device): **All** (default) puts every signal the London and New York teams find into the practice account by itself, also ones the safety rules flag (they are marked "flagged"); **Safe ones** only takes signals that pass the rules and leaves flagged ones for your OK; **Off** goes back to tapping Take or Skip. Each signal becomes one trade at the signal's own entry, stop and target, sized to the max loss; a running one is followed by the usual stop/target check, and signals that ran while the app was closed are added (with their result) the next time it opens. Trades are marked "auto" in the list. A signal you already skipped or took stays as it is. Practice money only: nothing goes to a broker.

## Your own trades, taken by themselves

In "+ New trade" you can pick **At my price** instead of **Now**: set the entry price, stop, target and size, tap "Auto-buy/Auto-sell … when gold reaches …", and the order waits in your practice account. The app takes it by itself the moment gold reaches that price: it checks the live price every minute while the app is open, and the 5-minute candles since the order when you come back, so a touch while the app was closed still counts (filled at your entry price). From then on it is an ordinary open trade with the usual stop/target check. A waiting order lasts 24 hours; "Cancel order" (tap twice) removes it sooner. Practice money only.

## Lessons: the teams learn from every trade

`desk/learn.py` remembers every signal each team has played (London and New York
learn separately) with a few plain facts: buy or sell, first signal or a repeat,
right after a stopped-out one, first hour or later, narrow or wide range day.
Groups of at least 20 signals that averaged -0.25R or worse become "weak", +0.25R
or better "strong". Each desk run adds the newest days, so the lessons keep moving.

A lesson only changes what a team does once it is proven: the lessons are
replayed walk-forward (each day only knows the days before it). If skipping the
weak signals would have improved the average R, the team skips them (and
"Safe ones" auto-take leaves them out); until then the oracle only warns on the
signal card. The Scout reviews the last trades ("the lessons had warned" or "a
normal loss"), the Oracle lists what the team learned, and the chat knows it too.

## The black hole

Drawn on the graphics card (WebGL): every pixel follows a light ray bent by the
hole's gravity, so the disk behind the hole shows above and below it, the side
spinning towards you is brighter and bluer, and the stars behind are lensed. It
runs at most 30 frames a second, lowers its resolution on slow devices, pauses
when off-screen, and falls back to the drawn version without WebGL.

## Three sessions: the gold CFD day, as TradingView shows it

XAUUSD trades Sunday 18:00 to Friday 17:00 New York, with a one-hour break each
day. The crew covers that day with three teams, one session each: Tokyo
(T scout, O planner, K oracle: range 09:00-09:15 Tokyo, entries until 14:00,
flat 15:00), then London (J A R), then New York (V I S). When a team is done,
the app names the next team and when it starts.

## The order ticket

"+ New trade" opens a ticket like a trading platform's: Sell at the bid and Buy
at the ask (an estimated 0.40 XAUUSD spread around the live mid price, close to
TradingView's OANDA:XAUUSD), Market, Limit or Stop orders, quantity in lots
(units shown in ounces), a stop loss (required here) and an optional take profit,
each set as a price or in dollars, and the order info (value, 5% margin, P&L at
the stop and the take profit, reward:risk, value of a $1 move, spread cost).
Orders that need more margin than your free funds are refused. The practice
account shows balance, equity, unrealized and realized P&L, margin used and
available funds, with Positions, Orders and History tabs.

## The method lab: each team searches for its own method

On every desk run, each gold team (`desk/lab.py`) replays its past sessions with 288 methods:
a range of the first 15, 30 or 60 minutes; breakout (trade with the break) or fade (trade
against it); stop at the range midpoint or the far edge; target 1, 1.5, 2 or 3R; buys and sells,
buys only or sells only; 1 or 3 signals a session. Every trade pays the $0.40 spread.

With 288 tries, one always looks great on the past by luck, so that alone proves nothing. The test
that counts is walk-forward: on each day the team picks the method that was best on the days
before it, then plays that pick on a day it has not seen. Only if those unseen days pass
(30+ trades, average +0.10R or better, t 1.65+) does the team switch to its best method. Until
then it trades the standard method and searches again on the next run, with new days in its
memory. A method it switched to is dropped as soon as it stops passing. The Oracle's panel shows
the search; the team line under each signal card sums it up. Practice only: passing the test
does not mean a method will keep working.
