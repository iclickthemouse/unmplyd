// End-to-end checks for unmplyd: the desktop app (Electron) and the web version (Chromium).
// Needs Playwright (npm i --no-save playwright && npx playwright install chromium).
// On Linux without a display, run it under xvfb-run:  xvfb-run -a npm test
// Set SHOTS=/some/folder to save screenshots of the guide.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { _electron: electron, chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FIX = path.join(ROOT, "desktop", "test", "fixtures");
const SHOTS = process.env.SHOTS || "";
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), "unmplyd-" + p + "-"));
let failures = 0, passes = 0;
function check(ok, label){ if(ok){ passes++; console.log("  ok   " + label); } else { failures++; console.log("  FAIL " + label); } }
async function shot(page, name){ if(SHOTS){ fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + ".png") }); } }

/* ---------- a fake Claude / ChatGPT API ---------- */
const KEYS = { anthropic: "sk-ant-test-0123456789abcdefghij", openai: "sk-openai-test-0123456789abcdef" };
const SAMPLE = { name: "Jordan Lee", title: "Customer Success Lead", contact: "Denver, CO · jordan@example.com", summary: "Customer success lead who keeps renewals high and onboarding short.",
  sections: [{ type: "experience", heading: "EXPERIENCE", entries: [{ company: "Brightline Software", note: "", dates: "Jan 2021 – Present", roles: [{ title: "Customer Success Lead", dates: "", bullets: ["Grew renewals from 82% to 94% across 120 accounts.", "Cut onboarding time from six weeks to three."] }], bullets: [] }] },
    { type: "groups", heading: "SKILLS", groups: [{ label: "Tools", text: "Salesforce / Gainsight / SQL" }] },
    { type: "lines", heading: "EDUCATION", lines: [{ bold: "University of Colorado", text: "B.A., Communication" }] }] };
const DESIGN = { font: "serif", accent: "#1D6B45", nameCase: "asis", nameAlign: "left", nameSpacing: "normal", nameBar: false, headings: "rule", bullets: "round", summaryBar: false, companyCaps: false, skills: "inline", fontsSeen: "Garamond" };
const calls = [];
function replyFor(prompt){
  if(prompt.startsWith("Convert the résumé")) return JSON.stringify({ resume: SAMPLE, design: DESIGN });
  if(prompt.startsWith("Look at the original")) return JSON.stringify(DESIGN);
  if(prompt.startsWith("You are editing")){ const d = JSON.parse(prompt.slice(prompt.lastIndexOf("Résumé JSON:\n") + 13)); d.summary = "EDITED: " + d.summary; return "Here you go:\n```json\n" + JSON.stringify(d) + "\n```"; }
  return "{}";
}
const api = http.createServer(async (req, res) => {
  let body = ""; for await (const c of req) body += c;
  const call = { method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null }; calls.push(call);
  const send = (status, obj) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  const auth = req.headers.authorization || "";
  if(![KEYS.anthropic, KEYS.openai].some(k => auth === "Bearer " + k)) return send(401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } });
  if(req.url === "/v1/models") return send(200, { data: [] });
  if(req.url === "/v1/messages"){ const text = call.body.messages[0].content.find(c => c.type === "text").text; return send(200, { content: [{ type: "thinking", thinking: "…" }, { type: "text", text: replyFor(text) }], stop_reason: "end_turn" }); }
  if(req.url === "/v1/responses"){ const text = call.body.input[0].content.find(c => c.type === "input_text").text; return send(200, { status: "completed", output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: replyFor(text) }] }] }); }
  send(404, { error: { message: "not found" } });
});
await new Promise(r => api.listen(0, "127.0.0.1", r));
const API = "http://127.0.0.1:" + api.address().port;

/* ---------- desktop ---------- */
const ELECTRON = require(path.join(ROOT, "node_modules", "electron"));
const userData = tmp("data"), downloads = tmp("dl"), openLog = path.join(tmp("open"), "open.log");
const env = { ...process.env, UNMPLYD_TEST: "1", UNMPLYD_USER_DATA: userData, UNMPLYD_TEST_DOWNLOADS: downloads, UNMPLYD_TEST_OPEN_LOG: openLog, UNMPLYD_ANTHROPIC_BASE: API, UNMPLYD_OPENAI_BASE: API };
delete env.NODE_OPTIONS;
async function launch(){
  const app = await electron.launch({ executablePath: ELECTRON, args: ["--no-sandbox", ROOT], env });
  const page = await app.firstWindow(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(400);
  const errors = []; page.on("pageerror", e => errors.push(String(e))); page.on("console", m => { if(m.type() === "error" && !/fonts\.googleapis|Content Security Policy.*fonts|status of 404/i.test(m.text())) errors.push(m.text()); });
  return { app, page, errors };
}
const waitFile = async (p, ms = 8000) => { const t = Date.now(); while(Date.now() - t < ms){ if(fs.existsSync(p) && fs.statSync(p).size > 0) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const guideStep = (page) => page.$eval("#gSteps li[aria-current=step]", n => n.textContent).catch(() => "");

console.log("Desktop app");
{
  const { app, page, errors } = await launch();
  await page.setViewportSize({ width: 1280, height: 860 }).catch(() => {});
  check(await page.$eval("#guide", d => d.open), "the guide opens on first launch");
  check((await guideStep(page)).includes("Welcome"), "it starts on Welcome");
  check(await page.$eval("#syncnote", n => n.textContent) === "Saved on this computer", "the library is saved on this computer");
  check(await page.evaluate(() => !!(window.jspdf && window.jspdf.jsPDF)), "the bundled PDF library loads offline");
  const st = await page.evaluate(async () => { const s = async (u) => (await fetch(u)).status; return [await s("fonts/JetBrainsMono-Regular.ttf"), await s("fonts/..%2fdesktop/main.js"), await s("fonts/%2e%2e/package.json"), await s("desktop/preload.js")]; });
  check(st[0] === 200 && st.slice(1).every(x => x === 404), "the app serves its fonts but nothing outside index.html, fonts/ and vendor/ (" + st.join(",") + ")");
  await shot(page, "desktop-1-welcome");
  await page.click("text=Set up with my résumé →");
  check((await guideStep(page)).includes("Your AI"), "Set up goes to the AI step");
  await page.click(".g-choice:has-text('One click, with an API key')");
  await page.fill(".g-box input[type=password]", "sk-ant-wrong-0123456789abcdefghij");
  await page.click("text=Save and test");
  await page.waitForSelector("#gKeyStatus.bad");
  check(/wasn't accepted/.test(await page.textContent("#gKeyStatus")), "a wrong key is refused in plain language");
  await page.fill(".g-box input[type=password]", KEYS.anthropic);
  await page.click("text=Save and test");
  await page.waitForSelector(".g-box .chip.good");
  check(/…ghij/.test(await page.textContent(".g-box")), "a good key connects and shows its last 4 characters");
  const keyFile = fs.readFileSync(path.join(userData, "ai-keys.json"), "utf8");
  check(!keyFile.includes(KEYS.anthropic), "the key isn't stored as plain text in the key file");
  await shot(page, "desktop-2-ai");
  await page.click(".g-foot >> text=Next →");
  check((await guideStep(page)).includes("Your résumé"), "Next goes to Your résumé");
  await page.fill(".g-field input[placeholder^='e.g. Operations']", "Customer success");
  await page.setInputFiles("#gFile", path.join(FIX, "resume.pdf"));
  await page.waitForSelector(".drop >> text=resume.pdf");
  await shot(page, "desktop-3-resume");
  await page.click("text=Read it with Claude");
  await page.waitForSelector(".g-preview .paper", { timeout: 15000 });
  const msg = calls.filter(c => c.url === "/v1/messages").pop();
  check(msg && msg.body.messages[0].content[0].type === "document" && msg.body.messages[0].content[0].source.media_type === "application/pdf", "the PDF is sent to Claude as a document");
  check(msg && msg.headers["anthropic-version"] === "2026-10-21" && msg.headers.authorization === "Bearer " + KEYS.anthropic, "Claude gets the API version and the key as a bearer token");
  check(msg && !msg.headers.origin, "no browser Origin header is sent (it isn't a browser request)");
  check(msg && msg.body.model === "claude-sonnet-5-5" && msg.body.output_config && msg.body.output_config.effort === "medium", "the default model and effort are used");
  check(/Jordan Lee/.test(await page.textContent(".g-preview")), "the preview shows the imported résumé");
  await shot(page, "desktop-4-preview");
  await page.click("text=Looks right →");
  check((await guideStep(page)).includes("Look"), "accepting goes to the Look step");
  check(await page.$$eval(".g-look", n => n.length) === 3, "three looks are offered: the original, unmplyd and Corpo slop");
  check(await page.$eval(".g-look[aria-checked=true]", n => n.textContent.includes("original")), "the original's look is picked by default");
  await shot(page, "desktop-5-look");
  await page.click(".g-look.corpo");
  check(await page.$eval(".g-look.corpo", n => n.getAttribute("aria-checked")) === "true", "Corpo slop can be picked");
  await page.click(".g-foot >> text=Next →");
  await shot(page, "desktop-6-done");
  await page.click("text=Start editing");
  check(!(await page.$eval("#guide", d => d.open)), "Start editing closes the guide");
  check(await page.$$eval(".rcard", n => n.length) === 1 && /Customer success/.test(await page.textContent("#resumeCards")), "the example résumés are replaced by the new one");
  check(await page.$eval("#paper", n => n.classList.contains("f-serif")), "the editor shows the Corpo slop design");
  await page.waitForTimeout(700);
  const lib = fs.readFileSync(path.join(userData, "library.json"), "utf8");
  check(lib.includes("Jordan Lee") && !lib.includes("Alex Rivera"), "library.json holds the new résumé");

  // Edit with AI, Claude API
  await page.click("#askBtn");
  check(/Claude \(API key\)/.test(await page.textContent("#aiName")), "Edit with AI shows Claude with an API key");
  check(await page.textContent("#askCopy") === "Ask Claude", "the button asks Claude directly");
  await page.click("[data-chip=tighten]");
  await page.click("#askCopy");
  await page.waitForSelector("#askResult:not([hidden]) .diffrow", { timeout: 15000 });
  await page.click("#askApply");
  check((await page.textContent("#paper .psum")).startsWith("EDITED:"), "Claude's edit is reviewed and applied");
  await page.click("#histBtn");
  check(/Before AI edit/.test(await page.textContent("#histList")), "a version is saved before the AI edit");

  // switch to ChatGPT with a key
  await page.click("#askBtn");
  await page.click("#aiChange");
  check(await page.$eval("#gSteps", n => n.hidden), "Change opens AI settings on their own");
  await page.selectOption(".g-box select", "openai");
  await page.fill(".g-box input[type=password]", KEYS.openai);
  await page.click("text=Save and test");
  await page.waitForSelector(".g-box .chip.good");
  await page.click(".g-foot >> text=Done");
  await page.click("[data-chip=verbs]");
  await page.click("#askCopy");
  await page.waitForSelector("#askResult:not([hidden]) .diffrow", { timeout: 15000 });
  const rsp = calls.filter(c => c.url === "/v1/responses").pop();
  check(rsp && rsp.body.model === "gpt-6.2-astra" && rsp.headers.authorization === "Bearer " + KEYS.openai, "ChatGPT gets the request through the Responses API");
  await page.click("#askDiscard");

  // copy and paste with Claude in the browser
  await page.click("#aiChange");
  await page.click(".g-choice:has-text('Claude'):not(:has-text('API key'))");
  await page.click(".g-foot >> text=Done");
  check(await page.textContent("#askCopy") === "1 · Copy prompt & open Claude", "copy-and-paste mode says it opens Claude");
  await page.click("[data-chip=shorter]");
  await page.click("#askCopy");
  await page.waitForTimeout(500);
  const clip = await app.evaluate(({ clipboard }) => clipboard.readText());
  check(clip.startsWith("You are editing a résumé"), "the prompt is on the clipboard");
  check(fs.existsSync(openLog) && fs.readFileSync(openLog, "utf8").includes("https://claude.ai/new"), "claude.ai opens in the browser");
  await page.fill("#askReply", "```json\n" + JSON.stringify(Object.assign({}, SAMPLE, { summary: "Pasted reply." })) + "\n```");
  await page.click("#askReview");
  check(await page.$eval("#askResult", n => !n.hidden), "a pasted reply is reviewed");
  await page.click("#askDiscard");

  // PDFs: Corpo slop (Times) and unmplyd (bundled JetBrains Mono, fetched over app://)
  await page.click("#pdfBtn");
  const pdf1 = path.join(downloads, "Jordan_Lee_Resume_Customer_success.pdf");
  check(await waitFile(pdf1), "Download PDF saves a file");
  if(fs.existsSync(pdf1)){ const t = execFileSync("pdftotext", [pdf1, "-"]).toString(), f = execFileSync("pdffonts", [pdf1]).toString(); check(t.includes("Jordan Lee") && t.includes("Grew renewals"), "the PDF text extracts cleanly"); check(/Times/.test(f), "the Corpo slop PDF uses Times"); fs.unlinkSync(pdf1); }
  await page.click("#designBtn"); await page.click("[data-preset=unmplyd]"); await page.click("#pdfBtn");
  check(await waitFile(pdf1), "a second PDF saves");
  if(fs.existsSync(pdf1)) check(/JBM/.test(execFileSync("pdffonts", [pdf1]).toString()), "the unmplyd PDF embeds the bundled JetBrains Mono");
  await page.click("#expBtn");
  check(await waitFile(path.join(downloads, fs.readdirSync(downloads).find(f => f.startsWith("unmplyd-backup-")) || "none")), "Export backup saves a file");

  // a Word file, read with ChatGPT: its text goes in the prompt
  await page.click("#guideBtn");
  await page.click("text=Set up with my résumé →");
  await page.click(".g-choice:has-text('One click, with an API key')");
  await page.selectOption(".g-box select", "openai");
  await page.click(".g-foot >> text=Next →");
  await page.setInputFiles("#gFile", path.join(FIX, "resume.docx"));
  await page.waitForSelector(".drop >> text=resume.docx");
  check(/Word file/.test(await page.textContent(".drop")), "a Word file is accepted");
  await page.click("text=Read it with ChatGPT");
  await page.waitForSelector(".g-preview .paper", { timeout: 15000 });
  const rsp2 = calls.filter(c => c.url === "/v1/responses").pop(), parts = rsp2.body.input[0].content;
  check(parts.length === 1 && /Grew renewals from 82% to 94%/.test(parts[0].text) && /Brightline Software\tJan 2021/.test(parts[0].text), "the Word file's text (with tabs) is read locally and sent as text");
  await page.click("text=Looks right →");
  await page.click(".g-foot >> text=Next →");
  await page.click("text=Start editing");
  check(await page.$$eval(".rcard, #olderList .item", n => n.length) === 2, "a second setup adds a résumé without erasing the first");
  check(errors.length === 0, "no errors in the desktop app" + (errors.length ? ": " + errors.join(" | ") : ""));
  await page.waitForTimeout(700);
  await app.close();
}
{
  const { app, page, errors } = await launch();
  check(!(await page.$eval("#guide", d => d.open)), "the guide doesn't reopen on the next launch");
  check(/Jordan Lee/.test(await page.textContent("#paper")), "the résumés are still there after a restart");
  await app.close();
  fs.rmSync(path.join(userData, "Local Storage"), { recursive: true, force: true });
}
{
  const { app, page } = await launch();
  check(await page.$$eval(".rcard, #olderList .item", n => n.length) === 2, "with browser storage wiped, the library comes back from library.json");
  check(!(await page.$eval("#guide", d => d.open)), "and someone with résumés doesn't get the welcome again");
  await page.click("text=Edit with AI").catch(() => {});
  await page.fill("#paper .psum", "Changed after restore.");
  await page.waitForTimeout(900);
  await app.close();
  const backups = fs.existsSync(path.join(userData, "backups")) ? fs.readdirSync(path.join(userData, "backups")) : [];
  check(backups.some(f => /^library-\d{4}-\d\d-\d\d\.json$/.test(f)), "a dated backup copy of the library is kept");
}

/* ---------- web ---------- */
console.log("Web version");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".ttf": "font/ttf", ".png": "image/png" };
const web = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
  const f = path.join(ROOT, rel);
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => web.listen(0, "127.0.0.1", r));
const URL0 = "http://127.0.0.1:" + web.address().port + "/";
const browser = await chromium.launch();
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: URL0.slice(0, -1) });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(String(e))); page.on("console", m => { if(m.type() === "error" && !/fonts\.(googleapis|gstatic)|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await ctx.route(/chatgpt\.com|claude\.ai|googleapis|gstatic|cdnjs/, r => r.fulfill({ status: 200, body: "" }));
  await page.goto(URL0);
  check(await page.$eval("#guide", d => d.open), "the guide opens on the first visit");
  check(await page.$eval("#syncnote", n => n.textContent) === "Saved in this browser", "the web version saves in the browser");
  await page.click("text=Set up with my résumé →");
  check(await page.$$eval(".g-choice", n => n.length) === 3 && /desktop app/.test(await page.textContent("#gBody")), "no API-key option on the web, with a pointer to the desktop app");
  await page.click(".g-choice:has-text('ChatGPT')");
  await page.click(".g-foot >> text=Next →");
  await shot(page, "web-3-resume");
  const [popup] = await Promise.all([ctx.waitForEvent("page"), page.click("text=Copy the prompt & open ChatGPT")]);
  await popup.waitForURL(/^https:\/\/chatgpt\.com/, { timeout: 5000 }).catch(() => {});
  check(popup.url().startsWith("https://chatgpt.com"), "ChatGPT opens in a new tab");
  await popup.close();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(clip.startsWith("Convert the résumé in the attached file"), "with no text pasted, the prompt asks for the attached file");
  await page.fill("#gReply", "Sure!\n```json\n" + JSON.stringify({ resume: SAMPLE, design: null }) + "\n```");
  await page.click("text=Preview");
  check(/Jordan Lee/.test(await page.textContent(".g-preview")), "the pasted reply previews");
  await page.click("text=Looks right →");
  check(await page.$$eval(".g-look", n => n.length) === 2, "without a design, the two presets are offered");
  await page.click(".g-foot >> text=Next →");
  await page.click("text=Start editing");
  check(await page.$$eval(".rcard", n => n.length) === 1, "the web setup replaces the examples");
  await page.reload();
  check(!(await page.$eval("#guide", d => d.open)), "the guide stays closed after a reload");
  check(errors.length === 0, "no errors on the web" + (errors.length ? ": " + errors.join(" | ") : ""));
  await ctx.close();
}
for(const [label, opts] of [["phone width", { viewport: { width: 390, height: 780 } }], ["dark mode", { viewport: { width: 1280, height: 860 }, colorScheme: "dark" }]]){
  const ctx = await browser.newContext(opts), page = await ctx.newPage();
  await page.route(/googleapis|gstatic|cdnjs/, r => r.fulfill({ status: 200, body: "" }));
  await page.goto(URL0);
  await page.click("text=Set up with my résumé →");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("#guide").scrollWidth <= document.querySelector("#guide").clientWidth + 1), "no sideways scrolling at " + label);
  await shot(page, "web-" + label.replace(/\s/g, "-"));
  await ctx.close();
}
await browser.close();
web.close(); api.close();
console.log("\n" + passes + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
