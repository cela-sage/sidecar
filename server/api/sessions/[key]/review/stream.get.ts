import { EventSweep } from "~~/server/utils/event/sweep";
import { reviewEdited } from "~~/server/utils/review/edited";
import { ReviewShown } from "~~/server/utils/review/snapshot";
import { ReviewWatches } from "~~/server/utils/review/watch";
import { Param, route } from "~~/server/utils/route";

const SETTLE_MS = 120;

export default route({ key: Param }, ({ key, event }): Promise<void> => {
  const stream = createEventStream(event);
  let sent = "";

  // Aimed before it is read, so a write in between is told of.
  const push = async (): Promise<void> => {
    await watch.aim();
    const data = JSON.stringify(await ReviewShown.of(key));
    if (data === sent) return;
    sent = data;
    await stream.push({ event: "review", data });
  };

  const sweep = EventSweep.of({
    topics: ["session.changed"],
    run: push,
    failure: `[review] ${key} could not be read`,
    isAnyRoot: true,
    isNews: ({ data }) => "keys" in data && data.keys.includes(key),
    settleMs: SETTLE_MS,
  });
  const watch = ReviewWatches.of(key, sweep.soon);
  const stop = sweep.start();
  reviewEdited.on(key, sweep.soon);
  stream.onClosed(() => {
    reviewEdited.off(key, sweep.soon);
    stop();
    watch.stop();
  });
  return stream.send();
});
