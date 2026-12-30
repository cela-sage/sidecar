import { join } from "node:path";
import tokens from "@cela/design/tokens.json" with { type: "json" };
import { BrowserWindow, type BrowserWindowConstructorOptions, Menu, type Rectangle, screen } from "electron";
import { Desktop } from "../../lib/desktop.ts";
import { Pace } from "../../lib/pace.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { Hello } from "./hello.ts";
import { AppLog } from "./log.ts";
import { Popups, type Rect } from "./popup.ts";
import { WebPages } from "./web.ts";
import { Zoom } from "./zoom.ts";

const PRELOAD = join(__dirname, "preload-ui.cjs");
// macOS draws the three buttons 52 by 12, so they centre on the room the page reports.
const LIGHTS = { height: 12, width: 52 };

const frame: BrowserWindowConstructorOptions = {
  backgroundColor: tokens.color.tokens.find((token) => token.name === "canvas")?.value.dark,
  height: 900,
  minHeight: 560,
  minWidth: 760,
  show: false,
  title: Desktop.name,
  titleBarStyle: "hiddenInset",
  width: 1280,
};

export interface WindowStart {
  bounds?: Rectangle;
  onShown?: () => void;
}

// The traffic lights stay hidden until the page reports their place, so they never flash at Electron's default inset first.
const create = ({ bounds, onShown }: WindowStart = {}): void => {
  const win = new BrowserWindow({
    ...frame,
    ...bounds,
    webPreferences: { contextIsolation: true, preload: PRELOAD, sandbox: true, webviewTag: true },
  });
  win.setWindowButtonVisibility(false);
  win.on("enter-full-screen", () => win.webContents.send("window:full-screen", true));
  win.on("leave-full-screen", () => win.webContents.send("window:full-screen", false));
  win.once("ready-to-show", () => {
    win.show();
    onShown?.();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    WebPages.openInChrome(url);
    return { action: "deny" };
  });
  win.on("move", Popups.reglue);
  win.on("resize", Popups.reglue);
  Zoom.allowPinch(win.webContents);
  AppLog.watch(win);
  Hello.prove(win);
  void win.loadURL(`${SidecarServer.url}/`);
};

const first = (): BrowserWindow | undefined => BrowserWindow.getAllWindows()[0];

// A relaunch while the app sits in the dock with every window closed must open one, or it looks like nothing happened.
const show = (): void => {
  const win = first();
  if (!win) return create();
  if (win.isMinimized()) win.restore();
  win.focus();
};

const placeLights = (win: BrowserWindow, room: Rect): void => {
  win.setWindowButtonPosition({
    x: Math.round(room.x + room.width / 2 - LIGHTS.width / 2),
    y: Math.round(room.y + room.height / 2 - LIGHTS.height / 2),
  });
  win.setWindowButtonVisibility(true);
};

const isPointerIn = (win: BrowserWindow, room: Rect): boolean => {
  const pointer = screen.getCursorScreenPoint();
  const area = win.getContentBounds();
  const x = pointer.x - area.x - room.x;
  const y = pointer.y - area.y - room.y;
  return x >= 0 && x < room.width && y >= 0 && y < room.height;
};

/** Settles once the pointer is off a part of the page, also where macOS keeps it from the page, over a drag region or the window's buttons. */
const pointerLeaves = async (win: BrowserWindow, room: Rect): Promise<void> => {
  await Pace.until(() => win.isDestroyed() || !isPointerIn(win, room), { every: 80 });
};

const importCookies = (): void => void WebPages.importCookies().catch((error) => console.error(String(error)));

const menu = (): Menu =>
  Menu.buildFromTemplate([
    { role: "appMenu" },
    { role: "fileMenu" },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { accelerator: "CmdOrCtrl+R", click: () => first()?.webContents.reload(), label: "Reload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { click: () => WebPages.openInChrome(first()?.webContents.getURL()), label: "Open in Chrome" },
        { click: importCookies, label: "Import Chrome cookies" },
      ],
    },
    { role: "windowMenu" },
  ]);

export const SidecarWindow = { create, frame, menu, placeLights, pointerLeaves, show };
