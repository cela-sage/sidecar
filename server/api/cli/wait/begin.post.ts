import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { Waiting } from "~~/shared/utils/wait";

const Body = LaneCli.Asked.extend(Waiting.Asked.shape);

export default route({ body: Body }, async ({ body: { event, of, session } }): Promise<{ said: string }> => {
  const verdict = await Waits.open({ event, of });
  if (verdict) return { said: `It happened already: ${verdict.line}.` };
  const { id } = await Waits.begin({ event, key: keyOf(session), of });
  return { said: `Waits as ${id}. You hear of it here, even asleep, so end your turn once nothing else is left.` };
});
