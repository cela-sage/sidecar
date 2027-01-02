import { once } from "node:events";
import { join } from "node:path";
import { app, BrowserWindow, dialog, ipcMain, Menu, powerMonitor } from "electron";
import { Desktop } from "../../lib/desktop.ts";
import { LogListen } from "../../lib/log/index.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { Quit } from "../../shared/utils/quit.ts";
import { FirstRun } from "./first-run.ts";
import { Hello } from "./hello.ts";
import { AppLog } from "./log.ts";
import { MenuBar } from "./mac/menu-bar.ts";
import { Notices } from "./mac/notices.ts";
import { Power } from "./mac/power.ts";
import { Handover, MoveIn } from "./move-in/index.ts";
import { Popups, type Rect } from "./popup.ts";
import { Quitting } from "./quit.ts";
import { OwnServer } from "./server/own.ts";
import { Updates } from "./update.ts";
import { WebPages } from "./web.ts";
import { SidecarWindow } from "./window.ts";

const FROM_DISK = Handover.of(process.argv);
const REPO = join(__dirname, "..", "..");
const IN_APP = {
  bundle: join(process.resourcesPath, "..", ".."),
  entry: join(process.resourcesPath, "output", "server", "index.mjs"),
  root: join(process.resourcesPath, "plugin"),
};
const IN_REPO = { bundle: Desktop.app(), entry: join(REPO, ".output", "server", "index.mjs"), root: REPO };

const reopen = (argv: string[]): void => (argv.includes(Quit.FLAG) ? Quitting.unasked() : SidecarWindow.show());

const pick = async (options: Electron.OpenDialogOptions): Promise<string[]> =>
  (await dialog.showOpenDialog(options)).filePaths;

const answerPage = (): void => {
  const windowOf = (event: Electron.IpcMainEvent): BrowserWindow | undefined =>
    BrowserWindow.fromWebContents(event.sender) ?? undefined;

  ipcMain.on("shell:info", (event) => {
    event.returnValue = {
      fullScreen: windowOf(event)?.isFullScreen() ?? false,
      hasMovedIn: !!FROM_DISK,
      partition: WebPages.partition,
    };
  });
  ipcMain.handle("shell:open-external", (_event, url: unknown) => WebPages.openInChrome(url));
  ipcMain.handle("cookies:held", () => WebPages.chromeCopy());
  ipcMain.handle("cookies:import", () => WebPages.answerImport());
  ipcMain.handle("cookies:decline", () => WebPages.declineCookies());
  ipcMain.handle("cookies:settings", () => WebPages.openFilesSettings());
  ipcMain.handle("shell:pick-folders", () =>
    pick({ buttonLabel: "Add", properties: ["openDirectory", "createDirectory", "multiSelections"] }),
  );
  ipcMain.handle("shell:pick-image", async () => {
    const extensions = ["png", "jpg", "jpeg", "gif", "webp", "svg"];
    const [path] = await pick({ filters: [{ name: "Images", extensions }], properties: ["openFile"] });
    return path;
  });
  ipcMain.handle("shell:start-server", (_event, isAsked: unknown) => OwnServer.revive(isAsked === true));
  ipcMain.on("popup:place", (_event, { id, rect }: { id: number; rect: Rect }) => Popups.place(id, rect));
  ipcMain.on("popup:close", (_event, id: number) => Popups.close(id));
  ipcMain.handle("pointer:leaves", (event, room: Rect) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win ? SidecarWindow.pointerLeaves(win, room) : undefined;
  });
  ipcMain.on("lights:place", (event, room: Rect) => {
    const win = windowOf(event);
    if (win) SidecarWindow.placeLights(win, room);
  });
};

const importOnly = async (): Promise<void> => {
  await app.whenReady();
  try {
    const got = await WebPages.importCookies();
    console.info(`imported ${got.set} cookies (${got.skipped} skipped, ${got.failed} failed)`);
  } catch (error) {
    console.error(String(error));
  }
  app.exit(0);
};

const launch = async (): Promise<void> => {
  void OwnServer.wake();
  const [, opener] = await once(app, "ready");
  if (Notices.isPutAway(opener)) return app.exit();
  if (await MoveIn.givesWay()) return app.exit();
  const press = Notices.pressOf(opener);
  if (press?.reply) app.dock?.hide();
  AppLog.start();
  powerMonitor.on("shutdown", Quitting.unasked);
  powerMonitor.on("resume", Updates.woke);
  WebPages.start();
  answerPage();
  Menu.setApplicationMenu(SidecarWindow.menu());

  const { bundle, entry, root } = app.isPackaged ? IN_APP : IN_REPO;
  await FirstRun.install({ app: bundle, plugin: root, server: entry, port: SidecarServer.port });
  Updates.start({ isInstalled: FirstRun.isInstalled({ plugin: root }) });
  await OwnServer.start({ bundle, entry, root }).catch((error) => console.error(String(error)));
  void Hello.held();
  if (press && (await Notices.take(press))) return Quitting.unasked();
  void Notices.listen(() => reopen([]));
  void Notices.redrawIcon();
  void Power.follow();

  if (FROM_DISK) await Handover.leave(FROM_DISK);
  SidecarWindow.create(FROM_DISK && { bounds: FROM_DISK.bounds, onShown: () => void Handover.end(FROM_DISK) });
  void MenuBar.follow(() => reopen([]));
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) SidecarWindow.create();
  });
};

// No fuse covers Chromium's remote debugging, which would let any process drive the window as the user.
const isDebuggable = (): boolean =>
  ["remote-debugging-port", "remote-debugging-pipe"].some((name) => app.commandLine.hasSwitch(name));

if (isDebuggable()) {
  app.exit(1);
} else if (process.argv.includes("--import")) {
  void importOnly();
} else if (process.argv.includes(Desktop.noticeFlag)) {
  LogListen.start("app");
  void Notices.showAlone(process.argv.at(-1) ?? "");
} else if (MoveIn.isNeeded()) {
  void MoveIn.start();
} else if (!app.requestSingleInstanceLock() || process.argv.includes(Quit.FLAG)) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => reopen(argv));
  void launch();
  Quitting.guard();
  app.on("will-quit", OwnServer.stop);
  app.on("window-all-closed", MenuBar.settle);
}
