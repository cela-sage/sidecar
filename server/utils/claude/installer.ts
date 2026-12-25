import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { promisify, stripVTControlCharacters } from "node:util";
import z from "zod";
import * as Events from "../../db/events.ts";
import type { ClaudeSetup } from "../../../shared/types/claude.ts";
import { Host } from "../../../lib/claude.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import { Account } from "../account.ts";
import { ClaudeUpdate } from "./update.ts";

const SCRIPT_MS = 30_000;
const INSTALL_MS = 15 * 60_000;
const KEPT_LINES = 3;
const HTTP_ERROR = 22;

const run = promisify(execFile);

// external contract: node gives a process it killed a null code
const Failed = z.object({
  code: z.union([z.number(), z.string()]).nullish(),
  killed: z.boolean().optional(),
  stdout: z.string(),
  stderr: z.string(),
});

let attempt: Extract<ClaudeSetup, { kind: "installing" | "failed" }> | undefined;

// curl rather than fetch, since it takes this Mac's proxy, and read whole before bash, so half a script never runs.
const script = async (): Promise<string> => {
  const url = process.env.SIDECAR_CLAUDE_INSTALLER ?? "https://claude.ai/install.sh";
  const { host } = new URL(url);
  const got = await run("curl", ["-sSL", "--fail-with-body", url], { env: Host.env(), timeout: SCRIPT_MS }).catch(
    (error: unknown) => Failed.parse(error),
  );
  const isScript = !("code" in got) && !/^\s*(<|$)/.test(got.stdout);
  if (isScript) return got.stdout;
  if (/unavailable in region/i.test(got.stdout)) throw new Refusal("Claude Code isn't available in this country");
  if ("code" in got && got.code !== HTTP_ERROR) throw new Refusal(`This Mac couldn't reach ${host}`);
  throw new Refusal(`${host} didn't hand over the installer`);
};

const failureOf = ({ code, killed, stderr, stdout }: z.output<typeof Failed>): string => {
  if (killed) return `The installer took longer than ${INSTALL_MS / 60_000} minutes`;
  const said = stripVTControlCharacters(stderr.trim() || stdout.trim());
  const lines = said.split(/\r?\n/).filter((line) => line.trim());
  return lines.slice(-KEPT_LINES).join(" ") || `The installer stopped with ${code}`;
};

const install = async (): Promise<void> => {
  const text = await script();
  const installing = run("bash", ["-s"], { cwd: homedir(), env: Host.env(), timeout: INSTALL_MS });
  installing.child.stdin?.end(text);
  await installing.catch((error: unknown) => {
    throw new Refusal(failureOf(Failed.parse(error)));
  });
  if (!Host.installed()) throw new Refusal("The installer finished, but Claude Code still isn't on this Mac");
};

// A Claude Code too old to say who is signed in still runs, so only a plain no counts as signed out.
const isSignedIn = async (): Promise<boolean> => {
  const account = await Account.read().catch((error: unknown) => {
    console.error("[claude] could not read who is signed in", error);
  });
  return account?.isSignedIn ?? true;
};

const setup = async (): Promise<ClaudeSetup> => {
  if (attempt?.kind === "installing") return attempt;
  if (!Host.installed()) return attempt ?? { kind: "missing" };
  return { kind: (await isSignedIn()) ? "ready" : "signed-out" };
};

const publish = async (): Promise<void> => Events.publish({ topic: "setup.changed", key: "", data: await setup() });

const settle = async (): Promise<void> => {
  try {
    await install();
    attempt = undefined;
    console.info("[claude] installed with Anthropic's installer");
  } catch (error) {
    console.error("[claude] could not install it", error);
    attempt = { kind: "failed", reason: errorText(error) };
  }
  await publish();
  if (!attempt) await ClaudeUpdate.check();
};

/** Runs Anthropic's own installer where there is no Claude Code yet, and a second press joins the one that runs. */
const start = async (): Promise<ClaudeSetup> => {
  if (attempt?.kind === "installing" || Host.installed()) return setup();
  attempt = { kind: "installing" };
  await publish();
  settle().catch((error: unknown) => console.error("[claude] could not tell how the install went", error));
  return attempt;
};

export const ClaudeInstaller = { setup, start };
