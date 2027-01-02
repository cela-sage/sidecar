import { Refusal } from "../../../../lib/refusal.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { andList } from "../../../../shared/utils/text.ts";
import { Seating } from "../../team/seating.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { Faces } from "../list/avatar.ts";
import { AssignmentBook } from "./book.ts";

export interface SameJob {
  key: string;
  ticket: TaskFile;
}

// A builder's chat holds one job, so a second ticket written into it would bring back what an empty chat leaves behind.
const demand = ({ key, ticket: { slug } }: SameJob): void => {
  const on = Seating.of(key)?.role === "IC" ? AssignmentBook.ticketsOn(key) : [];
  if (!on.length || on.includes(slug)) return;
  const name = Faces.nameOf(key);
  throw new Refusal(
    `${name} is on ${andList(on)} in the chat it has, so ${slug} is its next job: \`start\` it with \`to\`, and it begins in an empty chat`,
    2,
  );
};

const land = ({ key, ticket }: SameJob): void => {
  AssignmentBook.name({ key, ticket: ticket.slug });
  TicketTasks.hand(ticket, key);
};

export const SameJob = { demand, land };
