import { contextBridge, ipcRenderer, webUtils } from "electron";
import { isObject } from "../../../lib/text.ts";
import type { AppUpdate, UpdatePress } from "../../../shared/types/update.ts";
import type { ChromeCopy, ChromeImport } from "../../../shared/types/web.ts";

interface ShellInfo {
  fullScreen: boolean;
  hasMovedIn: boolean;
  partition: string;
}

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}
interface PopupOpen {
  id: number;
  opener: string;
  origin: string;
}

const isShellInfo = (value: unknown): value is ShellInfo =>
  isObject(value) &&
  typeof value.fullScreen === "boolean" &&
  typeof value.hasMovedIn === "boolean" &&
  typeof value.partition === "string";

const answer: unknown = ipcRenderer.sendSync("shell:info");
if (!isShellInfo(answer))
  console.error("[shell] shell:info answered without fullScreen, hasMovedIn and partition", answer);
const info: ShellInfo = isShellInfo(answer) ? answer : { fullScreen: false, hasMovedIn: false, partition: "" };

const subscribe = <T>(channel: string, cb: (payload: T) => void): (() => void) => {
  const handler = (_event: unknown, payload: T): void => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.off(channel, handler);
};

contextBridge.exposeInMainWorld("sidecarShell", {
  chromeCopy: (): Promise<ChromeCopy> => ipcRenderer.invoke("cookies:held"),
  closePopup: (id: number): void => ipcRenderer.send("popup:close", id),
  declineCookies: (): Promise<void> => ipcRenderer.invoke("cookies:decline"),
  hasMovedIn: info.hasMovedIn,
  importCookies: (): Promise<ChromeImport> => ipcRenderer.invoke("cookies:import"),
  isFullScreen: info.fullScreen,
  onCookies: (cb: () => void): (() => void) => subscribe("cookies:imported", cb),
  onFullScreen: (cb: (full: boolean) => void): (() => void) => subscribe("window:full-screen", cb),
  onPopupClosed: (cb: (id: number) => void): (() => void) => subscribe("popup:closed", cb),
  onPopupOpen: (cb: (open: PopupOpen) => void): (() => void) => subscribe("popup:open", cb),
  onStopping: (cb: (keys: string[]) => void): (() => void) => subscribe("quit:stopping", cb),
  openFilesSettings: (): Promise<boolean> => ipcRenderer.invoke("cookies:settings"),
  openInChrome: (url: string): Promise<void> => ipcRenderer.invoke("shell:open-external", url),
  partition: info.partition,
  pathOf: (file: File): string => webUtils.getPathForFile(file),
  pickFolders: (): Promise<string[]> => ipcRenderer.invoke("shell:pick-folders"),
  pickImage: (): Promise<string | undefined> => ipcRenderer.invoke("shell:pick-image"),
  placeLights: (rect: Rect): void => ipcRenderer.send("lights:place", rect),
  placePopup: (id: number, rect: Rect): void => ipcRenderer.send("popup:place", { id, rect }),
  pointerLeaves: (rect: Rect): Promise<void> => ipcRenderer.invoke("pointer:leaves", rect),
  startServer: (isAsked: boolean): Promise<boolean> => ipcRenderer.invoke("shell:start-server", isAsked),
  update: {
    look: (): Promise<void> => ipcRenderer.invoke("update:look"),
    onTold: (cb: (update: AppUpdate) => void): (() => void) => subscribe("update:told", cb),
    press: (press: UpdatePress): void => ipcRenderer.send("update:press", press),
    tell: (): Promise<AppUpdate> => ipcRenderer.invoke("update:tell"),
  },
});
