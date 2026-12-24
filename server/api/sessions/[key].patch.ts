import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { retitle } from "~~/server/utils/conversation/list/title";
import { renamePerson } from "~~/server/utils/person/rename";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Renamed, Retitled } from "~~/shared/types/conversation/status";

const Line = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^\n]+$/);

const Body = z.union([z.object({ title: Line }), z.object({ name: Line })]);

export default defineEventHandler(async (event): Promise<Renamed | Retitled> => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  const body = await readValidatedBody(event, (raw) => Body.parse(raw ?? {}));
  if ("name" in body) {
    try {
      return renamePerson({ key, name: body.name });
    } catch (error) {
      return TaskRoute.refused(error);
    }
  }
  const { title } = body;
  if (!(await retitle({ key, title }))) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  return { key, title };
});
