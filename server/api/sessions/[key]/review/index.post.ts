import z from "zod";
import type { ReviewAction, ReviewActionReply } from "~~/shared/types/review";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { deliver } from "~~/server/utils/conversation/reach/inbox";

const Path = z.string().startsWith("/");
const Lines = z.array(z.number().int().positive());
const Action = z.discriminatedUnion("do", [
  z.object({ do: z.enum(["undo", "redo"]) }),
  z.object({ do: z.enum(["approve", "reject"]), paths: z.array(Path).min(1) }),
  z
    .object({ do: z.enum(["accept-lines", "reject-lines"]), path: Path, old: Lines, new: Lines })
    .refine((action) => action.old.length + action.new.length > 0),
]) satisfies z.ZodType<ReviewAction>;

// Under the [[sidecar]] marker the mod reads a bare action as its own and consumes it, so Claude never sees the JSON.
export default defineEventHandler(async (event): Promise<ReviewActionReply> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  const action = Action.safeParse(await readBody(event));
  if (!key || !action.success) return { delivered: false, reason: "bad-action" };
  const sent = await deliver({ key, text: JSON.stringify(action.data) });
  return sent.delivered ? { delivered: true } : sent;
});
