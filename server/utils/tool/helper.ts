import type { Helper, HelperPhase } from "../../../shared/types/helper.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { HelperTool } from "../../../shared/utils/tool/index.ts";
import { HelperHome } from "../helper/home.ts";
import { HelperStarts } from "../helper/start.ts";
import { HelperStore } from "../helper/store.ts";
import { HelperWork } from "../helper/work.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { ToolRuns } from "./bind.ts";

const SAID: Record<HelperPhase, string> = {
  working: "working",
  waiting: "stopped, waits for an answer",
  done: "done, not seen yet",
  home: "home",
};

const threadOf = ({ room, id }: Helper): string => JSON.stringify({ kind: "thread", channel: room, post: id });

export const HelperRuns = ToolRuns.bind(HelperTool, {
  start: async (asked, session) => {
    const helper = await HelperStarts.byLead({ ...asked, session });
    return `A little one started on "${helper.title}". Attach its thread: ${threadOf(helper)}`;
  },
  list: (_, session) => {
    const { seat } = TaskCaller.of(session);
    const own = HelperStore.all().filter(({ project }) => !seat || project === seat.project);
    const lines = own.map((one) => `[${SAID[one.phase]}] ${one.title}  ${threadOf(one)}`);
    return lines.join("\n") || "no little one has had a job yet";
  },
  home: ({ post }, session) => `The little one on "${HelperHome.dismissBy(session, post).title}" is home.`,
  done: async ({ result }, session) => {
    const { title } = await HelperWork.done({ session, ...filled({ result }) });
    return `"${title}" is done, and your lead hears of it now. Write "Done." and end your turn.`;
  },
});
