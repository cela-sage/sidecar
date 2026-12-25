import type { AppUpdate, UpdatePress } from "~~/shared/types/update";
import type { ViewRect } from "~/types/frame";

export interface PopupOpen {
  id: number;
  opener: string;
  origin: string;
}

export interface ShellUpdate {
  /** Looks for a newer version now. */
  look(): Promise<void>;
  onTold(cb: (update: AppUpdate) => void): () => void;
  press(press: UpdatePress): void;
  tell(): Promise<AppUpdate>;
}

export interface SidecarShell {
  /** Whether a page that wants a sign-in may still ask for Chrome's cookies, which it does until one yes or one no. */
  canAskForCookies?(): Promise<boolean>;
  closePopup(id: number): void;
  declineCookies?(): void;
  /** Copies Chrome's cookies once macOS let Sidecar, and throws where it didn't. */
  importCookies?(): Promise<void>;
  isFullScreen: boolean;
  onCookies?(cb: () => void): () => void;
  onFullScreen(cb: (full: boolean) => void): () => void;
  onPopupClosed(cb: (id: number) => void): () => void;
  onPopupOpen(cb: (open: PopupOpen) => void): () => void;
  /** Hears which agents are stopping before Sidecar quits, and none once the user stays. */
  onStopping?(cb: (keys: string[]) => void): () => void;
  openInChrome(url: string): void;
  partition: string;
  pathOf?(file: File): string;
  pickFolders?(): Promise<string[]>;
  pickImage?(): Promise<string | undefined>;
  placeLights(rect: ViewRect): void;
  placePopup(id: number, rect: ViewRect): void;
  /** Starts a server that stopped, over a stop made in a terminal only where the user asked, and says whether it answers. */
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
