import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { app, autoUpdater } from "electron";
import { Refusal } from "../../lib/refusal.ts";
import type { AppRelease } from "../../shared/types/update.ts";
import { Update } from "../../shared/utils/update.ts";
import { Quitting } from "./quit.ts";

export interface Swap {
  /** Why this app can't be replaced where it is. */
  flaw: () => string | undefined;
  /** Hears why a version was turned down. */
  listen: (refused: (error: unknown) => void) => void;
  /** Closes this version and opens the one in the zip. */
  put: (release: AppRelease, zip: string) => Promise<void>;
}

// Squirrel takes the update from the disk, since it says nothing of how far its own download is.
const squirrel: Swap = {
  flaw: () =>
    app.isInApplicationsFolder()
      ? undefined
      : "Sidecar updates itself only from Applications, so drag it there and open it again",
  listen: (refused) => {
    autoUpdater.on("update-downloaded", () => Quitting.toReturn(() => autoUpdater.quitAndInstall()));
    autoUpdater.on("update-not-available", () => refused(new Refusal("Squirrel found no update in the feed")));
    autoUpdater.on("error", refused);
  },
  put: async (release, zip) => {
    const feed = join(dirname(zip), "feed.json");
    await writeFile(feed, JSON.stringify({ ...release, name: release.version, url: pathToFileURL(zip).href }));
    autoUpdater.setFeedURL({ url: pathToFileURL(feed).href });
    autoUpdater.checkForUpdates();
  },
};

// A test copy is unsigned, so macOS would replace nothing: it closes, and `pnpm try` opens it again as the new version.
const tried: Swap = {
  flaw: () => undefined,
  listen: () => undefined,
  put: async () => Quitting.toReturn(() => app.exit(Update.REOPENS)),
};

/** What puts a downloaded version in the place of this one. */
export const swap = app.isPackaged ? squirrel : tried;
