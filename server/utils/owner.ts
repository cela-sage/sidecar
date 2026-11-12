import { spawn } from "node:child_process";
import { join } from "node:path";
import { createError } from "h3";
import z from "zod";
import { Sidecar } from "../../lib/sidecar/paths.ts";

export type OwnerReadiness = { state: "checking" | "ready" } | { state: "refused"; why: string };

const REASON_MAX = 200;
const CANNOT_ASK = "because the sidecar could not ask for your fingerprint";
const NO_ANSWER = "because nobody answered Touch ID";
const ALREADY_ASKING = "because Touch ID is already asking about another change";
const REFUSALS: Partial<Record<number, string>> = {
  1: "because your fingerprint or password did not pass",
  2: "because you cancelled Touch ID",
  3: "because the sidecar can't reach your login session to ask for your fingerprint",
  5: "because macOS closed Touch ID",
};

let isAsking = false;
let readiness: OwnerReadiness = { state: "checking" };

// Only a clean exit grants, so a missing helper, a crash or a timeout all read as no.
const refusalOf = (args: string[]): Promise<string | undefined> =>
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

const confirm = async (reason: string): Promise<void> => {
  if (isAsking) throw createError({ statusCode: 403, statusMessage: ALREADY_ASKING });
  isAsking = true;
  const refusal = await refusalOf(["--ask", reason.slice(0, REASON_MAX)]).finally(() => {
    isAsking = false;
  });
  if (refusal) throw createError({ statusCode: 403, statusMessage: refusal });
};

const checkAtBoot = async (): Promise<void> => {
  const why = await refusalOf(["--check"]);
  readiness = why ? { state: "refused", why } : { state: "ready" };
  if (why) console.error(`[owner] a change that needs your fingerprint will be refused, ${why}`);
  else console.info("[owner] the fingerprint prompt can ask");
};

export const Owner = { checkAtBoot, confirm, readiness: (): OwnerReadiness => readiness };
