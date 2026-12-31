import { EventEmitter } from "node:events";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { mock } from "node:test";
import { pathToFileURL } from "node:url";
import type { AppUpdate } from "../shared/types/update.ts";

interface FakeElectron {
  ask: (name: string) => Promise<unknown>;
  autoUpdater: EventEmitter;
  feed?: string;
  isOpen: boolean;
  press: (name: string, press: string) => void;
  update?: AppUpdate;
  version: string;
}

const app = new EventEmitter();
const autoUpdater = new EventEmitter();
const downloads = new EventEmitter();
const ipcMain = new EventEmitter();
const handlers = new Map<string, () => unknown>();

/** Electron as the app's main process sees it: a download is real, and what macOS's updater answers is the test's to say. */
export const electron: FakeElectron = {
  ask: async (name) => handlers.get(name)?.(),
  autoUpdater,
  isOpen: true,
  press: (name, press) => ipcMain.emit(name, {}, press),
  version: "1.0.0",
};

const quit = (): void => {
  electron.isOpen = false;
  app.emit("before-quit", { preventDefault: () => (electron.isOpen = true) });
};

const save = async (url: string, to: string): Promise<string> => {
  const reply = await fetch(url);
  await writeFile(to, Buffer.from(await reply.arrayBuffer()));
  return "completed";
};

const downloadURL = async (url: string): Promise<void> => {
  let to = "";
  const item = Object.assign(new EventEmitter(), {
    canResume: () => false,
    cancel: () => undefined,
    setSavePath: (path: string) => (to = path),
  });
  downloads.emit("will-download", {}, item);
  item.emit("done", {}, await save(url, to).catch(() => "interrupted"));
};

const send = (name: string, said: AppUpdate): void => {
  if (name === "update:told") electron.update = said;
};

mock.module(pathToFileURL(createRequire(new URL("../desktop/", import.meta.url)).resolve("electron")).href, {
  namedExports: {
    app: Object.assign(app, {
      getVersion: () => electron.version,
      isInApplicationsFolder: () => true,
      isPackaged: true,
      quit,
    }),
    autoUpdater: Object.assign(autoUpdater, {
      checkForUpdates: () => undefined,
      quitAndInstall: quit,
      setFeedURL: ({ url }: { url: string }) => (electron.feed = url),
    }),
    BrowserWindow: { getAllWindows: () => [{ webContents: { send } }] },
    dialog: {},
    ipcMain: Object.assign(ipcMain, {
      handle: (name: string, handler: () => unknown) => handlers.set(name, handler),
    }),
    Menu: {},
    session: { fromPartition: () => Object.assign(downloads, { downloadURL }) },
    Tray: {},
  },
});
