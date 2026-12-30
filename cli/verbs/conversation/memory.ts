import { filled } from "../../../shared/utils/filled.ts";
import { Args } from "../../args.ts";
import { ServerCall } from "../../client.ts";

const remember = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { text: ["as", "source"] });
  return ServerCall.tool("remember", filled({ line: positionals[0], ...values }));
};

const forget = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { text: ["reason"] });
  return ServerCall.tool("forget", { n: Number(positionals[0]), ...values });
};

export const MemoryCommand = { forget, remember };
