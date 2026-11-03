import { execFile, spawn, type ChildProcess } from "node:child_process";
import { promisify } from "node:util";
import * as Events from "../../lib/sidecar/events.ts";
import type { AccountChange, LoginMethod } from "../../shared/types/account.ts";
import { claudeBinary, sessionEnv } from "./sessions/jobs.ts";
import { OpenLogins } from "./sessions/logins.ts";

const SIGN_IN_WAITS_MS = 10 * 60_000;
const SIGN_OUT_WAITS_MS = 20_000;

const run = promisify(execFile);
let signingIn: ChildProcess | undefined;

const told = (data: AccountChange): void => Events.publish({ topic: "account.changed", key: "", data });

const stopSigningIn = (): void => {
  const was = signingIn;
  signingIn = undefined;
  was?.kill();
};

// Claude Code opens the browser and waits on a local callback, so one that is never answered ends by its timeout.
const login = (method: LoginMethod): void => {
  stopSigningIn();
  const child = spawn(claudeBinary(), ["auth", "login", `--${method}`], {
    env: sessionEnv(),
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
  await run(claudeBinary(), ["auth", "logout"], { env: sessionEnv(), timeout: SIGN_OUT_WAITS_MS });
  told({ kind: "signed-out" });
};

export const Account = { login, logout };
