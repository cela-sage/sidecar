import type { WebContents } from "electron";

// Electron keeps pinch-to-zoom off and its limits live in the page's renderer, so each load turns it on again.
const allowPinch = (contents: WebContents): void => {
  contents.on("did-finish-load", () => void contents.setVisualZoomLevelLimits(1, 5).catch(() => undefined));
};

// ⌘+ used to zoom the whole app and Chromium keeps that per host across launches, so a load drops a zoom an older build saved.
const keepActualSize = (contents: WebContents): void => {
  contents.on("did-finish-load", () => contents.setZoomFactor(1));
};

export const Zoom = { allowPinch, keepActualSize };
