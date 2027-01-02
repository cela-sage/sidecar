import { Refusal } from "../../../../lib/refusal.ts";
import { errorText } from "../../../../lib/text.ts";
import type { AskKind } from "../../../../shared/types/workstream/state.ts";
import { Count } from "../../../../shared/utils/count.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { TaskTool } from "../../../../shared/utils/tool/index.ts";
import { ChannelCli } from "../../channel/cli.ts";
import { Channels } from "../../channel/index.ts";
import { ChannelSync } from "../../channel/sync.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { cwdOf } from "../../file/tree.ts";
import { TaskFiling } from "../../tasks/filing.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { TicketCli } from "../../ticket/cli.ts";
import { LaneCli } from "../../workstream/cli.ts";
import { ClimbCli, type EscalateAsked } from "../../workstream/climb.ts";
import { ToolRuns } from "../bind.ts";
import { TaskFields } from "./fields.ts";
import { TaskSaid } from "./said.ts";
import { TaskShown } from "./shown.ts";

interface OnSlug {
  slug: string;
  agent: string;
}

const asks = async (kind: AskKind, asked: Omit<EscalateAsked, "kind">): Promise<string> =>
  TaskSaid.asked(await ClimbCli.escalate({ ...asked, kind }));

const confirmed = async ({ slug, agent }: OnSlug, session: string): Promise<string> => {
  const { confirmed: answer } = await ChannelCli.confirm({ given: slug, named: agent, session });
  const { name, state } = answer;
  if (state === "going")
    return `${name} has your confirmation as its last turn, and goes offline when that turn ends. An @ wakes it later with what it knew`;
  if (state === "held") return `${name} has a terminal attached, so it goes offline when the terminal closes`;
  if (state === "asleep")
    return `${name} was asleep already, so it is offline without a last turn. An @ wakes it later with what it knew`;
  const why = state === "kept" ? [answer.because] : answer.open.map(({ what }) => what);
  throw new Refusal([`${name}'s report still waits and nothing was stopped, because:`, ...why].join("\n  "), 2);
};

export const TaskRuns = ToolRuns.bind(TaskTool, {
  read: async ({ slug }, session) => TaskShown.lane(await LaneCli.show({ given: slug, session })),
  tasks: ({ slug, tasks: asked, whole: isWhole }, session) => {
    const { caller, given } = LaneCli.targetOf({ given: slug, session });
    const file = TicketTasks.openTicket(given);
    const room = ChannelSync.homeOf(file) ?? file.slug;
    const tasks = asked.map(({ who, ...one }) => ({
      ...one,
      ...(who ? { who: Channels.keyOf({ given: room, named: who }) } : {}),
    }));
    return TaskSaid.tasks(file, TicketTasks.write({ file, caller, tasks, ...filled({ isWhole }) }));
  },
  comments: async ({ slug }, session) =>
    TaskShown.comments((await TicketCli.comment({ given: slug, session })).comments),
  comment: async ({ slug, attach, kind, text }, session) => {
    if (!text && !attach?.length) throw new Refusal("a comment needs `text`, or a file in `attach`", 2);
    const { comments } = await TicketCli.comment({ given: slug, session, ...filled({ attach, kind, text }) });
    return `commented on ${slug} (${comments.length} total)`;
  },
  new: async ({ permanent, cwd: given, label, priority, ...asked }, session) => {
    const cwd = given ?? cwdOf(keyOf(session));
    const kind = permanent ? "permanent" : "temporary";
    const made = await TaskFiling.create({ ...asked, kind, session, ...filled({ cwd }) });
    const filed = TaskSaid.created(made, !!permanent);
    if (!label && !priority) return filed;
    const fields = filled({ label, priority });
    const set = await TaskFields.set({ given: made.slug, session }, fields).catch(
      (error: unknown) => `The rest did not go through: ${errorText(error)}`,
    );
    return `${filed}\n${set}`;
  },
  set: ({ slug, ...fields }, session) => TaskFields.set({ given: slug, session }, fields),
  state: async ({ slug, ...asked }, session) => {
    const { file } = await LaneCli.state({ given: slug, session, ...asked });
    return `${file.slug} is ${file.task.state}`;
  },
  done: async ({ slug }, session) =>
    TaskSaid.done((await LaneCli.state({ given: slug, session, state: "archived" })).file),
  pass: async ({ slug, text }, session) => {
    const { file } = await TicketCli.review({ given: slug, session, verdict: "pass", ...filled({ note: text }) });
    return `${file.slug} is ${file.task.state}${file.task.review ? `, at ${file.task.review}` : ""}`;
  },
  back: async ({ slug, text }, session) => {
    const { file } = await TicketCli.review({ given: slug, session, verdict: "back", note: text });
    return `${file.slug} is back in ${file.task.state}`;
  },
  escalate: ({ slug, ...asked }, session) => asks("escalation", { given: slug, session, ...asked }),
  hire: ({ slug, text }, session) => asks("hire", { given: slug, session, text }),
  withdraw: async ({ slug, thread }, session) =>
    TaskSaid.withdrawn(await ClimbCli.withdraw({ given: slug, session, ...filled({ thread }) })),
  judge: async ({ slug, text = "", ...asked }, session) =>
    TaskSaid.judged(await ClimbCli.judge({ given: slug, session, verdict: text, ...asked })),
  decide: async ({ slug, ...asked }, session) =>
    TaskSaid.settled(await ClimbCli.decide({ given: slug, session, answer: "", ...asked })),
  answer: async ({ slug, text, thread }, session) =>
    TaskSaid.settled(await ClimbCli.decide({ given: slug, session, answer: text, ...filled({ thread }) })),
  raise: async ({ slug, agent }, session) =>
    TaskSaid.raised(await LaneCli.raise({ given: slug, session, target: agent })),
  allocate: async ({ slug, agent, tokens }, session) => {
    const key = Channels.keyOf({ given: slug, named: agent });
    await LaneCli.allocate({ given: slug, session, key, tokens });
    return `${agent} has a line of ${Count.whole(tokens)} until it is changed`;
  },
  confirm: confirmed,
  invite: async ({ slug, agent }, session) => {
    const guest = await ChannelCli.invite({ given: slug, named: agent, session });
    return `${guest.name} is a guest of #${guest.slug}: an @ reaches it, and it keeps its own workstream`;
  },
  uninvite: async ({ slug, agent }, session) => {
    const guest = await ChannelCli.uninvite({ given: slug, named: agent, session });
    return `${guest.name} left #${guest.slug}, so an @ no longer reaches it`;
  },
});
