import { isAbsolute } from "node:path";
import * as Events from "../../db/events.ts";
import type { ClaudeSetup } from "../../../shared/types/claude.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Host } from "../../../lib/claude.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { expandHome } from "../../../lib/sidecar/paths.ts";
import { errorText } from "../../../lib/text.ts";
import { Account } from "../account.ts";
import { ClaudeInstaller } from "./installer.ts";
import { ClaudeInstalls } from "./install.ts";
import { ClaudeUpdate } from "./update.ts";

// npm takes the old Claude Code away before it puts the new one down, which can take a few seconds.
const GONE_MS = 10_000;

let attempt: Extract<ClaudeSetup, { kind: "installing" | "failed" }> | undefined;
let isThere = !!Host.installed();
let missedAt = isThere ? undefined : Date.now();

// A Claude Code too old to say who is signed in still runs, so only a plain no counts as signed out.
const isSignedIn = async (): Promise<boolean> => {
  const account = await Account.read().catch((error: unknown) => {
    console.error("[claude] could not read who is signed in", error);
  });
  return account?.isSignedIn ?? true;
};

const state = async (): Promise<ClaudeSetup> => {
  if (attempt?.kind === "installing") return { ...attempt, ...filled({ download: await ClaudeInstaller.download() }) };
  if (!Host.installed()) return attempt ?? { kind: "missing" };
  if (await isSignedIn()) return { kind: "ready" };
  const { method, refused: reason } = Account.signIn();
  return method ? { kind: "signing-in", method } : { kind: "signed-out", ...filled({ reason }) };
};

const publish = async (): Promise<void> => Events.publish({ topic: "setup.changed", key: "", data: await state() });

/** Since when the projects here have had no Claude Code to run on. */
const goneSince = (): number | undefined => (!isThere && Projects.list().length ? missedAt : undefined);

/** Whether Claude Code came or went since the last look, or came back before its going was told. */
const isMoved = (): boolean => {
  const isFound = !!Host.installed();
  const isBack = isFound && !!missedAt;
  missedAt = isFound ? undefined : (missedAt ?? Date.now());
  const isNow = isFound || (isThere && Date.now() - (missedAt ?? 0) < GONE_MS);
  if (isNow === isThere) return isBack;
  isThere = isNow;
  attempt = undefined;
  console.info(`[claude] Claude Code is ${isThere ? "on" : "gone from"} this Mac`);
  return true;
};

const tell = async (): Promise<void> => {
  await publish();
  if (isThere) await ClaudeUpdate.check();
};

/** Notices a Claude Code that somebody else put on this Mac or took off it. */
const look = async (): Promise<void> => {
  if (attempt?.kind !== "installing" && isMoved()) await tell();
};

const settle = async (): Promise<void> => {
  const failure = await ClaudeInstaller.run().catch((error: unknown) => {
    console.error("[claude] could not install it", error);
    return errorText(error);
  });
  attempt = failure ? { kind: "failed", reason: failure } : undefined;
  isMoved();
  await tell();
};

/** Installs Claude Code where there is none yet, and a second press joins the one that runs. */
const install = async (): Promise<ClaudeSetup> => {
  if (attempt?.kind === "installing" || Host.installed()) return state();
  attempt = { kind: "installing" };
  await publish();
  settle().catch((error: unknown) => console.error("[claude] could not tell how the install went", error));
  return attempt;
};

// zsh answers `which claude` with "claude: aliased to <path>" where the user set one.
const pathIn = (said: string): string =>
  expandHome(
    said
      .trim()
      .replace(/^claude: aliased to /, "")
      .replace(/^(['"])(.*)\1$/, "$2"),
  );

/** Runs the Claude Code at the path the user gave from now on. */
const locate = async (said: string): Promise<ClaudeSetup> => {
  const path = pathIn(said);
  if (!isAbsolute(path)) throw new Refusal("That isn't a path like /opt/homebrew/bin/claude");
  if (!(await ClaudeInstalls.at(path))) throw new Refusal(`There is no Claude Code at ${path}`);
  SidecarConfig.write({ claudeBinary: path });
  isMoved();
  await tell();
  return state();
};

/** Why the last install did not go through. */
const refused = (): string | undefined => (attempt?.kind === "failed" ? attempt.reason : undefined);

export const ClaudeSetups = { goneSince, install, locate, look, refused, state };
