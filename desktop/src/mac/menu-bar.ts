import { join } from "node:path";
import { app, BrowserWindow, Menu, type MenuItemConstructorOptions, Tray } from "electron";
import { Desktop } from "../../../lib/desktop.ts";
import { Pace } from "../../../lib/pace.ts";
import { MenuBarSeen } from "../../../shared/types/desktop.ts";
import type { Place } from "../../../shared/types/place.ts";
import { api } from "../api.ts";
import { ServerLines } from "../server/lines.ts";

const DOCK = "dock";

let icon: Tray | undefined;

const isShown = (): boolean => !!icon;

// macOS ignores a hide that comes within a second of the last one.
const dock = Pace.spaced({ apartMs: 1100, settleMs: 0 }, () => {
  if (isShown() && !BrowserWindow.getAllWindows().length) app.dock?.hide();
  else if (!app.dock?.isVisible()) void app.dock?.show();
});

/** Sidecar stands in the Dock while it has a window, and also without one where no icon in the menu bar shows that it runs. */
const settle = (): void => dock.soon(DOCK);

const stay = (): void => {
  for (const window of BrowserWindow.getAllWindows()) window.close();
};

const goTo = async (place: Place): Promise<void> => {
  await api.follow
    .point(place)
    .catch((error: unknown) => console.error("[menu bar] the press did not reach Sidecar's server", error));
};

const hide = (): Promise<void> =>
  api.menuBar.show({ isOn: false }).catch((error: unknown) => console.error("[menu bar] the icon stays", error));

const menuOf = ({ lines }: MenuBarSeen, open: () => void): MenuItemConstructorOptions[] => [
  { click: open, label: `Open ${Desktop.name}` },
  { type: "separator" },
  ...lines.map(({ label, place }) => ({
    click: () => {
      open();
      if (place) void goTo(place);
    },
    label,
  })),
  { type: "separator" },
  { click: () => void hide(), label: "Hide this icon" },
  { label: `Quit ${Desktop.name}`, role: "quit" },
];

const draw = (seen: MenuBarSeen, open: () => void): void => {
  if (seen.isShown) {
    icon ??= new Tray(join(__dirname, Desktop.menuBarIcon));
    icon.setToolTip(Desktop.name);
    icon.setTitle(seen.waiting ? String(seen.waiting) : "");
    icon.setContextMenu(Menu.buildFromTemplate(menuOf(seen, open)));
  } else {
    icon?.destroy();
    icon = undefined;
  }
  settle();
};

const follow = (show: () => void): Promise<never> => {
  const open = (): void => {
    show();
    app.focus({ steal: true });
  };
  app.on("browser-window-created", settle);
  return ServerLines.follow({
    onLine: (seen) => draw(seen, open),
    path: "/api/desktop/menu-bar",
    schema: MenuBarSeen,
  });
};

export const MenuBar = { follow, isShown, settle, stay };
