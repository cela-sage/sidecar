import { spawn } from "node:child_process";
import { join } from "node:path";
import { createError } from "h3";
import z from "zod";
import { Sidecar } from "../../lib/sidecar/paths.ts";

export type OwnerReadiness = { state: "checking" | "ready" } | { state: "refused"; why: string };

export interface OwnerRefusal {
  kind: "no" | "held" | "unanswered" | "busy" | "unable";
  why: string;
}

export interface OwnerAsk {
  reason: string;
  held?: string;
}

const REASON_MAX = 200;
const CANNOT_ASK: OwnerRefusal = { kind: "unable", why: "because the sidecar could not ask for your fingerprint" };
const NO_ANSWER: OwnerRefusal = { kind: "unanswered", why: "because nobody answered Touch ID" };
const ALREADY_ASKING: OwnerRefusal = { kind: "busy", why: "because Touch ID is already asking about another change" };
const REFUSALS: Partial<Record<number, OwnerRefusal>> = {
  1: { kind: "no", why: "because your fingerprint or password did not pass" },
  2: { kind: "no", why: "because you cancelled Touch ID" },
  3: { kind: "unable", why: "because the sidecar can't reach your login session to ask for your fingerprint" },
  5: { kind: "unable", why: "because macOS closed Touch ID" },
};

let isAsking = false;
let readiness: OwnerReadiness = { state: "checking" };
const saidNo = new Map<string, number>();

// Only a clean exit grants, so a missing helper, a crash or a timeout all read as no.
const asked = (args: string[]): Promise<OwnerRefusal | undefined> =>
  new Promise((done) => {
    const program = process.env.SIDECAR_OWNER_CHECK || join(Sidecar.root(), ".output", "native", "Sidecar");
    const timeout = z.coerce.number().positive().catch(60_000).parse(process.env.SIDECAR_OWNER_MS);
    const asking = spawn(program, args, {
      stdio: "ignore",
      timeout,
      killSignal: "SIGKILL",
    });
    asking.once("error", () => done(CANNOT_ASK));
    asking.once("exit", (code) => {
      if (asking.killed) return done(NO_ANSWER);
      done(code === 0 ? undefined : (REFUSALS[code ?? -1] ?? CANNOT_ASK));
    });
  });

const heldMs = (): number => z.coerce.number().positive().catch(300_000).parse(process.env.SIDECAR_OWNER_HELD_MS);

const held = (ms: number): OwnerRefusal => ({
  kind: "held",
  why: `because you said no to the same ask less than ${Math.ceil(ms / 60_000)} minutes ago`,
});

// An agent told no could ask again at once, or reworded, so a no holds what it named as the same ask and raises no prompt.
const refusalOf = async ({ reason, held: ask }: OwnerAsk): Promise<OwnerRefusal | undefined> => {
  const ms = heldMs();
  const at = ask ? saidNo.get(ask) : undefined;
  if (at && Date.now() - at < ms) return held(ms);
  if (ask) saidNo.delete(ask);
  if (isAsking) return ALREADY_ASKING;
  isAsking = true;
  const refusal = await asked(["--ask", reason.slice(0, REASON_MAX)]).finally(() => {
    isAsking = false;
  });
  if (ask && refusal?.kind === "no") saidNo.set(ask, Date.now());
  return refusal;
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

export const Owner = { checkAtBoot, confirm, readiness: (): OwnerReadiness => readiness, refusalOf };
