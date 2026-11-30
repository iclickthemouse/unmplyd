"use strict";
/* unmplyd desktop: the same index.html, in its own window.
   - Serves the app from app://unmplyd so fetch(), fonts and storage work the same on every computer.
   - Keeps the library in a real file (library.json in the app's data folder) with a daily backup copy.
   - Optional: talks to Claude (Anthropic) or ChatGPT (OpenAI) with the user's own API key, stored encrypted by the OS.
   Nothing else leaves the computer. */
const { app, BrowserWindow, Menu, ipcMain, nativeTheme, net, protocol, safeStorage, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const SCHEME = "app";
const ORIGIN = SCHEME + "://unmplyd";
const SERVED = new Set(["index.html", "fonts", "vendor"]); // the only things the window can load
const REPO = "https://github.com/iclickthemouse/unmplyd";
const TEST = process.env.UNMPLYD_TEST === "1";
const DEV = TEST || process.env.UNMPLYD_DEV === "1";

if(process.env.UNMPLYD_USER_DATA) app.setPath("userData", process.env.UNMPLYD_USER_DATA);
app.setAppUserModelId("app.unmplyd.desktop");
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/* ---------- files ---------- */
const dataDir = () => app.getPath("userData");
const libraryFile = () => path.join(dataDir(), "library.json");
const keysFile = () => path.join(dataDir(), "ai-keys.json");
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
function writeAtomic(file, text){
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
function readLibrary(){ try { return fs.readFileSync(libraryFile(), "utf8"); } catch(e){ return null; } }
function backupOncePerDay(){
  const src = libraryFile(); if(!fs.existsSync(src)) return;
  const dir = path.join(dataDir(), "backups"), dest = path.join(dir, "library-" + today() + ".json");
  if(fs.existsSync(dest)) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(src, dest);
  const old = fs.readdirSync(dir).filter(f => /^library-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().slice(14);
  for(const f of old){ try { fs.unlinkSync(path.join(dir, f)); } catch(e){} }
}
function writeLibrary(text){
  if(typeof text !== "string" || text.length > 100 * 1024 * 1024) return { ok: false, error: "the library is too large" };
  let parsed; try { parsed = JSON.parse(text); } catch(e){ return { ok: false, error: "the data isn't valid" }; }
  if(!parsed || parsed.app !== "unmplyd" || !Array.isArray(parsed.resumes)) return { ok: false, error: "the data isn't an unmplyd library" };
  try { backupOncePerDay(); writeAtomic(libraryFile(), text); return { ok: true }; }
  catch(e){ return { ok: false, error: "couldn't write " + libraryFile() }; }
}

/* ---------- AI keys (optional) ---------- */
const PROVIDERS = {
  anthropic: { name: "Claude", company: "Anthropic", base: () => (TEST && process.env.UNMPLYD_ANTHROPIC_BASE) || "https://api.anthropic.com" },
  openai: { name: "ChatGPT", company: "OpenAI", base: () => (TEST && process.env.UNMPLYD_OPENAI_BASE) || "https://api.openai.com" }
};
const DEFAULT_MODELS = { anthropic: "claude-sonnet-5-5", openai: "gpt-6.2-astra" };
function readKeys(){ try { return JSON.parse(fs.readFileSync(keysFile(), "utf8")) || {}; } catch(e){ return {}; } }
function getKey(provider){
  const k = readKeys()[provider]; if(!k || !k.value) return null;
  try { return k.encrypted ? safeStorage.decryptString(Buffer.from(k.value, "base64")) : Buffer.from(k.value, "base64").toString("utf8"); }
  catch(e){ return null; }
}
function saveKey(provider, key){
  const all = readKeys(), encrypted = safeStorage.isEncryptionAvailable();
  all[provider] = { value: (encrypted ? safeStorage.encryptString(key) : Buffer.from(key, "utf8")).toString("base64"), encrypted, last4: key.slice(-4), savedAt: new Date().toISOString() };
  writeAtomic(keysFile(), JSON.stringify(all, null, 1));
}
function clearKey(provider){ const all = readKeys(); delete all[provider]; writeAtomic(keysFile(), JSON.stringify(all, null, 1)); }
function aiStatus(){
  const all = readKeys(), out = { encryption: safeStorage.isEncryptionAvailable(), defaults: DEFAULT_MODELS };
  for(const p of Object.keys(PROVIDERS)) out[p] = all[p] && all[p].value ? { connected: true, last4: all[p].last4 || "" } : { connected: false };
  return out;
}
function headersFor(provider, key){
  const h = { "authorization": "Bearer " + key, "content-type": "application/json" };
  if(provider === "anthropic") h["anthropic-version"] = "2026-10-21";
  return h;
}
async function call(provider, key, method, route, body, timeoutMs){
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), timeoutMs || 180000);
  try {
    const res = await net.fetch(PROVIDERS[provider].base() + route, { method, headers: headersFor(provider, key), body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
    let json = null; try { json = await res.json(); } catch(e){}
    return { status: res.status, json };
  } catch(e){
    return { status: 0, json: null, aborted: ctrl.signal.aborted };
  } finally { clearTimeout(t); }
}
function plainError(provider, r){
  const P = PROVIDERS[provider], msg = String((r.json && r.json.error && (r.json.error.message || r.json.error.type)) || "").slice(0, 200);
  if(r.status === 0) return r.aborted ? P.name + " took too long to answer. Try again." : "Couldn't reach " + P.company + ". Check your internet connection.";
  if(/not scoped to a workspace/i.test(msg)) return "This key isn't tied to a workspace. In the Claude Console, create a new key, choose a workspace for it (Default is fine), and paste that one instead.";
  if(r.status === 401) return "That " + P.name + " API key wasn't accepted (it may be wrong or expired). Check it in AI settings.";
  if(r.status === 403) return "That key isn't allowed to do this. " + msg;
  if(r.status === 404) return "The model wasn't found. Check the model name in AI settings. " + msg;
  if(r.status === 429) return P.company + " says you've hit a limit (too many requests, or no credit left). " + msg;
  if(/credit|billing|quota|balance/i.test(msg)) return "Your " + P.company + " account needs credit. " + msg;
  if(r.status >= 500) return P.name + " had a problem on its side. Try again in a minute.";
  return P.name + " couldn't do that: " + (msg || "error " + r.status);
}
async function testKey(provider, key){
  const r = await call(provider, key, "GET", "/v1/models", null, 30000);
  return r.status === 200 ? { ok: true } : { ok: false, error: plainError(provider, r) };
}
function cleanModel(provider, m){ return typeof m === "string" && /^[A-Za-z0-9._:-]{1,80}$/.test(m) ? m : DEFAULT_MODELS[provider]; }
async function ask(req){
  const provider = req && PROVIDERS[req.provider] ? req.provider : null;
  if(!provider) return { ok: false, error: "Pick Claude or ChatGPT in AI settings first." };
  const key = getKey(provider);
  if(!key) return { ok: false, error: "No " + PROVIDERS[provider].name + " API key is saved. Add one in AI settings." };
  const prompt = String(req.prompt || ""), model = cleanModel(provider, req.model), file = req.file && typeof req.file.data === "string" ? req.file : null;
  if(!prompt) return { ok: false, error: "Nothing to send." };
  const isPdf = file && file.type === "application/pdf", isImg = file && /^image\/(png|jpeg|gif|webp)$/.test(file.type);
  let r, text = "";
  if(provider === "anthropic"){
    const content = [];
    if(isPdf) content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: file.data } });
    if(isImg) content.push({ type: "image", source: { type: "base64", media_type: file.type, data: file.data } });
    content.push({ type: "text", text: prompt });
    r = await call(provider, key, "POST", "/v1/messages", { model, max_tokens: 32000, messages: [{ role: "user", content }], output_config: { effort: "medium" } });
    if(r.status !== 200 || !r.json) return { ok: false, error: plainError(provider, r) };
    text = (r.json.content || []).filter(b => b && b.type === "text").map(b => b.text).join("");
    if(r.json.stop_reason === "max_tokens") return { ok: false, error: "Claude's reply was cut off before it finished. Try again, or with a shorter résumé." };
  } else {
    const content = [];
    if(isPdf) content.push({ type: "input_file", filename: String(file.name || "resume.pdf").slice(0, 120), file_data: "data:application/pdf;base64," + file.data });
    if(isImg) content.push({ type: "input_image", image_url: "data:" + file.type + ";base64," + file.data });
    content.push({ type: "input_text", text: prompt });
    r = await call(provider, key, "POST", "/v1/responses", { model, input: [{ role: "user", content }] });
    if(r.status !== 200 || !r.json) return { ok: false, error: plainError(provider, r) };
    if(typeof r.json.output_text === "string") text = r.json.output_text;
    else text = (r.json.output || []).filter(o => o && o.type === "message").flatMap(o => o.content || []).filter(c => c && c.type === "output_text").map(c => c.text).join("");
    if(r.json.status === "incomplete") return { ok: false, error: "ChatGPT's reply was cut off before it finished. Try again." };
  }
  if(!text.trim()) return { ok: false, error: PROVIDERS[provider].name + " sent back an empty reply. Try again." };
  return { ok: true, text };
}

/* ---------- window ---------- */
let win = null;
function openExternal(url){
  let u; try { u = new URL(url); } catch(e){ return; }
  if(!["https:", "mailto:"].includes(u.protocol)) return;
  if(TEST && process.env.UNMPLYD_TEST_OPEN_LOG){ fs.appendFileSync(process.env.UNMPLYD_TEST_OPEN_LOG, u.href + "\n"); return; }
  shell.openExternal(u.href);
}
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".json": "application/json" };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
async function serve(request){
  const u = new URL(request.url);
  let rel; try { rel = decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html"; } catch(e){ return new Response("Not found", { status: 404 }); }
  const file = path.resolve(ROOT, rel), inside = path.relative(ROOT, file);
  // Check the resolved path, so encoded "../" can't reach anything outside index.html, fonts/ and vendor/.
  if(u.host !== "unmplyd" || !inside || inside.startsWith("..") || path.isAbsolute(inside) || !SERVED.has(inside.split(path.sep)[0])) return new Response("Not found", { status: 404 });
  try {
    const body = await fs.promises.readFile(file);
    const headers = { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "x-content-type-options": "nosniff" };
    if(inside === "index.html") headers["content-security-policy"] = CSP;
    return new Response(body, { status: 200, headers });
  } catch(e){ return new Response("Not found", { status: 404 }); }
}
function createWindow(){
  win = new BrowserWindow({
    width: 1280, height: 900, minWidth: 420, minHeight: 520, title: "unmplyd", show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0D0D0C" : "#FAFAF8",
    icon: process.platform === "linux" ? path.join(ROOT, "build", "icon.png") : undefined,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }
  });
  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if(!url.startsWith(ORIGIN + "/")){ e.preventDefault(); openExternal(url); } });
  win.on("closed", () => { win = null; });
  win.loadURL(ORIGIN + "/index.html");
}
function send(channel, payload){ if(win && !win.isDestroyed()) win.webContents.send(channel, payload); }
function buildMenu(){
  const mac = process.platform === "darwin";
  const template = [
    ...(mac ? [{ role: "appMenu" }] : []),
    { label: "File", submenu: [
      { label: "Show my files", click: () => { const f = libraryFile(); if(fs.existsSync(f)) shell.showItemInFolder(f); else shell.openPath(dataDir()); } },
      { type: "separator" }, mac ? { role: "close" } : { role: "quit" } ] },
    { role: "editMenu" },
    { label: "View", submenu: [{ role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }, ...(DEV ? [{ type: "separator" }, { role: "reload" }, { role: "toggleDevTools" }] : [])] },
    { role: "windowMenu" },
    { role: "help", submenu: [
      { label: "Getting started guide", click: () => send("menu", "guide") },
      { label: "Connect Claude or ChatGPT…", click: () => send("menu", "ai") },
      { type: "separator" },
      { label: "unmplyd on GitHub", click: () => openExternal(REPO) } ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- IPC: only the app's own page may call these ---------- */
const trusted = (e) => !!(e.senderFrame && e.senderFrame.url.startsWith(ORIGIN + "/"));
ipcMain.on("boot", (e) => { e.returnValue = trusted(e) ? { library: readLibrary(), version: app.getVersion(), platform: process.platform } : null; });
ipcMain.on("library:write", (e, text) => { e.returnValue = trusted(e) ? writeLibrary(text) : { ok: false, error: "not allowed" }; });
ipcMain.handle("library:show", (e) => { if(!trusted(e)) return; const f = libraryFile(); if(fs.existsSync(f)) shell.showItemInFolder(f); else shell.openPath(dataDir()); });
ipcMain.handle("ai:status", (e) => trusted(e) ? aiStatus() : null);
ipcMain.handle("ai:set-key", async (e, provider, key) => {
  if(!trusted(e) || !PROVIDERS[provider]) return { ok: false, error: "Unknown AI provider." };
  key = String(key || "").trim();
  if(key.length < 20 || /\s/.test(key)) return { ok: false, error: "That doesn't look like an API key. Copy the whole key and paste it again." };
  const t = await testKey(provider, key);
  if(!t.ok) return t;
  try { saveKey(provider, key); } catch(err){ return { ok: false, error: "Couldn't save the key on this computer." }; }
  return { ok: true, status: aiStatus() };
});
ipcMain.handle("ai:clear-key", (e, provider) => { if(!trusted(e) || !PROVIDERS[provider]) return null; clearKey(provider); return aiStatus(); });
ipcMain.handle("ai:ask", async (e, req) => trusted(e) ? ask(req) : { ok: false, error: "not allowed" });

/* ---------- app ---------- */
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if(win){ if(win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle(SCHEME, serve);
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(["clipboard-sanitized-write", "clipboard-read"].includes(permission)));
    session.defaultSession.on("will-download", (e, item) => {
      if(TEST && process.env.UNMPLYD_TEST_DOWNLOADS) item.setSavePath(path.join(process.env.UNMPLYD_TEST_DOWNLOADS, item.getFilename()));
      else item.setSaveDialogOptions({ title: "Save " + item.getFilename(), defaultPath: path.join(app.getPath("downloads"), item.getFilename()) });
      item.once("done", (_e, state) => { if(state === "completed") send("saved", { name: path.basename(item.getSavePath()), folder: path.dirname(item.getSavePath()) }); });
    });
    buildMenu();
    createWindow();
    app.on("activate", () => { if(BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on("window-all-closed", () => { if(process.platform !== "darwin") app.quit(); });
}
