"use strict";
/* The bridge between index.html and the desktop app. The page checks for window.unmplydDesktop and
   behaves exactly like the web version when it isn't there. */
const { contextBridge, ipcRenderer } = require("electron");

let boot = null;
try { boot = ipcRenderer.sendSync("boot"); } catch(e){ boot = null; }

contextBridge.exposeInMainWorld("unmplydDesktop", {
  version: boot ? boot.version : "",
  platform: boot ? boot.platform : "",
  library: {
    // The library as last saved to this computer (a JSON string), or null on first run.
    initial: boot ? boot.library : null,
    // Saves synchronously, so nothing is lost when the window closes. Returns {ok, error}.
    save: (json) => ipcRenderer.sendSync("library:write", String(json)),
    show: () => ipcRenderer.invoke("library:show")
  },
  ai: {
    status: () => ipcRenderer.invoke("ai:status"),
    setKey: (provider, key) => ipcRenderer.invoke("ai:set-key", provider, key),
    clearKey: (provider) => ipcRenderer.invoke("ai:clear-key", provider),
    // {provider, model, prompt, file?: {name, type, data (base64)}} → {ok, text} or {ok: false, error}
    ask: (req) => ipcRenderer.invoke("ai:ask", req)
  },
  onMenu: (cb) => { ipcRenderer.on("menu", (_e, what) => cb(String(what))); },
  onSaved: (cb) => { ipcRenderer.on("saved", (_e, info) => cb(info)); }
});
