import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { Waiting } from "~~/shared/utils/wait";

const Body = LaneCli.Asked.extend(Waiting.Asked.shape);

export default route({ body: Body }, async ({ body: { session, ...waited } }): Promise<{ said: string }> => {
  const verdict = await Waits.open(waited);
  if (verdict) return { said: `It happened already: ${verdict.line}.` };
  const { id } = await Waits.begin({ ...waited, key: keyOf(session) });
  return {
    said: `Waits for ${Waits.named(waited)} as ${id}. You hear of it here, even asleep, so end your turn once nothing else is left.`,
  };
});
