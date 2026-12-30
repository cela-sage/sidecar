import { filled } from "../../../shared/utils/filled.ts";
import { Args } from "../../args.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar wait --run "<command>"
       sidecar wait [<event> <what> [--about "<what to do then>"] | stop <id>]
--run starts a long command in this conversation's folder and brings what it printed once it ends, and wakes the conversation if it sleeps.
Alone it lists what waits.`;

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, { switches: ["help"], text: ["about", "run"] });
  const [first, second] = positionals;
  if (values.help) return (console.log(USAGE), 0);
  if (values.run) return ServerCall.say("wait/run", { command: values.run });
  if (!first) return ServerCall.tool("wait", { do: "list" });
  if (first === "stop") return ServerCall.tool("wait", { do: first, id: second });
  return ServerCall.tool("wait", { do: "begin", event: first, of: second, ...filled({ about: values.about }) });
};

export const WaitCommand = { run };
