import type { ArtifactTask } from "~~/shared/types/workstream/state";
import { capital } from "../text/label.ts";

export interface Standing {
  /** Beside the ticket's title. */
  whole: string;
  /** Under the name of whoever has it. */
  own: string;
}

export interface StandingOptions {
  isWriting: boolean;
  name: string;
  task: ArtifactTask;
}

const said = (name: string, own: string): Standing => ({ own: capital(own), whole: `${name} ${own}` });
const held = (name: string, own: string): Standing => ({ own: capital(own), whole: `${name} has it, ${own}` });
const is = (name: string, own: string): Standing => ({ own: capital(own), whole: `${name} is ${own}` });
const same = (line: string): Standing => ({ own: line, whole: line });

const inReview = (name: string, { review }: ArtifactTask): Standing => {
  if (review === "you") return is(name, "done, your turn");
  return same(review === "pr" ? "Its pull request waits for a merge" : "QA is testing it");
};

/** Who has a ticket and where it stands, in the words its chat opens with. */
const of = ({ isWriting, name, task }: StandingOptions): Standing => {
  if (isWriting) return is(name, "writing it up");
  if (task.state === "review") return inReview(name, task);
  const lines: Record<Exclude<ArtifactTask["state"], "review">, Standing> = {
    archived: same("Done and signed off"),
    backlog: held(name, "not started yet"),
    blocked: same("Stuck, your turn"),
    finished: is(name, "done, your turn"),
    running: is(name, "on it"),
    todo: held(name, "next up"),
    unassigned: held(name, "not started yet"),
    waiting: said(name, "waits for an answer"),
  };
  return lines[task.state];
};

export const TicketStanding = { of };
