import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, Menu } from "electron";
import { MacApp } from "../../../lib/mac-app.ts";
import { Pace } from "../../../lib/pace.ts";
import { failureText } from "../../../lib/text.ts";
import type { MoveInScene } from "../../../shared/types/move-in.ts";
import { Update } from "../../../shared/utils/update.ts";
import { AppPlace } from "../../app-place.ts";
import { SidecarWindow } from "../window.ts";
import { Handover } from "./handover.ts";

const BUILT = join(process.resourcesPath, "..", "..");
const OPENS_MS = 60_000;
const SAID_MS = 6000;

const PLAIN = [
  { says: /no space left/i, why: "There's no room left on this Mac." },
  { says: /EACCES|EPERM|permission denied|not permitted/i, why: "macOS won't let me write in Applications." },
];

const reasonOf = (error: unknown): string => {
  const text = failureText(error);
  return PLAIN.find(({ says }) => says.test(text))?.why ?? text;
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
  let scene: MoveInScene = { held: held || undefined, kind: "asks", version: app.getVersion() };
  const tell = (next: MoveInScene): void => {
    scene = next;
    win.webContents.send("move-in:told", next);
  };

  const comeBack = async (): Promise<void> => {
    const isOpening = await Handover.open(target, { bounds: win.getBounds(), disk, pid: process.pid });
    const isLeft = (): boolean => scene.kind === "leaves";
    if (!isOpening || !(await Pace.until(isLeft, { every: 250, within: OPENS_MS }))) tell({ kind: "stuck" });
  };
  const moveIn = async (): Promise<void> => {
    tell({ kind: "moves" });
    try {
      await AppPlace.put({ app: target, built: BUILT });
      await MacApp.quit(target);
      tell({ hasDisk: !!disk, kind: "in" });
      await once(ipcMain, "move-in:said", { signal: AbortSignal.timeout(SAID_MS) }).catch(() => undefined);
      await comeBack();
    } catch (error) {
      tell({ kind: "failed", reason: reasonOf(error) });
    }
  };
  const presses: Partial<Record<MoveInScene["kind"], () => Promise<void>>> = {
    asks: moveIn,
    failed: moveIn,
    stuck: comeBack,
  };

  ipcMain.handle("move-in:scene", () => scene);
  ipcMain.on("move-in:press", () => void presses[scene.kind]?.());
  Handover.onLeave(() => tell({ kind: "leaves" }));
  const win = draw();
};

/** Sidecar opened from the disk it came on asks to move into Applications, and touches nothing else on the Mac before that. */
const start = async (): Promise<void> => {
  app.setPath("userData", mkdtempSync(join(tmpdir(), "sidecar-move-in-")));
  app.on("window-all-closed", () => app.quit());
  await app.whenReady();
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "appMenu" }, { role: "windowMenu" }]));
  const target = await AppPlace.target();
  const held = await MacApp.versionOf(target);
  const disk = await MacApp.diskOf(BUILT);
  if (!held || Update.isNewer(app.getVersion(), held)) return ask({ disk, held, target });
  await MacApp.open(target);
  app.quit();
};

export const MoveIn = { isNeeded, start };
