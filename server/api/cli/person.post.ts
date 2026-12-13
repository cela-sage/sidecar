import z from "zod";
import type { Person } from "~~/shared/types/session";
import { isKey, keyOf } from "~~/server/utils/sessions/paths";
import { People } from "~~/server/utils/sessions/people";
import { LaneCli } from "~~/server/utils/tasks/cli";

const Body = LaneCli.Asked.extend({
  key: z.string().toLowerCase().refine(isKey, "a conversation's 8-hex key").optional(),
});

export default defineEventHandler(async (event): Promise<{ key: string; person?: Person }> => {
  const { session, key: given } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const key = given ?? keyOf(session);
  if (!key) throw createError({ statusCode: 400, statusMessage: "a person is read by a key outside a conversation" });
  const person = People.of(key);
  return person ? { key: person.key, person } : { key };
});
