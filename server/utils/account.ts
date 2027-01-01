import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import z from "zod";
import { Pace } from "../../lib/pace.ts";
import { Json } from "../../lib/json.ts";
import * as Events from "../db/events.ts";
import type { AccountChange, AccountHeld, LoginMethod } from "../../shared/types/account.ts";
import type { LoginChanged } from "../../shared/types/events.ts";
import { filled } from "../../shared/utils/filled.ts";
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

let signingIn: { child: ChildProcess; method: LoginMethod } | undefined;
let refused: string | undefined;

// external contract: null stands for what Claude Code does not know
const Status = z.object({
  loggedIn: z.boolean(),
  email: z.string().nullish(),
  orgId: z.string().nullish(),
  subscriptionType: z.string().nullish(),
});

// Signed out it exits with 1, and prints the same.
const Printed = z.object({ stdout: z.string() });

const PLANS: Partial<Record<string, string>> = { enterprise: "Enterprise", max: "Max", pro: "Pro", team: "Team" };
const HELD_MS = 60_000;
const READ_WAITS_MS = 15_000;
const kept = Pace.kept<Promise<AccountHeld>>(HELD_MS);

const ask = async (): Promise<AccountHeld> => {
  const said = await Host.run(["auth", "status", "--json"], { timeoutMs: READ_WAITS_MS }).catch(
    (error: unknown) => error,
  );
  const { email, loggedIn: isSignedIn, orgId, subscriptionType } = Status.parse(Json.of(Printed.parse(said).stdout));
  const plan = subscriptionType ? (PLANS[subscriptionType] ?? subscriptionType) : undefined;
  const id = [email, orgId].filter(Boolean).join(" ");
  return { isSignedIn, ...filled({ email: email ?? "", id, plan }) };
};

// A sign-in made in a terminal tells nobody, so only a signed-in answer is worth keeping.
const fresh = async (): Promise<AccountHeld> => {
  const account = await ask();
  if (!account.isSignedIn) kept.drop("account");
  return account;
};

/** The account Claude Code is signed in to on this Mac, kept for a minute since asking starts a process. */
const read = (): Promise<AccountHeld> => kept.of("account", fresh);

/** The account of this moment, for a figure that must not land on the one before it. */
const readNow = (): Promise<AccountHeld> => {
  kept.drop("account");
  return read();
};

// An account's id holds the email, and a record only has to tell two accounts apart.
const unnamed = (id: string): string => createHash("sha256").update(id).digest("hex").slice(0, 16);

const told = (data: AccountChange): void => {
  kept.drop("account");
  refused = data.kind === "failed" ? data.reason : undefined;
  Events.publish({ topic: "account.changed", key: "", data });
};

const stopSigningIn = (): void => {
  const was = signingIn;
  signingIn = undefined;
  was?.child.kill();
};

// Claude Code opens the browser and waits on a local callback, so one that is never answered ends by its timeout.
const login = (method: LoginMethod): void => {
  stopSigningIn();
  const child = spawn(Host.binary(), ["auth", "login", `--${method}`], {
    env: Host.env(),
    stdio: ["ignore", "ignore", "pipe"],
    timeout: SIGN_IN_WAITS_MS,
  });
  signingIn = { child, method };
  refused = undefined;
  let said = "";
  child.stderr.on("data", (chunk: Buffer) => (said += chunk.toString()));
  const ended = (reason?: string): void => {
    if (signingIn?.child !== child) return;
    signingIn = undefined;
    if (!reason) OpenLogins.clear();
    told(reason ? { kind: "failed", reason, isAsked: !!waiting.size } : { kind: "signed-in" });
  };
  child.once("error", (error) => ended(error.message));
  child.once("exit", (code) => ended(code === 0 ? undefined : said.trim() || "The sign-in stopped before it finished"));
};

const logout = async (): Promise<void> => {
  stopSigningIn();
  await Host.run(["auth", "logout"], { timeoutMs: SIGN_OUT_WAITS_MS });
  told({ kind: "signed-out" });
};

const signIn = (): { method?: LoginMethod; refused?: string } => filled({ method: signingIn?.method, refused });

export const Account = { login, logout, read, readNow, signIn, unnamed };
