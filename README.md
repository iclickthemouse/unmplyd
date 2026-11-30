# unmplyd

**Hiring has AI now. So should you.**

**[⬇ Download unmplyd for Windows, Mac or Linux](https://github.com/iclickthemouse/unmplyd/releases/latest)** · Free · No account · Your résumés stay on your computer

![unmplyd](docs/screenshot.png)

## The game changed

Hiring platforms like Ashby and Greenhouse now come with AI built in to sort and filter applicants. Ashby's reads each résumé against the requirements a recruiter sets and marks it "Meets" or "Does not meet" on every one. A recruiter on Ashby's own blog [describes reviewing 1,500 résumés in six hours](https://www.ashbyhq.com/blog/recruiting/ai-assisted-application-review-in-practice) with it. That's about 14 seconds a résumé.

Meanwhile you're rewriting bullets by hand for every role, saving `resume_FINAL_v3_actually_final.docx`, and trying to remember which version went to which company.

They have a machine that sorts a pile in an afternoon. You have a Word doc.

## unmplyd evens it out

Use the same kind of AI to tailor a sharp, honest résumé for every role in minutes. Keep every version in one place. Send a clean PDF that the screening software can actually read.

| | Doing it by hand | With unmplyd |
|---|---|---|
| **Tailoring for a job** | An evening of rewriting | Paste the job posting, check the suggested changes, apply. Minutes. |
| **Keeping track** | Files named `final_v7` in five folders | One library: a main résumé for each kind of role, tailored copies, every version saved |
| **Your design** | Breaks every time you edit | Click any line and type. The layout holds. |
| **Screening software** | Designs built from text boxes and columns can come through scrambled | PDFs with real, clean text that applicant tracking systems can read |
| **When design is a risk** | Rebuild it from scratch | One click to *Corpo slop*: plain Times New Roman, nothing to trip on |
| **Mistakes** | Hope you saved a copy | Every version is kept. Go back to any of them. |
| **Cost** | Résumé sites want a monthly subscription | Free. Works with a free Claude or ChatGPT account. |

## Tailored, not made up

Tailoring means saying what's already true about you, in the words the job is looking for. unmplyd tells the AI never to invent employers, titles, dates, numbers or results. Before anything changes, you see every edit next to the original, and it warns you if a company name, date or job title was touched. You approve all of it.

## Get started in three steps

1. **Download it** for your computer from the [Releases page](https://github.com/iclickthemouse/unmplyd/releases/latest):
   - Windows: `unmplyd-Setup-….exe`
   - Mac (any Mac): `unmplyd-…-mac.dmg`, then drag it into Applications
   - Linux: `unmplyd-…-linux-x86_64.AppImage`
2. **Open it.** The first time, your computer asks if you're sure, because we don't pay Apple and Microsoft for a certificate yet.
   - Windows: click **More info**, then **Run anyway**.
   - Mac: open **System Settings → Privacy & Security** and click **Open Anyway**.
3. **Follow the guide.** It asks which AI you use, takes your current résumé (PDF, Word or a screenshot), and lets you pick a look. Then you're editing.

Rather not install anything? Click the green **Code** button above, choose **Download ZIP**, unzip it, and open `index.html` in your browser. Same app, same guide.

![The guide: pick a look for your résumé](docs/guide-look.png)

## What it does

- **Keeps your look.** It reads your current résumé and copies its fonts, colors and logo. Or switch to a clean preset in one click.
- **Edit by clicking.** No forms, no templates. Click a line and type.
- **AI that asks first.** Tighten bullets, use stronger verbs, lead with results, make it shorter, or tailor it to a job posting. You see each change before it's applied.
- **One library.** A main résumé for each kind of role, tailored copies for single jobs, and older versions folded away.
- **Every version saved.** One is saved automatically before any AI edit, so you can always go back.
- **Clean PDFs.** One click, ready to upload.

![The editor](docs/editor.png)

## Works with the AI you already use

- **Claude or ChatGPT (free):** unmplyd copies the instructions and opens the chat for you. Paste, send, then paste the reply back.
- **Any other assistant:** Gemini, Copilot, whatever you have. Same copy and paste.
- **One click (desktop app):** add your own Claude or ChatGPT API key and skip the copy and paste. Anthropic or OpenAI bills you directly, usually cents per request.

## Your stuff stays yours

- No account, no tracking, no cloud. Your résumés live on your computer.
- With copy and paste, you decide what goes into the AI chat. With an API key, your request goes straight to that AI company and nowhere else, and the key is stored encrypted on your computer.
- **Export backup** saves everything to one file you can keep anywhere or move to another computer.

## Questions

**Is it really free?** Yes. It's open source (MIT license). Free Claude and ChatGPT accounts work. If you choose to use an API key, the AI company bills you for what you use.

**Does it apply to jobs for me?** No. It makes your résumés and keeps track of them. Where you send them is up to you.

**Will it get me past the screening software?** It gives you a résumé the software can read and that says clearly how you match the role. It doesn't trick anything, and nothing can promise an interview.

**Where are my files?** In the app, choose **File → Show my files**. Backups from **Export backup** go wherever you save them.

**Can an AI agent build my résumé without the app?** Yes. [`SKILL.md`](SKILL.md) describes everything unmplyd does, so an agent can read your résumé, match its design, or rebuild the whole tool.

## For developers

How it's built, the data format, running the tests and making a release: see [DEVELOPERS.md](DEVELOPERS.md). Before a pull request, see [AGENTS.md](AGENTS.md).

## Credits

Built with [Claude](https://claude.ai). Uses [Electron](https://www.electronjs.org), [electron-builder](https://www.electron.build) and [jsPDF](https://github.com/parallax/jsPDF) (MIT), and the [JetBrains Mono](https://www.jetbrains.com/lp/mono/) font (SIL Open Font License). MIT licensed, see [LICENSE](LICENSE).
