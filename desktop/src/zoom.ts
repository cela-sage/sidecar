import type { WebContents } from "electron";

// Electron keeps pinch-to-zoom off and its limits live in the page's renderer, so each load turns it on again.
const allowPinch = (contents: WebContents): void => {
  contents.on("did-finish-load", () => void contents.setVisualZoomLevelLimits(1, 5).catch(() => undefined));
};

export const Zoom = { allowPinch };
