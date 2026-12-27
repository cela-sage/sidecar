import { once } from "node:events";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { app, BrowserWindow, ipcMain, Menu } from "electron";
import { Desktop } from "../../../lib/desktop.ts";
import { MacApp } from "../../../lib/mac-app.ts";
import { Pace } from "../../../lib/pace.ts";
import { failureText } from "../../../lib/text.ts";
import type { MoveInHome, MoveInScene } from "../../../shared/types/move-in.ts";
import { Update } from "../../../shared/utils/update.ts";
import { AppPlace } from "../../app-place.ts";
import { SidecarWindow } from "../window.ts";
import { Handover } from "./handover.ts";

const BUILT = join(process.resourcesPath, "..", "..");
const OPENS_MS = 60_000;
const SAID_MS = 10_000;

const failure = (error: unknown): MoveInScene => {
  if (AppPlace.isRefused(error)) return { kind: "refused" };
  const text = failureText(error);
  return { kind: "failed", reason: /no space left/i.test(text) ? "There's no room left on this Mac." : text };
};

const isNeeded = (): boolean => app.isPackaged && !app.isInApplicationsFolder();

const draw = (): BrowserWindow => {
  const win = new BrowserWindow({
    ...SidecarWindow.frame,
    trafficLightPosition: { x: 12, y: 16 },
    webPreferences: { contextIsolation: true, preload: join(__dirname, "preload-move-in.cjs"), sandbox: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.once("ready-to-show", () => win.show());
  void win.loadFile(join(__dirname, "move-in", "index.html"));
  return win;
};

interface Asking {
  disk?: string;
  held: string;
  target: string;
}

const ask = ({ disk, held, target }: Asking): void => {
  let place = target;
  const homeOf = (): MoveInHome | undefined => {
    if (place !== Desktop.own || (held && place === target)) return undefined;
    return existsSync(Desktop.everyones) ? "beside the older one" : "alone";
  };
  let scene: MoveInScene = { held: held || undefined, home: homeOf(), kind: "asks", version: app.getVersion() };
  const tell = (next: MoveInScene): void => {
    scene = next;
    win.webContents.send("move-in:told", next);
  };

  const comeBack = async (): Promise<void> => {
    const isOpening = await Handover.open(place, { bounds: win.getBounds(), disk, pid: process.pid });
    const isLeft = (): boolean => scene.kind === "leaves";
    if (!isOpening || !(await Pace.until(isLeft, { every: 250, within: OPENS_MS }))) tell({ kind: "stuck" });
  };
  const showFolders = async (): Promise<void> => {
    for (const folder of [dirname(Desktop.everyones), disk ?? dirname(BUILT)]) await MacApp.show(folder);
    tell({ kind: "refused" });
  };
  const moveIn = async (): Promise<void> => {
    tell({ kind: "moves" });
    try {
      place = await AppPlace.put({ app: target, built: BUILT, orElse: Desktop.own });
      for (const one of Desktop.places) await MacApp.quit(one);
      tell({ hasDisk: !!disk, home: homeOf(), kind: "in" });
      await once(ipcMain, "move-in:said", { signal: AbortSignal.timeout(SAID_MS) }).catch(() => undefined);
      await comeBack();
    } catch (error) {
      tell(failure(error));
    }
  };
  const presses: Partial<Record<MoveInScene["kind"], () => Promise<void>>> = {
    asks: moveIn,
    failed: moveIn,
    refused: showFolders,
    stuck: comeBack,
  };

  ipcMain.handle("move-in:scene", () => scene);
  ipcMain.on("move-in:press", () => void presses[scene.kind]?.());
  Handover.onLeave(() => tell({ kind: "leaves" }));
  const win = draw();
};

const current = async (): Promise<string | undefined> => {
  for (const one of Desktop.places) {
    const held = await MacApp.versionOf(one);
    if (held && !Update.isNewer(app.getVersion(), held)) return one;
  }
  return undefined;
};

const asking = async (): Promise<Asking> => {
  const target = AppPlace.target();
  return { disk: await MacApp.diskOf(BUILT), held: await MacApp.versionOf(target), target };
};

/** Sidecar opened from the disk it came on asks to move into Applications, and touches nothing else on the Mac before that. */
const start = async (): Promise<void> => {
  app.setPath("userData", mkdtempSync(join(tmpdir(), "sidecar-move-in-")));
  app.on("window-all-closed", () => app.quit());
  await app.whenReady();
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "appMenu" }, { role: "windowMenu" }]));
  const there = await current();
  if (!there) return ask(await asking());
  await MacApp.open(there);
  app.quit();
};

/** The server follows whichever Sidecar is opened, so one that everyone has gives way to a newer one of the user's own. */
const givesWay = async (): Promise<boolean> => {
  if (!app.isPackaged || BUILT !== Desktop.everyones || !existsSync(Desktop.own)) return false;
  if (!Update.isNewer(await MacApp.versionOf(Desktop.own), app.getVersion())) return false;
  app.releaseSingleInstanceLock();
  await MacApp.open(Desktop.own);
  return true;
};

export const MoveIn = { givesWay, isNeeded, start };
