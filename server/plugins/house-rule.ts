import { isLiveRoot } from "~~/lib/sidecar/paths.ts";
import { HouseRule } from "~~/server/utils/sessions/house-rule";
import { Watched } from "~~/server/utils/watched";

// A copied registry still lists live pids and their inbox sockets, so only the live root's server passes the rule.
export default defineNitroPlugin((nitro) => {
  if (!isLiveRoot()) return;
  const pass = (): void =>
    void HouseRule.passToLive().catch((error: unknown) =>
      console.error("[house-rule] could not pass the house rule to the live conversations", error),
    );
  pass();
  nitro.hooks.hook("close", Watched.hold(HouseRule.path(), pass));
});
