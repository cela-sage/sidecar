import z from "zod";
import { Log, LogFault } from "~~/lib/log";
import { route, SessionKey } from "~~/server/utils/route";
import { filled } from "~~/shared/utils/filled";

// The user stopping a turn ends every hook that still waits, which is no fault.
const STOPPED = "AbortError";

const Body = z.object({
  hook: z.string().regex(/^[A-Za-z.]{1,60}$/),
  kind: z.enum(["throw", "timeout"]),
  message: z.string().default(""),
});

export default route({ key: SessionKey, body: Body }, ({ key, body: { hook, kind, message } }): void => {
  const { code, name } = LogFault.inWords(message);
  if (name !== STOPPED)
    Log.note({ kind: "failed", what: hook, why: kind, key, ...filled({ code, name }) }, { from: "mod" });
});
