import { ReviewAction, type ReviewReply } from "~~/shared/types/review";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { entryOf } from "~~/server/utils/conversation/list/registry";
import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import { ReviewKeep } from "~~/server/utils/review/keep";

// An agent that is working would write over what the press changed, so its files wait for it.
export default defineEventHandler(async (event): Promise<ReviewReply> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  const action = await readValidatedBody(event, (raw) => ReviewAction.parse(raw));
  const session = ReviewKeep.sessionOf(key);
  if (!session) throw createError({ statusCode: 404, statusMessage: "nothing to review there" });
  const status = entryOf(key)?.status;
  if (status === "busy" || status === "waiting" || TurnBus.snapshot()[key]?.doing)
    return { refused: { reason: "still-working", paths: [] } };
  return ReviewKeep.decide(session, action);
});
