import { realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import z from "zod";
import { Sidecar, expandHome } from "~~/lib/sidecar/paths";
import { route } from "~~/server/utils/route";
import { Tracked } from "~~/server/utils/tracked";
import { isKey } from "~~/server/utils/conversation/list/paths";
import type { FileOpenReply } from "~~/shared/types/file";

const Trimmed = z.string().trim().catch("");
const Body = z.object({ base: Trimmed, path: Trimmed, session: Trimmed.transform((text) => text.toLowerCase()) });

export default route({ body: Body }, ({ body: { base, path: given, session } }): FileOpenReply => {
  if (!given) throw createError({ statusCode: 400, statusMessage: "a path is needed" });
  const full = resolve(base ? expandHome(base) : homedir(), expandHome(given));
  if (Sidecar.isPrivate(full)) throw createError({ statusCode: 403, statusMessage: "that file is Sidecar's own" });
  if (!statSync(full, { throwIfNoEntry: false })?.isFile())
    throw createError({ statusCode: 404, statusMessage: `no file at ${full}` });
  const real = realpathSync(full);
  if (!Tracked.isTrackable(real)) return { at: "files", path: real };
  return { at: "artifacts", slug: Tracked.enter(real, isKey(session) ? session : undefined) };
});
