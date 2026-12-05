# Block Crew

A Claude Code mod that gives a session a futuristic neon look and a **Block Crew** panel: five blocky voxel worker bots (ORE, FLUX, BOLT, NOVA, GRIT) who stand idle, waiting for work.

- **Theme** (desktop and mobile apps, dark mode): a scrolling neon grid horizon with floating voxel cubes, neon colors, and square block-style message bubbles.
- **Crew panel**: when Claude starts a subagent, the first idle bot picks up the job, shows its name and swings a glowing pickaxe. When the job finishes the bot hops and shows a green **✓ DONE** block (or a red **✗ FAILED**) for 8 seconds, then returns to **IDLE**.
- **`/crew`** reopens the panel. In a plain terminal the panel shows as a text list.

## Demo page

`page/index.html` is **Crew Command**, a standalone holographic command deck you can open in any browser, phone included. Five hologram agents orbit a central core; you assign pretend jobs, split missions across all five, and watch them work, finish (✓) or glitch (✗). Side windows show the weather in Nuremberg and a briefing of the day's top news, read from `page/data.json` (researched live when the page was last updated; it isn't fetched by the page itself). It isn't connected to a Claude session.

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
