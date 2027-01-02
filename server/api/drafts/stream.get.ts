import z from "zod";
import { Drafts } from "~~/server/utils/conversation/sleep/draft";
import { route, SessionKey } from "~~/server/utils/route";

const Query = z.object({ key: z.union([SessionKey, z.array(SessionKey)]) });

export default route({ query: Query }, ({ event, query }): Promise<void> => {
  const stream = createEventStream(event);
  stream.onClosed(Drafts.hold([query.key].flat()));
  return stream.send();
});
