import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliChatReacted } from "~~/shared/types/reaction";

const Body = LaneCli.Asked.extend({ emoji: z.string().min(1), remove: z.boolean().optional() });

const reacted = async ({ session, ...asked }: z.infer<typeof Body>): Promise<CliChatReacted> => {
  const key = keyOf(session);
  if (!key) throw new Refusal("sidecar react runs inside a conversation, on the last message the user wrote there", 2);
  return Reactions.answer({ ...asked, key });
};

export default defineEventHandler(async (event): Promise<CliChatReacted> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await reacted(asked).catch(TaskRoute.refused);
});
