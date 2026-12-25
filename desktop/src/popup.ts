import type { BrowserWindow } from "electron";

/** A place in the window, as the page measures it. */
export interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface Opened {
  child: BrowserWindow;
  url: string;
  opener: string;
}

interface Popup {
  win: BrowserWindow;
  parent?: BrowserWindow;
  rect?: Rect;
}

// Each OAuth popup is a real child window, not a DOM node, because only a true auxiliary window keeps window.opener alive.
const popups = new Map<number, Popup>();

const place = (id: number, rect: Rect): void => {
  const popup = popups.get(id);
  if (!popup) return;
  popup.rect = rect;
  const area = popup.parent?.getContentBounds();
  popup.win.setBounds({
    height: Math.round(rect.height),
    width: Math.round(rect.width),
    x: Math.round((area?.x ?? 0) + rect.x),
    y: Math.round((area?.y ?? 0) + rect.y),
  });
  if (!popup.win.isVisible()) popup.win.show();
};

const reglue = (): void => {
  for (const [id, { rect }] of popups) if (rect) place(id, rect);
};

// Leave the parent before closing: a child of a fullscreen window drags its exit-fullscreen transition on close and crashes AppKit.
const leaveParentOnClose = (child: BrowserWindow): void => {
  child.once("close", (event) => {
    if (!child.getParentWindow()) return;
    event.preventDefault();
    child.setParentWindow(null); // external contract: Electron takes null to detach a child window
    child.close();
  });
};

const open = ({ child, url, opener }: Opened): void => {
  const { id } = child.webContents;
  const parent = child.getParentWindow() ?? undefined;
  const page = parent?.webContents;
  popups.set(id, { win: child, parent });
  leaveParentOnClose(child);
  child.once("closed", () => {
    popups.delete(id);
    if (page && !page.isDestroyed()) page.send("popup:closed", id);
  });
  page?.send("popup:open", { id, opener, origin: new URL(url).host });
};

const close = (id: number): void => popups.get(id)?.win.close();

/** The windows a page opens to sign in, held over the place the app draws for them. */
export const Popups = { close, open, place, reglue };
