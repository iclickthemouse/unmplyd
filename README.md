# unmplyd

**Bespoke résumés you can edit on the page, and keep track of.**

unmplyd shows your résumé as a designed page, styled after your own original résumé. Click any text to change it, and download a clean PDF when you're done. Keep one résumé for each kind of role, make tailored copies, and keep every version, so you always know which one is current and can go back to an older one.

It's a desktop app for Windows, Mac and Linux, and the same thing works as a single web page in your browser.

![The résumé library](docs/screenshot.png)

## What you get

- **A guide that sets you up.** The first time you open unmplyd, it walks you through choosing your AI, adding your résumé, and picking a look. Reopen it anytime with **Guide**.
- **A designed résumé that you edit directly.** No forms and no templates to fill in. Click the text on the page and type. Enter adds a bullet; Backspace on an empty bullet removes it.
- **Edit layout** adds or removes jobs, roles, bullets and sections, and moves them up or down.
- **A résumé library.** Current résumés sit up top, one for each kind of role. Drafts and older versions are folded underneath. Duplicate one to make a tailored copy, and use Details to name it, say what it's for, set its status and add notes.
- **Version history** for every résumé. Save a version whenever you like. A version is also saved automatically before any AI edit, restore, or removal of a section or job. Preview any version and restore it in one click.
- **Your design, standardized.** Give it your original résumé, and its fonts, colors, name treatment and logo are mapped onto a fixed set of design options, so every résumé keeps its own look on screen and in the PDF. Fine-tune any of it in **Design**.
- **Presets:** *unmplyd* (JetBrains Mono, numbered sections, a blue accent) and *Corpo slop* (Times New Roman, all black, plain), for applications where any design at all is a risk.
- **Clean PDFs** that applicant-tracking systems read correctly, in JetBrains Mono, Helvetica or Times New Roman to match the design.
- **Claude, ChatGPT or any AI.** Copy and paste with the assistant you already use, or, in the desktop app, connect your own API key and do it in one click (see below).
- **Private.** Your résumés stay on your computer. Export a backup file whenever you like.

![The guide: picking a look for an imported résumé](docs/guide-look.png)

![The editor](docs/editor.png)

![The Design panel, with the Corpo slop preset](docs/design.png)

## Get started

### Install the app

Download the installer for your computer from the [Releases page](https://github.com/iclickthemouse/unmplyd/releases):

| Computer | File | How to install |
|---|---|---|
| Windows | `unmplyd-Setup-<version>.exe` | Double-click it. unmplyd installs and opens, with shortcuts on your desktop and in the Start menu. |
| Mac | `unmplyd-<version>-mac.dmg` | Open it and drag unmplyd into Applications. Works on Apple silicon and Intel Macs. |
| Linux | `unmplyd-<version>-linux-x86_64.AppImage` | Make it executable (`chmod +x`, or Properties → Allow executing) and double-click it. |

**The first time you open it.** The app isn't signed with a paid Apple or Microsoft certificate yet, so your computer asks before opening it:

- **Windows** may say "Windows protected your PC". Click **More info**, then **Run anyway**.
- **Mac** may say it can't check the app for malicious software. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. (On older macOS, Control-click the app and choose **Open**.)

After that, it opens like any other app, and the guide takes it from there.

### Or use it in your browser

Download the repository and open `index.html` in your browser. It starts with example résumés for a made-up person and the same guide. To have PDFs use the bundled JetBrains Mono font, serve the folder instead of opening the file (opened straight from disk, PDFs fall back to Courier, with the same layout):

```bash
git clone https://github.com/iclickthemouse/unmplyd.git
cd unmplyd
python3 -m http.server 8000
# open http://localhost:8000
```

You can also host your own copy: fork the repo and turn on GitHub Pages (Settings → Pages → Deploy from branch → `main`). Your data still stays in each visitor's own browser.

## Claude, ChatGPT or any AI

unmplyd uses an AI assistant to turn your current résumé into an editable page, to match its design, and to suggest edits. You pick how in the guide, or later from **Edit with AI → Change** (or Help → Connect Claude or ChatGPT in the desktop app):

- **Claude or ChatGPT, by copy and paste** (the default, and free with a regular account). unmplyd copies the prompt and opens claude.ai or chatgpt.com in your browser. Paste it, attach your résumé file if you're importing one, send it, then paste the whole reply back into unmplyd.
- **Any other assistant.** The same, but you open the chat yourself: Gemini, Copilot, a company assistant, anything.
- **One click, with an API key** (desktop app). Paste an API key from [Anthropic](https://platform.claude.com/settings/keys) or [OpenAI](https://platform.openai.com/api-keys) once. After that, unmplyd sends the request itself, reads your PDF, Word file or screenshot directly, and the result lands in the review step. The provider bills you for what you use, which is typically cents per request. The key is tested before it's saved, stored encrypted by your operating system, and only ever sent to that provider. When you create a Claude key, choose a workspace for it (Default is fine).

Whichever you use, you see every change, old next to new (or a preview of the new design), before anything is applied. The prompt tells the assistant never to invent employers, titles, dates, numbers or results, and the review flags any reply that changes a company name, date or job title anyway. Applying saves the previous version to History first.

Quick requests in **Edit with AI**: *Tighten bullets*, *Stronger verbs*, *Lead with results*, *Shorter*, and *Tailor to a posting* (paste the job description).

## Rebuild it with an AI agent: SKILL.md

[`SKILL.md`](SKILL.md) describes unmplyd completely: the résumé format, the design, the guide, the editing behavior, version tracking, PDF export and the desktop app. An AI agent can use it to:

- read someone's original résumé, content and design, into an import file for this app,
- rebuild the whole tool from scratch without this repository, or
- make designed résumé files and keep versions in plain folders.

Put it in your agent's skills folder (as `unmplyd/SKILL.md`), or paste it into a chat with any assistant.

## Your data

- **Desktop app:** your library is saved in a file, `library.json`, in the app's data folder (`%APPDATA%\unmplyd` on Windows, `~/Library/Application Support/unmplyd` on a Mac, `~/.config/unmplyd` on Linux). **File → Show my files** opens it. A dated copy is kept each day for the last 14 days, in `backups/`.
- **Browser:** everything is saved in that browser's local storage on that device. Clearing your browser data erases it, so use **Export backup** now and then.
- **Export backup** makes a file you can keep anywhere. **Import backup** in the app or in any browser brings everything across.
- Nothing is uploaded. The only outside connections: the browser version loads its font from Google Fonts and, if the bundled copy is missing, the PDF library ([jsPDF](https://github.com/parallax/jsPDF)) from cdnjs; and when you use an API key, your request goes to Anthropic or OpenAI. With copy and paste, you decide what goes into the chat.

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

See [`examples/example-backup.json`](examples/example-backup.json) for a full example. Backups from before designs existed (with a plain `accent`) still import. Settings, such as which AI you use, aren't part of a backup.

## Project layout

```
index.html                    the whole app: HTML, CSS and JavaScript in one file
desktop/main.js               the desktop app: window, library file, AI requests
desktop/preload.js            the bridge between the page and the desktop app
desktop/test/run.mjs          end-to-end tests of the desktop app and the web version
vendor/jspdf.umd.min.js       the PDF library (MIT), bundled so PDFs work offline
fonts/                        JetBrains Mono, used on screen and embedded in Mono-style PDFs
build/icon.png                the app icon
package.json                  Electron and electron-builder settings
.github/workflows/desktop.yml builds the installers for every platform
SKILL.md                      the full spec, for AI agents
examples/                     the example data, as an importable backup
scripts/build_example.py      rebuilds the example data and embeds it in index.html
docs/                         screenshots
```

## Working on it

The web version has no build step: edit `index.html` and reload.

For the desktop app you need [Node.js](https://nodejs.org) 22 or later:

```bash
npm install          # Electron and electron-builder
npm start            # run the desktop app from the source
npm run dist         # build an installer for this computer into dist/
```

Tests drive the real desktop app and the web version against a stand-in for the Claude and ChatGPT APIs:

```bash
npm i --no-save playwright && npx playwright install chromium
npm test                 # on Linux without a display: xvfb-run -a npm test
```

**Releasing:** set `version` in `package.json` and commit it. Then, on GitHub, open **Actions → Desktop app → Run workflow**. It builds the Windows, Mac and Linux installers and puts them in a draft release named after that version. Check it, then publish it.

## Contributing

Issues and pull requests are welcome. Please keep the app a single file with no build step and no tracking, and run through the checks in [AGENTS.md](AGENTS.md) first.

## Credits

- Designed and built with [Claude](https://claude.ai)
- Desktop app: [Electron](https://www.electronjs.org) and [electron-builder](https://www.electron.build) (MIT)
- PDF export: [jsPDF](https://github.com/parallax/jsPDF) (MIT, see `vendor/jspdf.LICENSE`)
- Font: [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (SIL Open Font License 1.1, see `fonts/OFL.txt`)

## License

MIT. See [LICENSE](LICENSE).
