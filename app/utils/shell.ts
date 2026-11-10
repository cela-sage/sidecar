import type { ViewRect } from "~/types/frame";

export interface PopupOpen {
  id: number;
  opener: string;
  origin: string;
}

export interface SidecarShell {
  closePopup(id: number): void;
  isFullScreen: boolean;
  onFullScreen(cb: (full: boolean) => void): () => void;
  onPopupClosed(cb: (id: number) => void): () => void;
  onPopupOpen(cb: (open: PopupOpen) => void): () => void;
  openInChrome(url: string): void;
  partition: string;
  pathOf(file: File): string;
  pickFolders(): Promise<string[]>;
  pickImage(): Promise<string | undefined>;
  placeLights(rect: ViewRect): void;
  placePopup(id: number, rect: ViewRect): void;
}

export interface WindowState {
  isFull: boolean;
  isFullScreen: boolean;
}

export interface WindowFrame {
  drags: boolean;
  hasLights: boolean;
}

export const sidecarShell = (): SidecarShell => (window as unknown as { sidecarShell: SidecarShell }).sidecarShell;

// Drag regions ignore stacking, so under a grown sheet's islands they would swallow its clicks.
export const windowFrame = ({ isFull, isFullScreen }: WindowState): WindowFrame => ({
  drags: !isFull,
  hasLights: !isFullScreen,
});
