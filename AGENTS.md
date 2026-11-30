# Working on unmplyd

Notes for anyone, person or AI agent, changing this codebase. To use or rebuild unmplyd with an agent instead, see [SKILL.md](SKILL.md).

## Shape of the project

- `index.html` is the entire app. Keep it that way: no framework, no bundler, no build step. It runs in a browser as is, and the desktop app loads the same file.
- `desktop/main.js` and `desktop/preload.js` are the Electron wrapper. The page checks for `window.unmplydDesktop` (set by the preload) and behaves exactly like the web version when it isn't there. Anything desktop-only (the library file, API keys, native save dialogs, menus) goes through that bridge, and the main process only answers the app's own `app://unmplyd` page.
- Data lives in `localStorage` under `unmplyd:resumes:v1`; in the desktop app the library file `library.json` wins over it. Settings live under `unmplyd:settings:v1` and aren't part of backups. The data model is documented at the top of the script and in [DEVELOPERS.md](DEVELOPERS.md). `normalize()` fills in anything missing, so keep old backups importable when you change the model.
- The example data comes from `scripts/build_example.py`, which writes `examples/example-backup.json` and embeds the same JSON in `<script id="unmplyd-example">`. Edit the script, not the embedded JSON.
- Every résumé has a `design` made of a fixed set of options (font family, accent, name treatment, headings, bullets, skills layout, logo). The screen uses CSS classes from `applyDesign()`, and the PDF reads the same object in `makePdf()`. To add an option, add it to `DESIGN_OPTIONS` or `PRESETS`, `sanitizeDesign()`, the CSS, the PDF, the Design panel and the AI design prompt, all together.
- PDFs are drawn with jsPDF, bundled in `vendor/`. Mono embeds the bundled JetBrains Mono (falling back to Courier), serif uses the built-in Times and sans the built-in Helvetica. Text outside Latin-1 switches to JetBrains Mono.
- The guide (`openGuide()` / `renderGuide()`) is the first-run onboarding. It reuses the same prompts, `parseImport()` and design presets as the rest of the app, so change those once.

## Principles

- **Keep the design.** The paper layout, type and colors are the product. Change them on purpose, and keep the screen and the PDF matching.
- **Data stays on the person's computer.** No analytics, no trackers, no accounts. The only outside calls are the font and PDF library in the browser version, and the AI provider when someone adds their own API key in the desktop app.
- **Any AI works.** Copy and paste with any assistant stays the default and must keep working. API keys are optional, desktop-only, tested before they're saved, encrypted with `safeStorage`, and used only from the main process.
- **Never lose work.** Save a version before anything that replaces or removes content: AI apply, import, restore, re-importing in the guide, or removing a section or job.
- **No invented facts.** Keep the prompt rules against inventing employers, titles, dates, numbers or results.
- **Plain language.** People using this aren't developers. Errors say what happened and what to do, without codes.

## Before you open a pull request

Run the automated checks (they drive the real desktop app and the web version against a stand-in for the Claude and ChatGPT APIs):

```bash
npm install
npm i --no-save playwright && npx playwright install chromium
npm test            # on Linux without a display: xvfb-run -a npm test
```

Then serve the folder (`python3 -m http.server`) and check by hand:

1. First load opens the guide. **Look around the examples first** closes it, and it doesn't come back after a reload. **Set up with my résumé** goes through choosing an AI, adding a résumé (paste a JSON reply), and picking a look, and replaces the examples.
2. **+ New résumé** from pasted text: copy the import prompt, paste back a JSON reply, preview it, apply it.
3. Edit a bullet, press Enter for a new one, add and remove a job with **Edit layout**, then reload. Everything is still there.
4. **Edit with AI**: paste back a reply wrapped in a code fence, review the changes, apply. A version appears in **History**, and Preview and Restore both work. **Change** switches between Claude, ChatGPT and another assistant, and the button labels follow.
5. In Design, try unmplyd, Corpo slop and a few custom options, upload a logo, and run Match my original with a pasted design reply. Download a PDF for each: it matches the screen, the text extracts cleanly with `pdftotext`, and a typical résumé fits on one or two pages.
6. Change a status in Details, duplicate a résumé, and delete one.
7. Export a backup, start fresh, import the backup, and check everything is back.
8. At 390px wide there's no horizontal scrolling, in the page or the guide, and dark mode is readable.
9. Desktop (`npm start`): the guide offers the API-key option; a wrong key is refused in plain language; **File → Show my files** opens the folder with `library.json`; PDFs open a save dialog.
