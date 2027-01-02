# Lagoon Studio

A shared 3D studio for planning Roblox games and skins: three agents (Sol plans, Fern builds, Reef makes it playable), notes, and a gallery. Tell Sol to make a game and the three pass it along by themselves; the result is played in the app, alone or together.

- `app/` is the page itself, hosted as a Claude artifact: https://claude.ai/artifact/Uh1pCN674i8bzXCUcpvKh1. Chat, notes and sketches live in the artifact's database, not here. No build step.
- `index.html`, `manifest.json` and the icons are the home-screen launcher. Its first visit shows the steps to add it; after that the icon goes straight to the page.

| File in `app/` | What it does |
| --- | --- |
| `app.js` | Chat, notes, gallery, saving |
| `link.js` | The live line: messages, typing and answers sent straight between open screens |
| `agents.js` | What Sol, Fern and Reef are told |
| `gamekit.js` | The game language Reef writes, and how coins, enemies and players look |
| `solid.js` | Collision, running and jumping, car physics, and the playtester that makes sure a game can be won |
| `game.js`, `play.js` | A running game: rules and moving things; controls, score, sounds and the other player |
| `road.js`, `drive.js` | Roads and cars; tyre smoke, skid marks, drift points and laps |
| `sky.js` | The living sky: day and night, sun and moon, wind, rain, thunder, fog, worked out from the clock so every phone sees the same |
| `trees.js` | Trees that branch, and where their leaves go |
| `app/grass.js` | The lawn: thousands of real blades around the camera, rooted in the world, moved by the wind |
| `swarm.js` | Birds, fish, fireflies, petals, snow, rain: hundreds of little lives on the graphics chip |
| `life.js`, `watch.js` | A creature that lives by itself: its body and everyday mind; the window you watch it through. Claude is its mind, and nothing it says with a mind is written by us (the lines in `SAY` are only for when Claude cannot be reached): it plans its next minutes, keeps opinions, goals and what it knows of people. It may not build anything without a yes: a wish (`M.wish`) shows as a ghost and a card, only the owner can answer, and an allowed one is built piece by piece (`done` counts the pieces) |
| `soul.js` | The part of it that is saved, and the life it leads while nobody watches: when the app opens, the time that passed is lived through in quarter hours, with the same result on every phone |
| `kin.js`, `flock.js` | Others of its kind. Company and a family are wishes that need a yes too. A partner has a mind of its own, asked in a call of its own, and may say no; they are a couple only if both say so. `flock.js` is their bodies: where they are follows from the clock, so every screen shows the same |
| `sound.js`, `sound/` | Everything you hear: recordings placed in the world (CC0, see `sound/CREDITS.txt`), loaded only when a scene needs them |
| `fauna.js` | Animals: fur, feathers, scales, and how they move |
| `rbx.js` | The whole game as one script for Roblox Studio |
| `kit.js` | The part language Fern writes, and the Luau export for Roblox Studio |
| `world.js`, `nature.js`, `glsl.js`, `home.js` | Rendering: sea, sky, terrain, plants, stages |
| `export.js` | 3D file (GLB) export |
| `lib/` | three.js 0.188 (MIT licence, included) |

`tools/think.mjs` is not part of the app: a scheduled task uses it to let Kolibri live through the day and have one deeper thought while nobody has the app open.
