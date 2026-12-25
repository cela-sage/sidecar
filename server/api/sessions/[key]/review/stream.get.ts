import { reviewEdited } from "~~/server/utils/review/edited";
import { ReviewShown } from "~~/server/utils/review/snapshot";
import { Param, route } from "~~/server/utils/route";

// An edit writes the book more than once, so a burst settles into one push.
const SETTLE_MS = 120;
// A branch switch and another program's save reach the disk with no word to Sidecar.
const LOOK_MS = 3000;

export default route({ key: Param }, async ({ key, event }): Promise<void> => {
  const stream = createEventStream(event);
  let sent = "";
  let timer: ReturnType<typeof setTimeout> | undefined;

  const push = async (): Promise<void> => {
    const data = JSON.stringify(await ReviewShown.of(key));
    if (data === sent) return;
    sent = data;
    await stream.push({ event: "review", data });
  };
  const look = (): void => {
    void push().catch((error: unknown) => console.error(`[review] ${key} could not be read`, error));
  };
  const settle = (): void => {
    clearTimeout(timer);
    timer = setTimeout(look, SETTLE_MS);
  };

  const looking = setInterval(look, LOOK_MS);
  reviewEdited.on(key, settle);
  stream.onClosed(() => {
    reviewEdited.off(key, settle);
    clearTimeout(timer);
    clearInterval(looking);
  });

  look();
  return stream.send();
});
