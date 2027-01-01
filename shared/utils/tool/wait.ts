import z from "zod";
import { WaitEvent } from "../../types/wait.ts";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

export const WaitTool = {
  name: "wait",
  title: "Wait for something",
  hint: "have Sidecar tell you when a PR is merged or out, a ticket or an agent is done, or remind you on a day",
  words:
    'Sidecar waits for something and tells you here once it happened, and wakes you if you sleep. So never check again and again yourself: start the wait and end your turn. A long command waits with `sidecar wait --run "<command>"` in Bash, which brings what it printed. `do` says what:',
  acts: {
    begin: {
      words:
        "starts a wait for `event`. `pull.shipped` comes once a release or the live page holds the PR, which is later than its merge. A day needs `about`, which comes back to you with it",
      takes: {
        event: z.enum(WaitEvent),
        of: Words.describe(
          'What it is about: a PR as owner/repo#64, the slug of a ticket, the key or name of an agent, or a day in the user\'s time, "2027-01-04 09:00" or "2027-01-04" for nine in the morning',
        ),
        about: Words.optional().describe(
          "What to do then: every part of what the user asked for that time, in their words, or a decision with its reason and its ticket",
        ),
      },
    },
    list: { words: "what waits, with the id of each", takes: {} },
    stop: { words: "stops one", takes: { id: Words.describe("Its id, from `list`") } },
  },
} as const satisfies Tool;
