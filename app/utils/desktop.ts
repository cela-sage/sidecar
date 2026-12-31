import type { AppUpdate, UpdatePress } from "~~/shared/types/update";
import type { ViewRect } from "~/types/frame";
import type { ChromeCopy, ChromeImport } from "~~/shared/types/web";

export interface PopupOpen {
  id: number;
  opener: string;
  origin: string;
}

export interface ShellUpdate {
  look(): Promise<void>;
  onTold(cb: (update: AppUpdate) => void): () => void;
  press(press: UpdatePress): void;
  tell(): Promise<AppUpdate>;
}

export interface SidecarShell {
  chromeCopy?(): Promise<ChromeCopy>;
  closePopup(id: number): void;
  declineCookies?(): Promise<void>;
  hasMovedIn?: boolean;
  importCookies?(): Promise<ChromeImport>;
  isFullScreen: boolean;
  onCookies?(cb: () => void): () => void;
  onFullScreen(cb: (full: boolean) => void): () => void;
  onPopupClosed(cb: (id: number) => void): () => void;
  onPopupOpen(cb: (open: PopupOpen) => void): () => void;
  onStopping?(cb: (keys: string[]) => void): () => void;
  openFilesSettings?(): Promise<boolean>;
  openInChrome(url: string): void;
  partition: string;
  pathOf?(file: File): string;
  pickFolders?(): Promise<string[]>;
  pickImage?(): Promise<string | undefined>;
  placeLights(rect: ViewRect): void;
  placePopup(id: number, rect: ViewRect): void;
  pointerLeaves?(rect: ViewRect): Promise<void>;
  startServer?(isAsked: boolean): Promise<boolean>;
  update?: ShellUpdate;
}

export interface WindowState {
  isFull: boolean;
  isFullScreen: boolean;
}

export interface WindowFrame {
  drags: boolean;
  hasLights: boolean;
}

declare global {
  interface Window {
    sidecarShell: SidecarShell;
  }
}

export const sidecarShell = (): SidecarShell => window.sidecarShell;

// A plugin update reaches a running app that keeps its older shell, so what the interface marks as optional can be missing until it is reinstalled.
export const ShellPicks = {
  canPick: (): boolean => {
    const { pathOf, pickFolders, pickImage } = sidecarShell();
    return !!pathOf && !!pickFolders && !!pickImage;
  },
  folders: async (): Promise<string[]> => (await sidecarShell().pickFolders?.()) ?? [],
  image: async (): Promise<string | undefined> => sidecarShell().pickImage?.(),
  pathOf: (file: File): string | undefined => sidecarShell().pathOf?.(file),
  staleFor: (what: string): string => `Update the app to pick ${what}`,
};

// Drag regions ignore stacking, so under a grown sheet's islands they would swallow its clicks.
export const windowFrame = ({ isFull, isFullScreen }: WindowState): WindowFrame => ({
  drags: !isFull,
  hasLights: !isFullScreen,
});
