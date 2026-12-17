import { Refusal } from "../../../lib/refusal.ts";
import { Priority, TicketLabel, type TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import type { Run } from "./index.ts";
import { LaneVerbs } from "./workstream.ts";

interface Pick<T extends string> {
  name: string;
  known: readonly T[];
  word?: string;
}

const pickOf = <T extends string>({ name, known, word = "" }: Pick<T>): T => {
  const hit = known.find((one) => one === word.toLowerCase());
  if (!hit) throw new Refusal(`${name} is one of: ${known.join(", ")}`, 2);
  return hit;
};

const ticketed = async (run: Run, fields: object): Promise<TaskFile> =>
  (await LaneVerbs.filed({ run, verb: "ticket", fields })).file;

const reviewed = async (run: Run, fields: object): Promise<TaskFile> =>
  (await LaneVerbs.filed({ run, verb: "review", fields })).file;

const VERBS: Record<string, (run: Run) => Promise<number>> = {
  label: async (run) => {
    const file = await ticketed(run, { label: pickOf({ name: "a label", known: TicketLabel, word: run.words[0] }) });
    console.log(`${file.slug} is labelled ${Workstreams.labelOf(file.task)}`);
    return 0;
  },
  priority: async (run) => {
    const file = await ticketed(run, {
      priority: pickOf({ name: "a priority", known: Priority, word: run.words[0] }),
    });
    console.log(`${file.slug} has priority ${file.task.priority}`);
    return 0;
  },
  bug: async (run) => {
    const file = await ticketed(run, { bug: !run.values.clear });
    console.log(file.task.bug ? `${file.slug} is a bug` : `${file.slug} is no bug`);
    return 0;
  },
  team: async (run) => {
    const [team] = run.words;
    if (!team) throw new Refusal("team needs the team's slug: team <slug>", 2);
    const file = await ticketed(run, { team });
    console.log(`${file.slug} is with #${file.task.team}`);
    return 0;
  },
  pass: async (run) => {
    const note = run.words.join(" ").trim();
    const file = await reviewed(run, { verdict: "pass", ...(note ? { note } : {}) });
    console.log(`${file.slug} is ${file.task.state}${file.task.review ? `, at ${file.task.review}` : ""}`);
    return 0;
  },
  back: async (run) => {
    const note = run.words.join(" ").trim();
    if (!note) throw new Refusal('back needs what is wrong, in quotes: back "<note>"', 2);
    const file = await reviewed(run, { verdict: "back", note });
    console.log(`${file.slug} is back in ${file.task.state}`);
    return 0;
  },
};

export const TicketVerbs = { verbs: VERBS };
