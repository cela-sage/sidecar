import z from "zod";
import type { AskOf } from "~~/shared/types/asks";
import { Refusal } from "~~/lib/refusal";
import { SoulNotice } from "~~/server/utils/notices/soul";
import { Faces } from "~~/server/utils/conversation/list/avatar";
import { isKey, keyOf } from "~~/server/utils/conversation/list/paths";
import { People } from "~~/server/utils/person/people";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({
  key: z.string().toLowerCase().refine(isKey, "a conversation's 8-hex key").optional(),
  text: z.string(),
});

const changed = async (asked: z.infer<typeof Body>): Promise<AskOf<"soul">> => {
  const by = keyOf(asked.session);
  const key = asked.key ?? by;
  if (!key) throw new Refusal("outside a conversation, sidecar soul takes the key whose personality it writes", 2);
  const { was, now } = People.soul({ key, personality: asked.text });
  return SoulNotice.file({ key, name: Faces.nameOf(key), ...(was ? { was } : {}), now, ...(by ? { by } : {}) });
};

export default defineEventHandler(async (event): Promise<AskOf<"soul">> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await changed(asked).catch(TaskRoute.refused);
});
