import z from "zod";
import { Log, LogFault } from "~~/lib/log";
import { isKey } from "~~/server/utils/conversation/list/paths";

// The user stopping a turn ends every hook that still waits, which is no fault.
const STOPPED = "AbortError";

const Body = z.object({
  hook: z.string().regex(/^[A-Za-z.]{1,60}$/),
  kind: z.enum(["throw", "timeout"]),
  message: z.string().default(""),
});

export default defineEventHandler(async (event): Promise<{ kept: boolean }> => {
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!isKey(key) || !body.success) return { kept: false };
  const { hook, kind, message } = body.data;
  const { code, name } = LogFault.inWords(message);
  if (name === STOPPED) return { kept: false };
  Log.note(
    { kind: "failed", what: hook, why: kind, key, ...(code ? { code } : {}), ...(name ? { name } : {}) },
    { from: "mod" },
  );
  return { kept: true };
});
