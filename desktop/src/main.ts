import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { app, BrowserWindow, dialog, ipcMain, Menu, powerMonitor, session, shell, type WebContents } from "electron";
import { Json } from "../../lib/json.ts";
import { until } from "../../lib/polling.ts";
import { LaunchAgent } from "../../lib/sidecar/launch-agent.ts";
import { Reach } from "../../lib/web/reach.ts";
import { OwnHost } from "../../shared/utils/own-host.ts";
import { Quit, type QuitEvent, type QuitPhase } from "../../shared/utils/quit.ts";
import { Zoom } from "../../shared/utils/zoom.ts";
import { importChromeCookies } from "./cookies.ts";
import { FirstRun } from "./first-run.ts";

const SIDECAR_URL = (process.env.SIDECAR_URL ?? "http://sidecar.localhost:4747").replace(/\/$/, "");
const NAME = "Sidecar";
const PARTITION = "persist:sidecar";
const WEBVIEW_PRELOAD = join(__dirname, "preload-webview.cjs");
const UI_PRELOAD = join(__dirname, "preload-ui.cjs");
const REPO = join(__dirname, "..", "..");
const SERVER_ENTRY = app.isPackaged
  ? join(process.resourcesPath, "output", "server", "index.mjs")
  : join(REPO, ".output", "server", "index.mjs");
const SIDECAR_ROOT = app.isPackaged ? join(process.resourcesPath, "plugin") : REPO;
const STOP_ALL_URL = `${SIDECAR_URL}/api/sessions/stop-all`;
const STOP_ALL_MS = 40_000;

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

let server: ChildProcess | undefined;
let mainWindow: BrowserWindow | undefined;
// Each OAuth popup is a real child window, not a DOM node, because only a true auxiliary window keeps window.opener alive.
const popups = new Map<number, { rect?: Rect; win: BrowserWindow }>();

const answers = async (): Promise<boolean> => {
  const reply = await fetch(`${SIDECAR_URL}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) }).catch(
    () => undefined,
  );
  const body: unknown = reply?.ok ? await reply.json().catch(() => ({})) : undefined;
  return Json.record(body)?.name === NAME;
};

const spawnServer = (): ChildProcess => {
  if (!existsSync(SERVER_ENTRY)) throw new Error(`no sidecar server build at ${SERVER_ENTRY}`);
  return spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NITRO_HOST: "localhost",
      NITRO_PORT: new URL(SIDECAR_URL).port || "80",
      SIDECAR_OWNER_CHECK: join(dirname(SERVER_ENTRY), "..", "native", "Sidecar"),
      SIDECAR_ROOT,
    },
    stdio: "ignore",
  });
};

// A server installed as a LaunchAgent is launchd's to run, so the app asks launchd for it rather than racing it for the port.
const startServer = async (): Promise<void> => {
  if (await answers()) return;
  if (!(LaunchAgent.isInstalled() && LaunchAgent.start())) server = spawnServer();
  if (!(await until(answers, { every: 500, within: 90_000 }))) throw new Error("the sidecar server did not come up");
};

const chromeUserAgent = (): string => {
  return session.defaultSession.getUserAgent().replace(new RegExp(` (Electron|${NAME}|sidecar-desktop)/\\S+`, "g"), "");
};

// Stripped for webviews alone, so an inline script runs in the real page's world, but a sidecar page keeps its own, or a site could frame it.
const stripPagePolicy = (ses: Electron.Session): void => {
  ses.webRequest.onHeadersReceived((details, done) => {
    const isOwn = OwnHost.isOrigin({ host: new URL(SIDECAR_URL).host, origin: new URL(details.url).origin });
    const kept = Object.entries(details.responseHeaders ?? {}).filter(
      ([name]) => isOwn || !/^content-security-policy/i.test(name),
    );
    done({ responseHeaders: Object.fromEntries(kept) });
  });
};

const verifyLoopback = async (hostname: string, done: (verdict: number) => void): Promise<void> => {
  done((await Reach.resolve(hostname)) === "loopback" ? 0 : -3);
};

const webviewSession = (): void => {
  const ses = session.fromPartition(PARTITION);
  ses.setUserAgent(chromeUserAgent());
  stripPagePolicy(ses);
  ses.setCertificateVerifyProc(({ errorCode, hostname }, done) => {
    if (!errorCode) return done(-3);
    void verifyLoopback(hostname, done);
  });
};

// Versioned, so an install still holding the domain-widening importer's twins re-imports once and has them cleared.
const importedMark = (): string => {
  return join(app.getPath("userData"), "cookies-imported-v3");
};

const importCookies = async (): Promise<{ failed: number; set: number; skipped: number }> => {
  const got = await importChromeCookies(session.fromPartition(PARTITION), {});
  writeFileSync(importedMark(), new Date().toISOString());
  return got;
};

// Imported once per install, marked in userData, so a later launch arrives signed in without prompting the Keychain again.
const importIfNeeded = async (): Promise<void> => {
  if (existsSync(importedMark())) return;
  await importCookies().catch((error) => console.error(String(error)));
};

const openExternal = (url: unknown): void => {
  if (typeof url === "string" && /^https?:\/\//i.test(url)) void shell.openExternal(url);
};

const guardWebview = (contents: WebContents): void => {
  contents.setWindowOpenHandler((details) => {
    if (!/^https?:\/\//i.test(details.url)) return { action: "deny" };
    if (details.disposition === "new-window") {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          backgroundColor: "#ffffff",
          frame: false,
          fullscreenable: false,
          parent: mainWindow,
          resizable: false,
          roundedCorners: true,
          show: false,
          webPreferences: { contextIsolation: true, nodeIntegration: false, partition: PARTITION },
        },
      };
    }
    void contents.loadURL(details.url);
    return { action: "deny" };
  });
  contents.on("did-create-window", (child, { url }) => openPopup({ child, url, opener: contents.getTitle() }));
};

// The rect comes in CSS pixels of a page that may be zoomed, and the screen takes device-independent ones.
const screenBounds = (rect: Rect): Electron.Rectangle => {
  const area = mainWindow?.getContentBounds();
  const zoom = mainWindow?.webContents.getZoomFactor() ?? 1;
  return {
    height: Math.round(rect.height * zoom),
    width: Math.round(rect.width * zoom),
    x: Math.round((area?.x ?? 0) + rect.x * zoom),
    y: Math.round((area?.y ?? 0) + rect.y * zoom),
  };
};

const placePopup = (id: number, rect: Rect): void => {
  const popup = popups.get(id);
  if (!popup) return;
  popup.rect = rect;
  popup.win.setBounds(screenBounds(rect));
  if (!popup.win.isVisible()) popup.win.show();
};

const reglue = (): void => {
  for (const [id, { rect }] of popups) if (rect) placePopup(id, rect);
};

// macOS draws the three buttons 52 by 12 whatever the page's zoom, so they centre on the room the page reports.
const LIGHTS = { height: 12, width: 52 };
let lights: Rect | undefined;

const placeLights = (): void => {
  if (!lights || !mainWindow) return;
  const zoom = mainWindow.webContents.getZoomFactor();
  mainWindow.setWindowButtonPosition({
    x: Math.round((lights.x + lights.width / 2) * zoom - LIGHTS.width / 2),
    y: Math.round((lights.y + lights.height / 2) * zoom - LIGHTS.height / 2),
  });
  mainWindow.setWindowButtonVisibility(true);
};

const zoomWindow = (to: (factor: number) => number): void => {
  const contents = mainWindow?.webContents;
  if (!contents) return;
  contents.setZoomFactor(to(contents.getZoomFactor()));
  placeLights();
  reglue();
};

// Leave the parent before closing: a child of a fullscreen window drags its exit-fullscreen transition on close and crashes AppKit.
const leaveParentOnClose = (child: BrowserWindow): void => {
  child.once("close", (event) => {
    if (!child.getParentWindow()) return;
    event.preventDefault();
    child.setParentWindow(null); // external contract: Electron takes null to detach a child window
    child.close();
  });
};

export interface PopupOpenOptions {
  child: BrowserWindow;
  url: string;
  opener: string;
}

const openPopup = ({ child, url, opener }: PopupOpenOptions): void => {
  const id = child.webContents.id;
  popups.set(id, { win: child });
  leaveParentOnClose(child);
  child.once("closed", () => {
    popups.delete(id);
    mainWindow?.webContents.send("popup:closed", id);
  });
  mainWindow?.webContents.send("popup:open", { id, opener, origin: new URL(url).host });
};

// The traffic lights stay hidden until the page reports their place, so they never flash at Electron's default inset first.
const createWindow = (): void => {
  const win = new BrowserWindow({
    backgroundColor: "#17151e",
    height: 900,
    minHeight: 560,
    minWidth: 760,
    show: false,
    title: NAME,
    titleBarStyle: "hiddenInset",
    webPreferences: { contextIsolation: true, preload: UI_PRELOAD, sandbox: true, webviewTag: true },
    width: 1280,
  });
  win.setWindowButtonVisibility(false);
  win.on("enter-full-screen", () => win.webContents.send("window:full-screen", true));
  win.on("leave-full-screen", () => win.webContents.send("window:full-screen", false));
  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });
  win.on("move", reglue);
  win.on("resize", reglue);
  mainWindow = win;
  void win.loadURL(`${SIDECAR_URL}/`);
};

let quitPhase: QuitPhase = "open";
let quitQuestion: AbortController | undefined;

const quitStep = (event: QuitEvent): QuitPhase => {
  const was = quitPhase;
  quitPhase = Quit.next(was, event);
  if (quitPhase === "leaving" && was !== "leaving") app.quit();
  return quitPhase;
};

// A shutdown or a script has no one to answer, so it closes any question that is up and leaves.
const quitUnasked = (): void => {
  quitQuestion?.abort();
  quitStep("unasked");
};

const agentsOnline = async (): Promise<number> => {
  const reply = await fetch(STOP_ALL_URL, { signal: AbortSignal.timeout(2000) }).catch(() => undefined);
  return Quit.onlineIn(reply?.ok ? await reply.json().catch(() => undefined) : undefined);
};

const stopAgents = async (): Promise<boolean> => {
  const reply = await fetch(STOP_ALL_URL, {
    method: "POST",
    signal: AbortSignal.timeout(STOP_ALL_MS),
  }).catch(() => undefined);
  return !!reply?.ok;
};

const askAboutAgents = async (): Promise<void> => {
  quitStep("quit");
  const online = await agentsOnline();
  if (quitStep(online ? "some-online" : "none-online") !== "asking") return;
  quitQuestion = new AbortController();
  const options = { ...Quit.question(online), noLink: true, signal: quitQuestion.signal, type: "warning" as const };
  const [window] = BrowserWindow.getAllWindows();
  const { response } = await (window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options));
  if (quitStep(Quit.answerOf(response)) !== "stopping") return;
  const isStopped = await stopAgents();
  quitStep(isStopped ? "stopped" : "stop-failed");
  if (!isStopped) dialog.showErrorBox("Could not stop the agents", "Sidecar stays open, and its menu can try again.");
};

const menu = (): Menu => {
  const open = (): void => {
    const url = BrowserWindow.getAllWindows()[0]?.webContents.getURL();
    if (url) void shell.openExternal(url);
  };
  const zoomIn = (): void => zoomWindow((factor) => Zoom.step(factor, 1));
  return Menu.buildFromTemplate([
    { role: "appMenu" },
    { role: "fileMenu" },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        {
          accelerator: "CmdOrCtrl+R",
          click: () => BrowserWindow.getAllWindows()[0]?.webContents.reload(),
          label: "Reload",
        },
        { role: "toggleDevTools" },
        { type: "separator" },
        { accelerator: "CmdOrCtrl+0", click: () => zoomWindow(() => 1), label: "Actual Size" },
        { accelerator: "CmdOrCtrl+Plus", click: zoomIn, label: "Zoom In" },
        { accelerator: "CmdOrCtrl+=", click: zoomIn, label: "Zoom In", visible: false },
        { accelerator: "CmdOrCtrl+-", click: () => zoomWindow((factor) => Zoom.step(factor, -1)), label: "Zoom Out" },
        { type: "separator" },
        { click: open, label: "Open in Chrome" },
        { click: () => void importCookies(), label: "Re-import Chrome cookies" },
      ],
    },
    { role: "windowMenu" },
  ]);
};

// A relaunch while the app sits in the dock with every window closed must open one, or it looks like nothing happened.
const reopen = (argv: string[]): void => {
  if (argv.includes(Quit.FLAG)) return quitUnasked();
  const [win] = BrowserWindow.getAllWindows();
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.focus();
};

// The preload and the safe prefs are forced here rather than trusted from the <webview> attributes.
const forceWebviewPrefs = (contents: WebContents): void => {
  contents.on("will-attach-webview", (_event, prefs) => {
    prefs.preload = WEBVIEW_PRELOAD;
    prefs.nodeIntegration = false;
    prefs.contextIsolation = true;
  });
};

const importOnly = async (): Promise<void> => {
  await app.whenReady();
  try {
    const got = await importCookies();
    console.info(`imported ${got.set} cookies (${got.skipped} skipped, ${got.failed} failed)`);
  } catch (error) {
    console.error(String(error));
  }
  app.exit(0);
};

const launch = async (): Promise<void> => {
  await app.whenReady();
  powerMonitor.on("shutdown", quitUnasked);
  webviewSession();
  app.userAgentFallback = chromeUserAgent();

  app.on("web-contents-created", (_event, contents) => {
    if (contents.getType() === "webview") guardWebview(contents);
  });
  app.on("web-contents-created", (_event, contents) => forceWebviewPrefs(contents));

  ipcMain.on("shell:info", (event) => {
    event.returnValue = {
      fullScreen: BrowserWindow.fromWebContents(event.sender)?.isFullScreen() ?? false,
      partition: PARTITION,
      preload: WEBVIEW_PRELOAD,
      userAgent: chromeUserAgent(),
    };
  });
  ipcMain.handle("shell:open-external", (_event, url: unknown) => openExternal(url));
  ipcMain.handle("shell:import-cookies", () => importCookies());
  ipcMain.handle("shell:pick-folders", async () => {
    const { filePaths } = await dialog.showOpenDialog({
      buttonLabel: "Add",
      properties: ["openDirectory", "createDirectory", "multiSelections"],
    });
    return filePaths;
  });
  ipcMain.handle("shell:pick-image", async () => {
    const { filePaths } = await dialog.showOpenDialog({
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"] }],
      properties: ["openFile"],
    });
    return filePaths[0];
  });
  ipcMain.on("popup:place", (_event, { id, rect }: { id: number; rect: Rect }) => placePopup(id, rect));
  ipcMain.on("popup:close", (_event, id: number) => popups.get(id)?.win.close());
  ipcMain.on("lights:place", (_event, rect: Rect) => {
    lights = rect;
    placeLights();
  });
  ipcMain.on("zoom:pinch", (_event, deltaY: number) => zoomWindow((factor) => Zoom.pinch(factor, deltaY)));

  Menu.setApplicationMenu(menu());

  await FirstRun.install({
    app: join(dirname(app.getPath("exe")), "..", ".."),
    plugin: SIDECAR_ROOT,
    server: SERVER_ENTRY,
    port: new URL(SIDECAR_URL).port || "80",
  });
  await startServer().catch((error) => console.error(String(error)));
  await importIfNeeded();

  createWindow();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) createWindow();
  });
};

if (process.argv.includes("--import")) {
  void importOnly();
} else if (!app.requestSingleInstanceLock() || process.argv.includes(Quit.FLAG)) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => reopen(argv));
  void launch();

  app.on("before-quit", (event) => {
    if (quitPhase === "leaving") return;
    event.preventDefault();
    if (quitPhase === "open") void askAboutAgents();
  });
  app.on("will-quit", () => server?.kill());
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
