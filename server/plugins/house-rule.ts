import { HouseRule } from "~~/server/utils/sessions/house-rule";
import { Watched } from "~~/server/utils/watched";

export default defineNitroPlugin((nitro) => {
  const pass = (): void =>
    void HouseRule.passToLive().catch((error: unknown) =>
      console.error("[house-rule] could not pass the house rule to the live conversations", error),
    );
  pass();
  nitro.hooks.hook("close", Watched.hold(HouseRule.path(), pass));
});
