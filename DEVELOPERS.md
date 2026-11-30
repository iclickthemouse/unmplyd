# unmplyd for developers

How unmplyd is built, where data lives, and how to test and release it. For what it does and how to install it, see the [README](README.md). Before opening a pull request, see [AGENTS.md](AGENTS.md).

## How it's built

- **`index.html` is the whole app**: HTML, CSS and JavaScript in one file, with no framework and no build step. It runs in any modern browser as is.
- **The desktop app** is a thin [Electron](https://www.electronjs.org) wrapper around that same file (`desktop/main.js` and `desktop/preload.js`). The page checks for `window.unmplydDesktop` and behaves exactly like the web version when it isn't there.
  - It serves the page from `app://unmplyd` with a strict Content-Security-Policy, and only `index.html`, `fonts/` and `vendor/` can be loaded.
  - It keeps the library in a file with daily backups, makes the optional API calls from the main process, and opens outside links in the normal browser.
- **PDFs** are drawn with [jsPDF](https://github.com/parallax/jsPDF) 2.5.1, bundled in `vendor/` so they work offline (cdnjs is the fallback in a browser). Mono-style résumés embed the bundled JetBrains Mono. Serif uses the built-in Times, and sans the built-in Helvetica.
- **The guide** (`openGuide()` / `renderGuide()` in `index.html`) is the first-run onboarding. It reuses the app's own prompts, `parseImport()` and design presets.

## Project layout

```
index.html                    the whole app
desktop/main.js               the desktop app: window, library file, AI requests
desktop/preload.js            the bridge between the page and the desktop app
desktop/test/run.mjs          end-to-end tests of the desktop app and the web version
vendor/jspdf.umd.min.js       the PDF library (MIT, see vendor/jspdf.LICENSE)
fonts/                        JetBrains Mono (SIL Open Font License, see fonts/OFL.txt)
build/icon.png                the app icon
package.json                  Electron and electron-builder settings
.github/workflows/desktop.yml builds the installers for every platform
SKILL.md                      the full spec, for AI agents
examples/                     the example data, as an importable backup
scripts/build_example.py      rebuilds the example data and embeds it in index.html
docs/                         screenshots
```

## Where data lives

- **Desktop app:** `library.json` in the app's data folder: `%APPDATA%\unmplyd` on Windows, `~/Library/Application Support/unmplyd` on a Mac, `~/.config/unmplyd` on Linux. It's written atomically. A dated copy is kept each day for the last 14 days, in `backups/`. API keys are in `ai-keys.json` in the same folder, encrypted with the operating system's keychain (Electron `safeStorage`).
- **Browser:** `localStorage`, key `unmplyd:resumes:v1`.
- **Settings** (whether the guide was seen, which AI, provider and model) are under `unmplyd:settings:v1` and aren't part of backups.
- **Outside connections:** none in the desktop app except the AI provider, and only when someone adds an API key. In a browser, the page loads its font from Google Fonts and, if the bundled copy is missing, jsPDF from cdnjs.

## The AI connection

- **Copy and paste (the default):** the app builds a prompt, copies it, and opens `https://claude.ai/new` or `https://chatgpt.com/` for Claude or ChatGPT. The person pastes the reply back, and the app parses the JSON in it (fenced or not) and shows a review before applying anything.
- **API key (desktop only):** keys are tested with `GET /v1/models` before they're saved.
  - **Claude:** `POST https://api.anthropic.com/v1/messages` with `Authorization: Bearer <key>` and `anthropic-version: 2026-10-21`. The default model is `claude-sonnet-5-5` with `output_config.effort: "medium"`. PDFs go as `document` blocks and images as `image` blocks.
  - **ChatGPT:** `POST https://api.openai.com/v1/responses` with `Authorization: Bearer <key>`. The default model is `gpt-6.2-astra`. PDFs go as `input_file` and images as `input_image`.
  - **Word files** are turned into text locally for both.
  - The model can be changed under Advanced in AI settings.
- The prompts tell the assistant never to invent employers, titles, dates, numbers or results, and the review flags any reply that changes a company name, date or job title.

## Backup format

```js
{
  "app": "unmplyd", "version": 2,
  "resumes":  [ { "id", "title", "target", "status": "current" | "draft" | "older", "notes", "design": Design, "data": Résumé, "savedAt", "created" } ],
  "versions": [ { "id", "resumeId", "data": Résumé, "at", "note" } ]
}
```

A `Résumé` is `{ name, title, contact, summary, sections }`, with three kinds of section:

```js
{ "type": "experience", "heading": "EXPERIENCE",   "entries": [ { "company", "note", "dates", "roles": [ { "title", "dates", "bullets": [] } ], "bullets": [] } ] }
{ "type": "groups",     "heading": "CAPABILITIES", "groups":  [ { "label", "text" } ] }
{ "type": "lines",      "heading": "EDUCATION",    "lines":   [ { "bold", "text" } ] }
```

A `Design` is the standardized look:

```js
{ "preset": "unmplyd" | "corpo" | "original" | "custom",
  "font": "mono" | "sans" | "serif", "accent": "#RRGGBB",
  "nameCase": "upper" | "asis", "nameAlign": "center" | "left", "nameSpacing": "wide" | "normal", "nameBar": true,
  "headings": "numbered" | "rule" | "plain", "bullets": "square" | "round" | "dash",
  "summaryBar": true, "companyCaps": true, "skills": "stacked" | "inline",
  "logo": "data:image/png;base64,…",   // optional
  "fontsSeen": "Garamond, Calibri" }     // optional, what the original used
```

See [`examples/example-backup.json`](examples/example-backup.json) for a full example. `normalize()` fills in anything missing, so backups from before designs existed (with a plain `accent`) still import.

## Working on it

The web version needs nothing: edit `index.html` and reload, or serve the folder with `python3 -m http.server 8000` so PDFs can load the bundled font.

For the desktop app, use [Node.js](https://nodejs.org) 22 or later:

```bash
npm install          # Electron and electron-builder
npm start            # run the desktop app from the source
npm run dist         # build an installer for this computer into dist/
```

## Tests

`desktop/test/run.mjs` drives the real desktop app and the web version against a stand-in for the Claude and ChatGPT APIs. It covers the guide, both AI modes, keys, PDFs, backups and restoring from `library.json`.

```bash
npm i --no-save playwright && npx playwright install chromium
npm test                 # on Linux without a display: xvfb-run -a npm test
SHOTS=shots npm test     # also save screenshots of the guide
```

## Releasing

1. Set `version` in `package.json` and commit it.
2. On GitHub, open **Actions → Desktop app → Run workflow**. It builds the Windows installer (NSIS), a universal Mac DMG (ad-hoc signed) and a Linux AppImage, and puts them in a draft release named after the version.
3. Check the draft, then publish it.

The installers aren't code-signed. Signing needs an Apple Developer account and a Windows code-signing certificate, added as secrets in the workflow.
