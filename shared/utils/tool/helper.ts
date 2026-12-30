import z from "zod";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

const LEADS = ["EA", "PL"] as const;

export const HelperTool = {
  name: "helper",
  title: "Little ones",
  hint: "give one long job to a little one of yours, list them, send one home, or say that yours is done",
  words:
    "A little one splits off Chief of Staff or a Project Lead and does one long job in a thread of its own, so that its lead stays free to answer. `do` says what:",
  acts: {
    start: {
      words: "starts one, and gives you its thread to attach to your message",
      seats: LEADS,
      takes: {
        title: Words.describe("The job in a few words, which the user reads"),
        brief: Words.describe("All it needs to know, since the brief is all it hears of the job"),
      },
    },
    list: { words: "yours, with the state and the thread of each", seats: LEADS, takes: {} },
    home: {
      words: "sends one home, done or not, and deletes its conversation. Its messages stay",
      seats: LEADS,
      takes: { post: Words.describe("The post its thread starts with") },
    },
    done: {
      words: "says that your job is over. Give the `result` with it, or in your thread before",
      seats: ["OA"],
      takes: { result: Words.optional().describe("What you found, as the user reads it") },
    },
  },
} as const satisfies Tool;
