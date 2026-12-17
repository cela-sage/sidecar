import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import z from "zod";
import { Sidecar } from "~~/lib/sidecar/paths";
import { Stamp } from "~~/lib/artifact/stamp";

const Body = z.object({
  slug: z.string().min(1),
  title: z.string().optional(),
  description: z.string().optional(),
  project: z.string().optional(),
  state: z.string().optional(),
  lead: z.string().optional(),
});

const refused = (message: string): never => {
  throw createError({ statusCode: 409, statusMessage: "refused", message });
};

export default defineEventHandler(async (event): Promise<{ path: string }> => {
  const { slug, ...fields } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const folder = resolve(Sidecar.artifacts());
  const path = join(folder, `${slug}.md`);
  if (dirname(path) !== folder) refused(`${slug} names a file outside ${folder}, so nothing was stamped`);
  if (!existsSync(path)) refused(`no ${path}`);
  const updated = new Date().toLocaleDateString("en-CA");
  writeFileSync(path, Stamp.write(readFileSync(path, "utf8"), { slug, updated, ...fields }));
  return { path };
});
