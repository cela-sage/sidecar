import z from "zod";
import { Command } from "./command.ts";
import { Refusal } from "./refusal.ts";

const Ended = z.object({ code: z.number() });

// Keyed by what `desktop/chrome-key` exits with.
const WHY: Record<number, string> = {
  2: "macOS kept Chrome's key back. Try again, type your Mac's password and press Allow.",
  3: "Chrome has no key in this Mac's keychain, so its cookies stay locked.",
  4: "macOS could not tell that Sidecar is asking. Quit Sidecar, open it again and try once more.",
};

const refused = (error: unknown): never => {
  const why = WHY[Ended.safeParse(error).data?.code ?? 0];
  throw why ? new Refusal(why) : error;
};

/** The key Chrome locks its cookies with. The program that reads it is called Sidecar, since macOS names it when it asks the user. */
const chromeKey = async (program: string): Promise<string> =>
  (await Command.run([program]).catch(refused)).stdout.trim();

export const Keychain = { chromeKey };
