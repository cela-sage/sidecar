import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Channels } from "../channels/index.ts";
import { TaskCaller } from "../tasks/caller.ts";
import { HeldChanges } from "../tasks/held-changes.ts";
import { TaskNotice } from "../tasks/notice.ts";

export interface RunAsk {
  session: string;
  project: string;
  name: string;
  command: string;
  folder?: string;
  in?: string;
}

const fenced = (command: string): string => {
  const longest = Math.max(0, ...[...command.matchAll(/`+/g)].map(([run]) => run.length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}sh\n${command}\n${fence}`;
};

// The Run panel starts what this stores when the user presses it, so a command an agent typed waits on their yes.
const add = async ({ session, in: given, ...change }: RunAsk): Promise<string> => {
  if (!session) return HeldChanges.land({ kind: "run", ...change });
  const slug = TaskCaller.channelOf(TaskCaller.of(session), given);
  const where = change.folder ? `, run in ${change.folder}` : "";
  const text = `@boss Yes or no: add the run configuration ${change.name} to ${change.project}${where}? The Run panel starts it when you press it. Your ✅ lands it, and your ❌ drops it.\n\n${fenced(change.command)}`;
  const post = await Channels.post({ given: slug, author: TaskCaller.author(session), text });
  HeldChanges.hold({ channel: slug, post: post.id }, { kind: "run", ...change });
  TaskNotice.raise({ title: `#${slug}`, subtitle: "A run configuration needs you", text: Plain.of(post.text) });
  return `raised in #${slug} as ${post.id}, and it lands on ${SidecarConfig.user()}'s ✅`;
};

export const RunRaise = { add };
