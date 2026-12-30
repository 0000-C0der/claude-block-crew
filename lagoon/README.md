# Lagoon Studio

A shared 3D studio for planning Roblox games and skins: two agents (Sol plans, Fern builds), notes, and a sketch gallery.

- `app/` is the page itself, hosted as a Claude artifact: https://claude.ai/artifact/Uh1pCN674i8bzXCUcpvKh1. Chat, notes and sketches live in the artifact's database, not here. No build step.
- `index.html`, `manifest.json` and the icons are the home-screen launcher. Its first visit shows the steps to add it; after that the icon goes straight to the page.

| File in `app/` | What it does |
| --- | --- |
| `app.js` | Chat, notes, gallery, saving |
| `link.js` | The live line: messages, typing and answers sent straight between open screens |
| `agents.js` | What Sol and Fern are told |
| `kit.js` | The part language Fern writes, and the Luau export for Roblox Studio |
| `world.js`, `nature.js`, `glsl.js`, `home.js` | Rendering: sea, sky, terrain, plants, stages |
| `export.js` | 3D file (GLB) export |
| `lib/` | three.js 0.180 (MIT licence, included) |
