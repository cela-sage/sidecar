import { atom, read, update } from "claude-code";
import type { EngineInterface } from "claude-code";

import { tell } from "./tell";
import type { ShellLanding } from "../types";

const CAVEAT =
  "<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request, and its output goes straight to the user. It's recorded here as context for later messages.</local-command-caveat>";

// Held by the host rather than the module, since a reload while a turn runs resets module variables.
const queue = atom({ plugin: "sidecar", key: "shells" }, { waiting: [], landing: [] });
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

const said = (type: "user" | "system", text: string) => ({
  message: { type, content: [{ type: "text", text }] },
});

const isLanding = (value: unknown): value is ShellLanding =>
  typeof value === "object" &&
  !!value &&
  "id" in value &&
  typeof value.id === "string" &&
  "input" in value &&
  typeof value.input === "string" &&
  "output" in value &&
  typeof value.output === "string" &&
  "ms" in value &&
  typeof value.ms === "number";

async function isTurnRunning($: EngineInterface): Promise<boolean> {
  return !!(await read($, runningTurn)).turnId;
}

// A Stop or respondToBashCommands off leaves the model to read the rows at its next turn, as the terminal's ! does.
async function landOne($: EngineInterface, { api, landing }: { api: string; landing: ShellLanding }): Promise<boolean> {
  const startsTurn = !landing.isStopped && (await $.settings.read({ key: "respondToBashCommands" })) !== false;
  if (!startsTurn) await $.session.append(said("user", CAVEAT));
  await $.session.append(said("user", landing.input));
  const from = typeof landing.startedAt === "number" ? ` from ${landing.startedAt}` : "";
  const ran = `Ran ${landing.id} for ${landing.ms} ms${from}${startsTurn ? "" : " and started no turn"}`;
  await $.session.append(said("system", ran));
  if (startsTurn) void $.prompt.submit({ text: landing.output, asUser: true });
  else await $.session.append(said("user", landing.output));
  await tell($, { api, path: `shell/${landing.id}/landed`, body: {} });
  return startsTurn;
}

async function nextLanding($: EngineInterface): Promise<ShellLanding | undefined> {
  const {
    landing: [first],
  } = await read($, queue);
  if (first)
    await update($, queue, (held) => ({ ...held, landing: held.landing.filter((one) => one.id !== first.id) }));
  return first;
}

export async function flushShells($: EngineInterface, api: string): Promise<void> {
  for (let landing = await nextLanding($); landing; landing = await nextLanding($)) {
    if (await landOne($, { api, landing })) return;
  }
  const { waiting } = await read($, queue);
  await update($, queue, (held) => ({ ...held, waiting: [] }));
  for (const id of waiting) await tell($, { api, path: `shell/${id}/go`, body: {} });
}

export async function readyShell($: EngineInterface, { api, args }: { api: string; args: string }): Promise<void> {
  const [asked = "", id = ""] = args.split(" ");
  const isBusy = await isTurnRunning($);
  if (isBusy) await update($, queue, (held) => ({ ...held, waiting: [...held.waiting, id] }));
  const maxChars = await $.settings.read({ key: "bashOutputMaxChars" });
  await tell($, {
    api,
    path: "answer",
    body: { id: asked, isBusy, ...(typeof maxChars === "number" ? { maxChars } : {}) },
  });
  if (isBusy && !(await isTurnRunning($))) await flushShells($, api);
}

export async function landShell($: EngineInterface, { api, args }: { api: string; args: string }): Promise<void> {
  const landing: unknown = JSON.parse(args);
  if (!isLanding(landing)) return;
  await update($, queue, (held) => ({ ...held, landing: [...held.landing, landing] }));
  if (!(await isTurnRunning($))) await flushShells($, api);
}
