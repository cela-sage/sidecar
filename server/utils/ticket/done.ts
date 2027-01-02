import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { andList } from "../../../shared/utils/text.ts";
import type { Caller } from "../workstream/caller.ts";
import { TicketTasks } from "./card/tasks.ts";
import { TicketComments } from "./comments.ts";
import { TicketWorktrees } from "./worktree.ts";

const demandTicked = ({ slug }: TaskFile): void => {
  const left = TicketTasks.of(slug).tasks.filter(({ state }) => state !== "done");
  if (!left.length) return;
  throw new Refusal(
    `the card of ${slug} still shows ${andList(left.map(({ name }) => `"${name}"`))} as open. Mark what is done with \`tasks\`, or leave out what nobody does with \`whole\`, then say \`done\` again`,
    2,
  );
};

const demandProof = ({ slug }: TaskFile, { who }: Caller): void => {
  const isBuilder = who === "AL" || who === "IC";
  if (!isBuilder || TicketComments.hasProof(slug)) return;
  throw new Refusal(
    `${slug} is done once ${SidecarConfig.user()} can see what came of it. Attach a picture or a recording of it in the running app, or the design, document or file itself, to a \`receipt\` comment. Where nothing shows, paste the lines of the log or output that prove it there, in a fenced block. For something looked up or published, link its page there. Then say \`done\` again`,
    2,
  );
};

const demand = async (file: TaskFile, caller: Caller): Promise<void> => {
  demandTicked(file);
  demandProof(file, caller);
  await TicketWorktrees.demandPushed(file.slug);
};

export const TicketDone = { demand };
