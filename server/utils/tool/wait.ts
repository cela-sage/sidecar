import { WaitTool } from "../../../shared/utils/tool/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { Waits } from "../wait/index.ts";
import { ToolRuns } from "./bind.ts";

export const WaitRuns = ToolRuns.bind(WaitTool, {
  begin: async (waited, session) => {
    const verdict = await Waits.open(waited);
    if (verdict) return `It happened already: ${verdict.line}.`;
    const { id } = await Waits.begin({ ...waited, key: keyOf(session) });
    return `Waits for ${Waits.named(waited)} as ${id}. You hear of it here, even asleep, so end your turn once nothing else is left.`;
  },
  list: (_, session) => Waits.listed(keyOf(session)).join("\n") || "nothing waits",
  stop: ({ id }, session) => `Stopped waiting for ${Waits.stop(keyOf(session), id)}.`,
});
