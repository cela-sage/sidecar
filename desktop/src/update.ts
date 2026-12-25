import { mkdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { app, BrowserWindow, type DownloadItem, ipcMain, session } from "electron";
import { Env } from "../../lib/env.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { failureText } from "../../lib/text.ts";
import { Releases } from "../../lib/update.ts";
import { UpdatePress, type AppRelease, type AppUpdate, type UpdateEvent } from "../../shared/types/update.ts";
import { Update } from "../../shared/utils/update.ts";
import { swap } from "./swap.ts";
import { WebPages } from "./web.ts";

let step: AppUpdate["step"] = { kind: "off" };
let item: DownloadItem | undefined;

const told = (): AppUpdate => ({ version: app.getVersion(), step });

const hear = (event: UpdateEvent): void => {
  const was = step.kind;
  step = Update.next(step, event);
  if (step.kind !== was) console.info(`[update] ${step.kind}${"release" in step ? ` ${step.release.version}` : ""}`);
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send("update:told", told());
};

const refuse = (reason: string, isByHand = false): void => {
  console.error(`[update] ${reason}`);
  hear({ kind: "refused", reason, isByHand });
};

const folder = (): string => join(Sidecar.home(), "update");
const zipOf = ({ version }: AppRelease): string => join(folder(), `Sidecar-${version}.zip`);
const partOf = (release: AppRelease): string => `${zipOf(release)}.part`;

const isHeld = async (release: AppRelease): Promise<boolean> =>
  (await stat(zipOf(release)).catch(() => undefined))?.size === release.size;

const look = async (): Promise<void> => {
  const release = await Releases.latest();
  if (!release || !Update.isNewer(release.version, app.getVersion()))
    return rm(folder(), { force: true, recursive: true });
  hear({ kind: "found", release, isHeld: await isHeld(release) });
};

const ended = async (release: AppRelease, state: "cancelled" | "completed" | "interrupted"): Promise<void> => {
  item = undefined;
  if (state === "cancelled") return hear({ kind: "stopped" });
  if (state === "interrupted") return refuse("The download broke off");
  await rename(partOf(release), zipOf(release));
  if (await isHeld(release)) return hear({ kind: "downloaded" });
  await rm(folder(), { force: true, recursive: true });
  refuse("The download came back as another file than the one that was released");
};

const follow = (release: AppRelease, download: DownloadItem): void => {
  item = download;
  download.setSavePath(partOf(release));
  download.on("updated", (_event, state) =>
    state === "interrupted"
      ? refuse("The connection broke")
      : hear({ kind: "received", bytes: download.getReceivedBytes() }),
  );
  download.once("done", (_event, state) => void ended(release, state).catch((error) => refuse(failureText(error))));
};

// One that broke goes on where it stopped, and a new one clears what an older version left.
const download = async (release: AppRelease): Promise<void> => {
  hear({ kind: "received", bytes: item?.getReceivedBytes() ?? 0 });
  if (item?.canResume()) return item.resume();
  await rm(folder(), { force: true, recursive: true });
  await mkdir(folder(), { recursive: true });
  const from = session.fromPartition("update", { cache: false });
  from.once("will-download", (_event, started) => follow(release, started));
  from.downloadURL(release.url);
};

const go = async (): Promise<void> => {
  if (!("release" in step) || step.kind === "downloading" || step.kind === "installing") return;
  const flaw = swap.flaw();
  if (flaw) return refuse(flaw);
  const { release } = step;
  if (!(await isHeld(release))) return download(release);
  hear({ kind: "installing" });
  await swap.put(release, zipOf(release));
};

const PRESSES: Record<UpdatePress, () => void> = {
  go: () => void go().catch((error: unknown) => refuse(failureText(error))),
  stop: () => item?.cancel(),
  "by-hand": () => WebPages.openInChrome(Releases.byHand),
};

const answer = (): void => {
  ipcMain.handle("update:tell", told);
  ipcMain.handle("update:look", look);
  ipcMain.on("update:press", (_event, press: unknown) => PRESSES[UpdatePress.parse(press)]());
};

// What macOS says of a refusal names requirements and paths, so the log keeps that and the user reads what to do.
const refused = (error: unknown): void => {
  console.error(`[update] ${failureText(error)}`);
  refuse("macOS would not put it in place, so download it by hand this once", true);
};

const lookQuietly = (): Promise<void> =>
  look().catch((error: unknown) => console.warn(`[update] could not look for one: ${failureText(error)}`));

// `pnpm try --update` names a site of its own, whose next version is made up.
const isTried = !app.isPackaged && Env.update.isElsewhere;

/** Looks for a newer Sidecar from now on, where this app is the one to replace. */
const start = ({ isInstalled }: { isInstalled: boolean }): void => {
  answer();
  if (!isInstalled && !isTried) return;
  swap.listen(refused);
  hear({ kind: "started" });
  void lookQuietly();
  setInterval(lookQuietly, Env.update.everyMs);
};

/** Sidecar replacing itself with its next version, each step only once the user asks for it. */
export const Updates = { start };
