import z from "zod";
import { Happening, RoutineTimes, Weekday } from "../../types/routine.ts";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

const KEEPERS = ["EA", "PL", "DL", "AL"] as const;

const Id = Words.describe("Its id, from `list`");

const STARTS = {
  event: z
    .enum(["time.comes", ...Happening])
    .describe(
      "What starts it: a time, a check that fails on a repo's main branch, a PR that opens there, or a ticket that is done",
    ),
  at: RoutineTimes.shape.at.optional().describe('For a time, when in the day, in the user\'s time: ["09:00"]'),
  on: z.array(z.enum(Weekday)).min(1).optional().describe("For a time, the days, and none for every day"),
  date: RoutineTimes.shape.date.describe("For a time once a month, the date in it, where 31 is the last day"),
  of: Words.optional().describe("For anything else, the repo as owner/repo, or the project's key for a ticket"),
};

export const RoutineTool = {
  name: "routine",
  title: "Work that starts by itself",
  hint: "start work by itself for the user, every Monday at nine or each time a check fails on main, a PR opens or a ticket is done, and list, change, pause or stop it",
  words:
    "Sidecar starts a job of yours again and again, on days the user names or each time something happens, and wakes you for it with what you wrote down. Only for what the user asked to have done by itself. Something that comes once is a `wait`. `do` says what:",
  acts: {
    begin: {
      words: "sets one up. It answers with what to attach to your message, which shows when it starts",
      seats: KEEPERS,
      takes: {
        title: Words.max(60).describe("The job in a few words, as the user would say it: Check the error log"),
        about: Words.describe(
          "What to do each time, whole, since you may remember nothing of today: where to look, what counts as news, and whether they want a report each time or only when there is news",
        ),
        ...STARTS,
        project: Words.optional().describe("Chief of Staff only: the key of the project it is about, if it is one"),
      },
    },
    list: {
      words:
        "what is coming up, reminders too, each with its id, its agent and its next time: yours, and what the ones you lead hold, or your team where you lead nobody. It answers with what to attach, one table of them all, so never list them in words",
      seats: [...KEEPERS, "IC"],
      takes: {},
    },
    change: {
      words: "changes one. A new start is given whole, with its `event`",
      seats: KEEPERS,
      takes: {
        id: Id,
        title: Words.max(60).optional(),
        about: Words.optional(),
        ...STARTS,
        event: STARTS.event.optional(),
      },
    },
    pause: { words: "stops it for now", seats: KEEPERS, takes: { id: Id } },
    resume: { words: "lets a paused one go on, without what it missed", seats: KEEPERS, takes: { id: Id } },
    run: { words: "starts it now, once, on the user's ask", seats: KEEPERS, takes: { id: Id } },
    stop: { words: "removes it", seats: KEEPERS, takes: { id: Id } },
  },
} as const satisfies Tool;
