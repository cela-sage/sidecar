import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { retitle } from "~~/server/utils/conversation/list/title";
import { renamePerson } from "~~/server/utils/person/rename";
import { Param, route } from "~~/server/utils/route";
import type { AgentRenamed, Retitled } from "~~/shared/types/conversation/status";

const Line = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^\n]+$/);

const Body = z.union([z.object({ title: Line }), z.object({ name: Line })]);

export default route({ key: Param, body: Body }, async ({ key, body }): Promise<AgentRenamed | Retitled> => {
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  if ("name" in body) {
    return renamePerson({ key, name: body.name });
  }
  const { title } = body;
  if (!(await retitle({ key, title }))) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  return { key, title };
});
