import { errorText } from "../../../../lib/text.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Priority, TicketLabel } from "../../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { TicketCli } from "../../ticket/cli.ts";
import { LaneCli, type OnTask } from "../../workstream/cli.ts";

export interface TaskFields {
  domain: string;
  label: TicketLabel;
  priority: Priority;
  team: string;
  description: string;
  title: string;
}

type Name = keyof TaskFields;

const SET: { [N in Name]: (on: OnTask, value: TaskFields[N]) => Promise<string> } = {
  domain: async (on, project) => {
    const { file } = await LaneCli.assign({ ...on, project });
    return `${file.slug} is on ${file.task.project}, ${file.task.state}`;
  },
  label: async (on, label) => {
    const { file } = await TicketCli.set({ ...on, label });
    return `${file.slug} is labelled ${Workstreams.labelOf(file.task)}`;
  },
  priority: async (on, priority) => {
    const { file } = await TicketCli.set({ ...on, priority });
    return `${file.slug} has priority ${file.task.priority}`;
  },
  team: async (on, team) => {
    const { file } = await TicketCli.set({ ...on, team });
    return `${file.slug} is with #${file.task.team}`;
  },
  description: async (on, description) => {
    const { file } = await LaneCli.describe({ ...on, description });
    return file.description ? `${file.slug} reads: ${file.description}` : `${file.slug} has no description`;
  },
  title: async (on, title) => {
    const { file } = await LaneCli.rename({ ...on, title });
    return `${file.slug} is titled ${file.title}`;
  },
};

// A label holds only in a backlog, so the domain that gives a ticket one goes first.
const ORDER = ["domain", "label", "priority", "team", "description", "title"] as const satisfies Name[];

interface Setting<N extends Name> {
  on: OnTask;
  name: N;
  fields: Partial<TaskFields>;
}

const one = async <N extends Name>({ on, name, fields }: Setting<N>): Promise<string[]> => {
  const value = fields[name];
  return typeof value === "string" ? [await SET[name](on, value)] : [];
};

const set = async (on: OnTask, fields: Partial<TaskFields>): Promise<string> => {
  const said: string[] = [];
  for (const name of ORDER)
    said.push(
      ...(await one({ on, name, fields }).catch((error: unknown) => {
        if (!said.length) throw error;
        throw new Refusal([...said, `The rest did not go through: ${errorText(error)}`].join("\n"), 2);
      })),
    );
  if (!said.length) throw new Refusal(`\`set\` needs a field to change: ${ORDER.join(", ")}`, 2);
  return said.join("\n");
};

export const TaskFields = { set };
