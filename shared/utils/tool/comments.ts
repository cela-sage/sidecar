import z from "zod";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

export const CommentsTool = {
  name: "comments",
  title: "Comments on a page",
  hint: "read what the user commented on a page, a document or a file, and answer or close it",
  words:
    "Reads the comments the user left on a page, a document or any file Sidecar lists, and answers them. With `page` alone it gives each thread with its number, the words it is about and its replies. Read them before you change the page. `answers` answers one thread or several in one call: `text` is your reply, and `resolve` closes the thread once what it asks is done, with what changed in `text`. What is said on a ticket is in `task`.",
  acts: {
    comments: {
      words: "",
      takes: {
        page: Words.describe("Its slug, or the full path of its file"),
        answers: z
          .array(
            z.strictObject({
              n: z.number().int().describe("The number of the thread"),
              text: Words.optional().describe("Your reply, in markdown"),
              resolve: z.boolean().optional().describe("Closes the thread"),
            }),
          )
          .optional(),
      },
    },
  },
} as const satisfies Tool;
