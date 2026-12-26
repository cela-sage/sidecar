import { existsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, BrowserWindow, session, shell, type Session, type WebContents } from "electron";
import { Desktop } from "../../lib/desktop.ts";
import { Pace } from "../../lib/pace.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { Reach } from "../../lib/web/reach.ts";
import type { ChromeCopy } from "../../shared/types/web.ts";
import { OwnHost } from "../../shared/utils/own-host.ts";
import { ChromeCookies, type CookieImport } from "./cookies.ts";
import { Popups } from "./popup.ts";
import { Zoom } from "./zoom.ts";

const PARTITION = "persist:sidecar";
const PRELOAD = join(__dirname, "preload-webview.cjs");

const isWeb = (url: string): boolean => /^https?:\/\//i.test(url);

const openInChrome = (url: unknown): void => {
  if (typeof url === "string" && isWeb(url)) void shell.openExternal(url);
};

const chromeUserAgent = (): string =>
  session.defaultSession
    .getUserAgent()
    .replace(new RegExp(` (Electron|${Desktop.name}|sidecar-desktop)/\\S+`, "g"), "");

// Stripped for webviews alone, so an inline script runs in the real page's world, but a Sidecar page keeps its own, or a site could frame it.
const stripPagePolicy = (ses: Session): void => {
  ses.webRequest.onHeadersReceived((details, done) => {
    const isOwn = OwnHost.isOrigin({ host: new URL(SidecarServer.url).host, origin: new URL(details.url).origin });
    const kept = Object.entries(details.responseHeaders ?? {}).filter(
      ([name]) => isOwn || !/^content-security-policy/i.test(name),
    );
    done({ responseHeaders: Object.fromEntries(kept) });
  });
};

const verifyLoopback = async (hostname: string, done: (verdict: number) => void): Promise<void> => {
  done((await Reach.resolve(hostname)) === "loopback" ? 0 : -3);
};

const answers = { no: "cookies-declined", yes: "cookies-imported-v3" };
const imports = Pace.shared<CookieImport>();

const answerFile = (answer: keyof typeof answers): string => join(app.getPath("userData"), answers[answer]);

const keepAnswer = (answer: keyof typeof answers): void => writeFileSync(answerFile(answer), new Date().toISOString());

const importCookies = (): Promise<CookieImport> =>
  imports("chrome", async () => {
    const got = await ChromeCookies.copyInto(session.fromPartition(PARTITION));
    if (!got.set) throw new Error(`no Chrome cookie could be read, ${got.skipped} skipped and ${got.failed} failed`);
    keepAnswer("yes");
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send("cookies:imported");
    return got;
  });

const chromeCopy = (): ChromeCopy => {
  const isChromeHere = ChromeCookies.areThere();
  const copiedAt = statSync(answerFile("yes"), { throwIfNoEntry: false })?.mtimeMs;
  return { canAsk: isChromeHere && !copiedAt && !existsSync(answerFile("no")), copiedAt, isChromeHere };
};

const declineCookies = (): void => keepAnswer("no");

const guard = (contents: WebContents): void => {
  contents.setWindowOpenHandler(({ url, disposition }) => {
    if (!isWeb(url)) return { action: "deny" };
    if (disposition !== "new-window") {
      void contents.loadURL(url);
      return { action: "deny" };
    }
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        backgroundColor: "#ffffff",
        frame: false,
        fullscreenable: false,
        parent: (contents.hostWebContents && BrowserWindow.fromWebContents(contents.hostWebContents)) ?? undefined,
        resizable: false,
        roundedCorners: true,
        show: false,
        webPreferences: { contextIsolation: true, nodeIntegration: false, partition: PARTITION },
      },
    };
  });
  contents.on("did-create-window", (child, { url }) => Popups.open({ child, url, opener: contents.getTitle() }));
};

// The preload and the safe prefs are forced here rather than trusted from the <webview> attributes.
const forcePrefs = (contents: WebContents): void => {
  contents.on("will-attach-webview", (_event, prefs) => {
    prefs.preload = PRELOAD;
    prefs.nodeIntegration = false;
    prefs.contextIsolation = true;
  });
};

const start = (): void => {
  const ses = session.fromPartition(PARTITION);
  ses.setUserAgent(chromeUserAgent());
  stripPagePolicy(ses);
  ses.setCertificateVerifyProc(({ errorCode, hostname }, done) => {
    if (!errorCode) return done(-3);
    void verifyLoopback(hostname, done);
  });
  app.userAgentFallback = chromeUserAgent();
  app.on("web-contents-created", (_event, contents) => {
    forcePrefs(contents);
    if (contents.getType() !== "webview") return;
    guard(contents);
    Zoom.allowPinch(contents);
  });
};

/** The pages Sidecar shows from the web, in a session of their own that takes Chrome's cookies once the user says yes. */
export const WebPages = {
  chromeCopy,
  declineCookies,
  importCookies,
  openInChrome,
  partition: PARTITION,
  start,
};
