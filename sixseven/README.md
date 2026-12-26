# Six Seven

A learning helper made of a 6 and a 7, with a notes tab, in German. Plain HTML, CSS and JavaScript: no build step.

| File | What it is |
|---|---|
| `config.js` | **Start here**: greeting, personality, quick buttons, tabs |
| `index.html` | The page and the 6 and 7 drawing |
| `style.css` | Colours and layout |
| `brain.js` | Built-in answers and quizzes, and the Google Gemini connection |
| `app.js` | Tabs, notes and chat |
| `sw.js` | Lets it work offline on GitHub Pages. When you change files, raise the number in it and the `?v=` numbers here and in `index.html` |

**Add a tab:** add a line to `tabs` in `config.js` and a matching `<section>` in `index.html`.

**The helper's brain:** sums, times tables and quizzes from notes work by themselves, offline. For photos and
everything else, tap *Schlaue Antworten* and paste a Google Gemini key (18 or older). It is kept in that browser only.
Never put a key in these files. **6** works on the task (tips or the full solution, set by the switch), then **7**
solves it again on its own and says whether the answer is right.

**Online:** it is served by this repository's GitHub Pages at `/sixseven/`. Open that address in Safari and choose
Share, Add to Home Screen.
