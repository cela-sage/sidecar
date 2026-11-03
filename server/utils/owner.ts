import { spawn } from "node:child_process";
import { join } from "node:path";
import { createError } from "h3";
import z from "zod";
import { Sidecar } from "../../lib/sidecar/paths.ts";

const REASON_MAX = 200;
const CANNOT_ASK = "The sidecar could not ask for your fingerprint";
const NO_ANSWER = "Nobody answered the fingerprint prompt";
const ALREADY_ASKING = "A fingerprint prompt is already open";
const REFUSALS: Partial<Record<number, string>> = {
  1: "Your fingerprint or password did not pass",
  2: "You cancelled the fingerprint prompt",
  3: "The sidecar can't reach your login session, so it can't ask for your fingerprint",
  5: "macOS closed the fingerprint prompt",
};

let isAsking = false;

// Only a clean exit grants, so a missing helper, a crash or a timeout all read as no.
const refusalOf = (reason: string): Promise<string | undefined> =>
  new Promise((done) => {
    const program = process.env.SIDECAR_OWNER_CHECK || join(Sidecar.root(), ".output", "native", "Sidecar");
    const timeout = z.coerce.number().positive().catch(60_000).parse(process.env.SIDECAR_OWNER_MS);
    const asking = spawn(program, ["--ask", reason.slice(0, REASON_MAX)], {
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
  const refusal = await refusalOf(reason).finally(() => {
    isAsking = false;
  });
  if (refusal) throw createError({ statusCode: 403, statusMessage: refusal });
};

export const Owner = { confirm };
