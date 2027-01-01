import { spawn } from "node:child_process";
import { join } from "node:path";
import { createError } from "h3";
import { SidecarConfig } from "../../lib/config.ts";
import { Refusal } from "../../lib/refusal.ts";
import { isLiveRoot, Sidecar } from "../../lib/sidecar/paths.ts";
import { Env } from "../../lib/env.ts";

export type OwnerReadiness = { state: "checking" | "ready" } | { state: "refused"; why: string };

export interface OwnerRefusal {
  kind: "no" | "held" | "unanswered" | "busy" | "unable" | "test";
  why: string;
}

export interface OwnerAsk {
  reason: string;
  held?: string;
}

const REASON_MAX = 200;
const CANNOT_ASK: OwnerRefusal = { kind: "unable", why: "because Sidecar could not ask for your fingerprint" };
const NO_ANSWER: OwnerRefusal = { kind: "unanswered", why: "because nobody answered Touch ID" };
const ALREADY_ASKING: OwnerRefusal = { kind: "busy", why: "because Touch ID is already asking about another change" };
const TEST_COPY: OwnerRefusal = {
  kind: "test",
  why: "because this is a test copy of Sidecar, which never asks for your fingerprint",
};
const REFUSALS: Partial<Record<number, OwnerRefusal>> = {
  1: { kind: "no", why: "because your fingerprint or password did not pass" },
  2: { kind: "no", why: "because you cancelled Touch ID" },
  3: { kind: "unable", why: "because Sidecar can't reach your login session to ask for your fingerprint" },
  5: { kind: "unable", why: "because macOS closed Touch ID" },
};

const TOLD: { [K in OwnerRefusal["kind"]]: (user: string) => string } = {
  no: (user) => `${user} said no on Touch ID, so nothing changed`,
  held: (user) => `${user} said no to this same ask a few minutes ago, so no prompt was raised and nothing changed`,
  unanswered: (user) => `${user} did not answer Touch ID in time, so nothing changed`,
  busy: () => "Touch ID is already asking about another change, so nothing changed",
  unable: (user) => `Sidecar could not ask ${user} for a fingerprint, so nothing changed`,
  test: (user) => `a test copy of Sidecar never asks ${user} for a fingerprint, so nothing changed`,
};

let isAsking = false;
let readiness: OwnerReadiness = { state: "checking" };
const saidNo = new Map<string, number>();

// An agent's shell names the real program, so a test copy started there takes its yes or no only from a stand-in.
const program = (): string | undefined =>
  isLiveRoot() ? (Env.owner.check ?? join(Sidecar.root(), ".output", "native", "Sidecar")) : Env.owner.standIn;

// Only a clean exit grants, so a missing helper, a crash or a timeout all read as no.
const run = (path: string, args: string[]): Promise<OwnerRefusal | undefined> =>
  new Promise((done) => {
    const asking = spawn(path, args, {
      stdio: "ignore",
      timeout: Env.owner.timeoutMs,
      killSignal: "SIGKILL",
    });
    asking.once("error", () => done(CANNOT_ASK));
    asking.once("exit", (code) => {
      if (asking.killed) return done(NO_ANSWER);
      done(code === 0 ? undefined : (REFUSALS[code ?? -1] ?? CANNOT_ASK));
    });
  });

const asked = async (args: string[]): Promise<OwnerRefusal | undefined> => {
  const path = program();
  return path ? run(path, args) : TEST_COPY;
};

const held = (ms: number): OwnerRefusal => ({
  kind: "held",
  why: `because you said no to the same ask less than ${Math.ceil(ms / 60_000)} minutes ago`,
});

const refusalOf = async ({ reason, held: ask }: OwnerAsk): Promise<OwnerRefusal | undefined> => {
  const ms = Env.owner.heldMs;
  const at = ask ? saidNo.get(ask) : undefined;
  if (at && Date.now() - at < ms) return held(ms);
  if (ask) saidNo.delete(ask);
  if (isAsking) return ALREADY_ASKING;
  isAsking = true;
  const refusal = await asked(["--ask", reason.slice(0, REASON_MAX)]).finally(() => {
    isAsking = false;
  });
  if (refusal?.kind === "test") console.info(`[owner] not asked, from a test copy: ${reason}`);
  if (ask && refusal?.kind === "no") saidNo.set(ask, Date.now());
  return refusal;
};

const release = (key: string): void => {
  for (const ask of saidNo.keys()) if (ask.startsWith(`${key}\n`)) saidNo.delete(ask);
};

const told = ({ kind }: OwnerRefusal): string => TOLD[kind](SidecarConfig.user());

const demand = async (ask: OwnerAsk): Promise<void> => {
  const refusal = await refusalOf(ask);
  if (refusal) throw new Refusal(told(refusal), 2);
};

const confirm = async (reason: string): Promise<void> => {
  const refusal = await refusalOf({ reason });
  if (refusal) throw createError({ statusCode: 403, statusMessage: refusal.why });
};

const checkAtBoot = async (): Promise<void> => {
  const refusal = await asked(["--check"]);
  readiness = refusal ? { state: "refused", why: refusal.why } : { state: "ready" };
  if (refusal) console.error(`[owner] a change that needs your fingerprint will be refused, ${refusal.why}`);
  else console.info("[owner] the fingerprint prompt can ask");
};

export const Owner = {
  ask: refusalOf,
  checkAtBoot,
  confirm,
  demand,
  readiness: (): OwnerReadiness => readiness,
  release,
  told,
};
