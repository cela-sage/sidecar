import { contextBridge, ipcRenderer, webUtils } from "electron";
import { sendPinches } from "./pinch.ts";

interface ShellInfo {
  fullScreen: boolean;
  partition: string;
}

interface Rect { height: number; width: number; x: number; y: number }
interface PopupOpen { id: number; opener: string; origin: string }

const info = ipcRenderer.sendSync("shell:info") as ShellInfo;

const subscribe = <T>(channel: string, cb: (payload: T) => void): (() => void) => {
  const handler = (_event: unknown, payload: T): void => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.off(channel, handler);
};

contextBridge.exposeInMainWorld("sidecarShell", {
  closePopup: (id: number): void => ipcRenderer.send("popup:close", id),
  importCookies: (): Promise<{ failed: number; set: number; skipped: number }> => ipcRenderer.invoke("shell:import-cookies"),
  isFullScreen: info.fullScreen,
  onFullScreen: (cb: (full: boolean) => void): (() => void) => subscribe("window:full-screen", cb),
  onPopupClosed: (cb: (id: number) => void): (() => void) => subscribe("popup:closed", cb),
  onPopupOpen: (cb: (open: PopupOpen) => void): (() => void) => subscribe("popup:open", cb),
  openInChrome: (url: string): Promise<void> => ipcRenderer.invoke("shell:open-external", url),
  partition: info.partition,
  pathOf: (file: File): string => webUtils.getPathForFile(file),
  pickFolders: (): Promise<string[]> => ipcRenderer.invoke("shell:pick-folders"),
  pickImage: (): Promise<string | undefined> => ipcRenderer.invoke("shell:pick-image"),
  placeLights: (rect: Rect): void => ipcRenderer.send("lights:place", rect),
  placePopup: (id: number, rect: Rect): void => ipcRenderer.send("popup:place", { id, rect }),
});

sendPinches();
