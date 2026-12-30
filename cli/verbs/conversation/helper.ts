import { Refusal } from "../../../lib/refusal.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar helper
       sidecar helper start "<title>" "<brief>"
       sidecar helper done ["<result>"]
       sidecar helper home <post>`;

const INPUTS: Record<string, (words: string[]) => object> = {
  done: ([result]) => filled({ result }),
  home: ([post]) => ({ post }),
  start: ([title, brief]) => ({ title, brief }),
};

const run = async ([verb, ...words]: string[]): Promise<number> => {
  if (!verb) return ServerCall.tool("helper", { do: "list" });
  const input = INPUTS[verb];
  if (!input) throw new Refusal(USAGE, 2);
  return ServerCall.tool("helper", { do: verb, ...input(words) });
};

export const HelperCommand = { run };
