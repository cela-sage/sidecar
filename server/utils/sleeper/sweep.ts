import { join } from "node:path";
import { sumBy } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { andList, gigabytes, plural } from "../../../shared/utils/text.ts";
import { Documents } from "../../db/documents.ts";
import { ChiefOfStaff } from "../chief.ts";
import { SettingsFile } from "../conversation/config/settings-file.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { SleeperBook } from "./book.ts";
import { SleeperFiles, type UnsavedWork } from "./files.ts";

interface Leftover {
  session: LiveSession;
  bytes: number;
  unsaved: UnsavedWork[];
}

const DAY_MS = 24 * 60 * 60_000;
const YEAR_DAYS = 365;
const PATHS_SHOWN = 3;
const KEEP = { kind: "sleeper-keep", key: "asked", schema: z.object({ askedAt: z.number() }) };
const Days = z.number().catch(30);

const envNumber = (name: string, fallback: number): number =>
  z.coerce.number().nonnegative().catch(fallback).parse(process.env[name]);

const asleepMs = (): number => envNumber("SIDECAR_SLEEPER_DAYS", 14) * DAY_MS;

const enoughBytes = (): number => envNumber("SIDECAR_SLEEPER_GB", 1) * 1024 ** 3;

const againMs = (): number => envNumber("SIDECAR_SLEEPER_AGAIN_DAYS", 7) * DAY_MS;

let isRunning = false;

const nameOf = ({ key, agent }: LiveSession): string => agent?.name ?? Faces.nameOf(key);

/** The agents that did nothing in two weeks. A little one is left out, since its files may be a result nobody has seen yet. */
const sleepers = (): LiveSession[] =>
  liveSessions({ scope: "seated" }).filter(
    ({ presence, lastActive, seat }) =>
      presence === "offline" &&
      !!seat?.project &&
      !seat.probe &&
      seat.role !== "EA" &&
      seat.role !== "OA" &&
      !!lastActive &&
      Date.now() - lastActive > asleepMs(),
  );

// Its files stand still while it sleeps, so they are measured once for each sleep.
const measure = async ({ key, lastActive = 0 }: LiveSession): Promise<void> => {
  if ((SleeperBook.of(key)?.at ?? 0) > lastActive) return;
  SleeperBook.put(key, { at: Date.now(), bytes: await SleeperFiles.bytesOf(key) });
};

const lineOf = ({ session, bytes, unsaved }: Leftover): string => {
  const shown = unsaved.slice(0, PATHS_SHOWN).map(({ path, what }) => `${path} (${what})`);
  const more = unsaved.length - shown.length;
  const work = andList([...shown, ...(more ? [plural(more, "other folder")] : [])]);
  return `- @${nameOf(session)} (${session.key}), up to ${gigabytes(bytes)}${work ? `. Saved nowhere else: ${work}` : ""}`;
};

const filesWords = (left: Leftover[]): string => {
  const user = SidecarConfig.user();
  const total = sumBy(left, ({ bytes }) => bytes);
  const keys = left.map(({ session }) => session.key).join(" ");
  return [
    `${plural(left.length, "agent")} of your project slept for two weeks or more, and the files in their scratch folders and worktrees take up to ${gigabytes(total)}:`,
    left.map(lineOf).join("\n"),
    `Ask ${user} once, in a line or two, whether these files can go. Say how much it is, that the agents and their chats stay, and what work is saved nowhere else.`,
    `After a yes, run \`sidecar agent clean ${keys}\`, or name only the agents ${user} picks. It asks for Touch ID, and leaves every folder with unsaved work where it is. After a no, do nothing: Sidecar does not ask about these again while they sleep.`,
  ].join("\n\n");
};

const askFiles = async (project: string, asleep: LiveSession[]): Promise<void> => {
  const measured = asleep.flatMap((session) => {
    const held = SleeperBook.of(session.key);
    return held ? [{ session, held }] : [];
  });
  if (measured.some(({ held }) => Date.now() - (held.askedAt ?? 0) < againMs())) return;
  const due = measured.filter(({ held }) => !held.askedAt && held.bytes >= enoughBytes());
  const chief = due.length ? ChiefOfStaff.lasting(project) : undefined;
  if (!chief) return;
  const left: Leftover[] = [];
  for (const { session, held } of due.toSorted((a, b) => b.held.bytes - a.held.bytes))
    left.push({ session, bytes: held.bytes, unsaved: await SleeperFiles.unsaved(session.key) });
  const sent = await deliver({ key: chief.key, text: filesWords(left) });
  if (!sent.delivered) return console.error(`[sleeper] Chief of Staff did not hear about the files: ${sent.reason}`);
  for (const { session, held } of due) SleeperBook.put(session.key, { ...held, askedAt: Date.now() });
};

const keepWords = (days: number, sleeper: LiveSession): string => {
  const user = SidecarConfig.user();
  return [
    `Claude Code deletes a conversation ${plural(days, "day")} after its last message, and ${nameOf(sleeper)} has slept for two weeks. An agent whose conversation is gone still wakes, but knows only its memory.`,
    `Ask ${user} once, in a line or two, whether to keep conversations for a year instead. After a yes, set \`"cleanupPeriodDays": ${YEAR_DAYS}\` in ${join(configRoot(), "settings.json")} and change nothing else there. After a no, leave it: Sidecar does not ask again.`,
  ].join("\n\n");
};

/** Offers once, before the first conversation of a sleeping agent is deleted, to keep them for a year. */
const askKeep = async (asleep: LiveSession[]): Promise<void> => {
  const [sleeper] = asleep;
  if (!sleeper || Documents.get(KEEP)) return;
  const days = Days.parse(SettingsFile.read(join(configRoot(), "settings.json")).cleanupPeriodDays);
  const chief = days < YEAR_DAYS ? ChiefOfStaff.lasting(sleeper.seat?.project) : undefined;
  if (!chief) return;
  const sent = await deliver({ key: chief.key, text: keepWords(days, sleeper) });
  if (sent.delivered) Documents.put({ ...KEEP, value: { askedAt: Date.now() } });
};

/** Has Chief of Staff ask about what sleeping agents hold: their files once they are many, and how long their conversations stay. */
const sweep = async (): Promise<void> => {
  if (isRunning) return;
  isRunning = true;
  try {
    const asleep = sleepers();
    await askKeep(asleep);
    for (const one of asleep) await measure(one);
    for (const [project, theirs] of Map.groupBy(asleep, ({ seat }) => seat?.project ?? ""))
      await askFiles(project, theirs);
  } finally {
    isRunning = false;
  }
};

export const SleeperSweep = { sweep };
