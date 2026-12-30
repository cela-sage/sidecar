import z from "zod";
import { SearchMode } from "../../types/search.ts";
import type { Tool } from "./act.ts";

export const SearchTool = {
  name: "search",
  title: "Search Sidecar",
  hint: "find agents, channels, threads and the user's earlier decisions, by words and by meaning",
  words:
    "Searches everything said in Sidecar: agents, channels, threads, and what the user decided with the reason they gave. Ask in plain words, since it finds what means the same too. Look here for an earlier decision before you ask the user anything. A result marked as one of the closest may not fit, so read it before you rely on it.",
  acts: {
    search: {
      words: "",
      takes: {
        words: z
          .string()
          .trim()
          .min(1)
          .describe("The question or the words, with in:#channel or from:@name to narrow it"),
        mode: z.enum(SearchMode).optional().describe("Left out, it searches by words and by meaning"),
      },
    },
  },
} as const satisfies Tool;
