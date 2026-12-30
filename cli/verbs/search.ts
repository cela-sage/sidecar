import z from "zod";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const rebuild = async (): Promise<number> => {
  await ServerCall.post({ path: "/api/search/rebuild", body: {}, reply: z.unknown(), isOnce: true });
  console.log("rebuilt the search index");
  return 0;
};

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { text: ["mode"], switches: ["rebuild"] });
  if (values.rebuild) return rebuild();
  return ServerCall.tool("search", { words: positionals.join(" "), ...filled({ mode: values.mode }) });
};

export const SearchCommand = { run };
