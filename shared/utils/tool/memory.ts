import z from "zod";
import { MemoryKind } from "../../types/conversation/status.ts";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

const KEEPERS = ["EA", "PL", "DL", "AL", "IC"] as const;

export const RememberTool = {
  name: "remember",
  title: "Remember",
  hint: "keep a line in your own memory, or read it all with the number of each line",
  words:
    "Keeps one line in your memory, which every session of yours starts with. Keep what lasts and is true of you: what the user told you to remember, how they corrected you, and why they chose something, in their words. With nothing given it reads your memory, with the number of each line.",
  acts: {
    remember: {
      words: "",
      seats: KEEPERS,
      takes: {
        line: Words.optional().describe("The line, one thing in plain words"),
        as: z
          .enum(MemoryKind)
          .optional()
          .describe(
            "What it is, which a new line needs. `trust` is a kind of question they let you decide alone, named in two or three words. `fix` is one time they corrected your work, in words or by hand, with what you had and what they made of it. You hear back what was corrected before, and what to do when it is the same again",
          ),
        source: Words.optional().describe("Where you know it from, such as the user and the day, which it needs too"),
      },
    },
  },
} as const satisfies Tool;

export const ForgetTool = {
  name: "forget",
  title: "Forget",
  hint: "take one line out of your own memory",
  words:
    "Takes one line out of your memory, or one choice out of `<seat-choices>`, such as one that the user says is wrong. `remember` with nothing given shows the numbers of both.",
  acts: {
    forget: {
      words: "",
      seats: KEEPERS,
      takes: {
        n: z.number().int().min(1).describe("The number of the line"),
        isChoice: z.boolean().optional().describe("Whether it is the number of a choice, which only a lead has"),
        reason: Words.describe("Why it goes, which your history keeps"),
      },
    },
  },
} as const satisfies Tool;
