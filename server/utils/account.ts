import { execFile, spawn, type ChildProcess } from "node:child_process";
import { promisify } from "node:util";
import z from "zod";
import { Json } from "../../lib/json.ts";
import * as Events from "../db/events.ts";
import type { AccountChange, AccountHeld, LoginMethod } from "../../shared/types/account.ts";
import type { LoginChanged } from "../../shared/types/events.ts";
import { Host } from "../../lib/claude.ts";

const waiting = new Map<string, number>();

const state = (): LoginChanged => {
  const since = Math.min(...waiting.values());
  return { keys: [...waiting.keys()], ...(waiting.size ? { since } : {}) };
};

const list = (): { key: string; since: number }[] => [...waiting].map(([key, since]) => ({ key, since }));

const publish = (): void => Events.publish({ topic: "login.changed", data: state() });

const need = (key: string): void => {
  if (waiting.has(key)) return;
  waiting.set(key, Date.now());
  publish();
};

const settle = (key: string): void => {
  if (waiting.delete(key)) publish();
};

const clear = (): void => {
  if (!waiting.size) return;
  waiting.clear();
  publish();
};

export const OpenLogins = { clear, list, need, settle, state };

const SIGN_IN_WAITS_MS = 10 * 60_000;
const SIGN_OUT_WAITS_MS = 20_000;

const run = promisify(execFile);
let signingIn: ChildProcess | undefined;

// external contract: null stands for what Claude Code does not know
const Status = z.object({
  loggedIn: z.boolean(),
  email: z.string().nullish(),
  subscriptionType: z.string().nullish(),
});

// Signed out it exits with 1, and prints the same.
const Printed = z.object({ stdout: z.string() });

const PLANS: Partial<Record<string, string>> = { enterprise: "Enterprise", max: "Max", pro: "Pro", team: "Team" };
const HELD_MS = 60_000;
const READ_WAITS_MS = 15_000;
let held: { at: number; account: Promise<AccountHeld> } | undefined;

const ask = async (): Promise<AccountHeld> => {
  const said = await run(Host.binary(), ["auth", "status", "--json"], {
    env: Host.env(),
    timeout: READ_WAITS_MS,
  }).catch((error: unknown) => error);
  const { email, loggedIn: isSignedIn, subscriptionType } = Status.parse(Json.of(Printed.parse(said).stdout));
  const plan = subscriptionType ? (PLANS[subscriptionType] ?? subscriptionType) : undefined;
  return { isSignedIn, ...(email ? { email } : {}), ...(plan ? { plan } : {}) };
};

/** The account Claude Code is signed in to on this Mac, kept for a minute since asking starts a process. */
const read = (): Promise<AccountHeld> => {
  if (held && Date.now() - held.at < HELD_MS) return held.account;
  const account = ask();
  held = { at: Date.now(), account };
  account.catch(() => (held = undefined));
  return account;
};

const told = (data: AccountChange): void => {
  held = undefined;
  Events.publish({ topic: "account.changed", key: "", data });
};

const stopSigningIn = (): void => {
  const was = signingIn;
  signingIn = undefined;
  was?.kill();
};

// Claude Code opens the browser and waits on a local callback, so one that is never answered ends by its timeout.
const login = (method: LoginMethod): void => {
  stopSigningIn();
  const child = spawn(Host.binary(), ["auth", "login", `--${method}`], {
    env: Host.env(),
    stdio: ["ignore", "ignore", "pipe"],
    timeout: SIGN_IN_WAITS_MS,
  });
  signingIn = child;
  let said = "";
  child.stderr.on("data", (chunk: Buffer) => (said += chunk.toString()));
  const ended = (reason?: string): void => {
    if (signingIn !== child) return;
    signingIn = undefined;
    if (!reason) OpenLogins.clear();
    told(reason ? { kind: "failed", reason } : { kind: "signed-in" });
  };
  child.once("error", (error) => ended(error.message));
  child.once("exit", (code) => ended(code === 0 ? undefined : said.trim() || "The sign-in stopped before it finished"));
};

const logout = async (): Promise<void> => {
  stopSigningIn();
  await run(Host.binary(), ["auth", "logout"], { env: Host.env(), timeout: SIGN_OUT_WAITS_MS });
  told({ kind: "signed-out" });
};

export const Account = { login, logout, read };
