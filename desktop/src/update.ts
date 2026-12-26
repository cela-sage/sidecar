import { mkdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as rest } from "node:timers/promises";
import { app, BrowserWindow, type DownloadItem, ipcMain, session } from "electron";
import { Env } from "../../lib/env.ts";
import { Log } from "../../lib/log/index.ts";
import { Refusal } from "../../lib/refusal.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { failureText } from "../../lib/text.ts";
import { Releases } from "../../lib/update.ts";
import { UpdatePress, type AppRelease, type AppUpdate, type UpdateEvent } from "../../shared/types/update.ts";
import { Update } from "../../shared/utils/update.ts";
import { api } from "./api.ts";
import { swap } from "./swap.ts";
import { WebPages } from "./web.ts";

let step: AppUpdate["step"] = { kind: "off" };
let going: { item: DownloadItem; version: string } | undefined;
let nextLook: NodeJS.Timeout | undefined;

const told = (): AppUpdate => ({ version: app.getVersion(), step });

const hear = (event: UpdateEvent): void => {
  const was = step.kind;
  step = Update.next(step, event);
  if (step.kind !== was)
    Log.note({ kind: "update", did: step.kind, ...("release" in step ? { version: step.release.version } : {}) });
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send("update:told", told());
};

const broke = (error: unknown): void => {
  console.error("[update] the download broke off", error);
  hear({ kind: "broke", reason: failureText(error) });
};

const folder = (): string => join(Sidecar.home(), "update");
const zipOf = ({ version }: AppRelease): string => join(folder(), `Sidecar-${version}.zip`);
const partOf = (release: AppRelease): string => `${zipOf(release)}.part`;

const isHeld = async (release: AppRelease): Promise<boolean> =>
  (await stat(zipOf(release)).catch(() => undefined))?.size === release.size;

const ended = async (release: AppRelease, state: "cancelled" | "completed" | "interrupted"): Promise<void> => {
  going = undefined;
  if (state === "cancelled") return;
  if (state === "interrupted") throw new Refusal("The download broke off");
  await rename(partOf(release), zipOf(release));
  if (await isHeld(release)) return hear({ kind: "downloaded" });
  await rm(folder(), { force: true, recursive: true });
  throw new Refusal("The download came back damaged");
};

const leftMs = ({ size }: AppRelease, item: DownloadItem): number | undefined => {
  const pace = item.getCurrentBytesPerSecond();
  return pace ? (Math.max(size - item.getReceivedBytes(), 0) / pace) * 1000 : undefined;
};

const follow = (release: AppRelease, item: DownloadItem): void => {
  going = { item, version: release.version };
  item.setSavePath(partOf(release));
  item.on("updated", (_event, state) => {
    if (state === "progressing")
      return hear({ kind: "received", bytes: item.getReceivedBytes(), leftMs: leftMs(release, item) });
    broke(new Refusal("The connection broke"));
    lookIn(Env.update.againMs);
  });
  item.once("done", (_event, state) => {
    if (going?.item === item) void ended(release, state).catch(broke);
  });
};

const download = async (release: AppRelease): Promise<void> => {
  const flaw = swap.flaw();
  if (flaw) return hear({ kind: "refused", reason: flaw });
  const last = going;
  if (last?.version === release.version && last.item.canResume()) return last.item.resume();
  going = undefined;
  last?.item.cancel();
  await rm(folder(), { force: true, recursive: true });
  await mkdir(folder(), { recursive: true });
  const from = session.fromPartition("update", { cache: false });
  from.once("will-download", (_event, started) => follow(release, started));
  from.downloadURL(release.url);
};

const look = async (): Promise<void> => {
  const release = await Releases.latest();
  if (!release || !Update.isNewer(release.version, app.getVersion())) {
    hear({ kind: "none" });
    return rm(folder(), { force: true, recursive: true });
  }
  const isHere = await isHeld(release);
  const was = step;
  hear({ kind: "found", release, isHeld: isHere });
  if (step !== was && step.kind === "downloading") await download(release).catch(broke);
};

const lookIn = (ms: number): void => {
  clearTimeout(nextLook);
  nextLook = setTimeout(lookQuietly, ms);
};

const lookQuietly = async (): Promise<void> => {
  await look().catch((error: unknown) => console.warn("[update] could not look for one", error));
  lookIn(step.kind === "broken" ? Env.update.againMs : Env.update.everyMs);
};

/** The network takes a moment to come back once the Mac wakes. */
const woke = async (): Promise<void> => {
  await rest(Env.update.wakeMs);
  if (step.kind !== "off") void lookQuietly();
  await api.claude
    .check()
    .catch((error: unknown) => console.warn("[update] could not look for a newer Claude Code", error));
};

// What macOS says of a refusal names requirements and paths, so the user reads what to do instead.
const refused = (error: unknown): void => {
  console.error("[update] it was not put in place", error);
  hear({ kind: "refused", reason: "macOS would not put it in place, so download it by hand this once" });
};

const restart = async (): Promise<void> => {
  if (step.kind !== "ready") return;
  const { release } = step;
  hear({ kind: "installing" });
  await swap.put(release, zipOf(release));
};

const PRESSES: Record<UpdatePress, () => void> = {
  again: () => void lookQuietly(),
  "by-hand": () => WebPages.openInChrome(Releases.byHand),
  restart: () => void restart().catch(refused),
};

const answer = (): void => {
  ipcMain.handle("update:tell", told);
  ipcMain.handle("update:look", look);
  ipcMain.on("update:press", (_event, press: unknown) => PRESSES[UpdatePress.parse(press)]());
};

// `pnpm try --update` names a site of its own, whose next version is made up.
const isTried = !app.isPackaged && Env.update.isElsewhere;

const start = ({ isInstalled }: { isInstalled: boolean }): void => {
  answer();
  if (!isInstalled && !isTried) return;
  swap.listen(refused);
  hear({ kind: "none" });
  void lookQuietly();
};

export const Updates = { start, woke };
