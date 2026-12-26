import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { MoveInScene, MoveInShell } from "../../../shared/types/move-in.ts";

const shell: MoveInShell = {
  onScene: (cb) => {
    const handler = (_event: IpcRendererEvent, scene: MoveInScene): void => cb(scene);
    ipcRenderer.on("move-in:told", handler);
    return () => ipcRenderer.off("move-in:told", handler);
  },
  press: () => ipcRenderer.send("move-in:press"),
  said: () => ipcRenderer.send("move-in:said"),
  scene: () => ipcRenderer.invoke("move-in:scene"),
};

contextBridge.exposeInMainWorld("moveIn", shell);
