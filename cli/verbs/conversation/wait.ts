import { WaitEvent } from "../../../shared/types/wait.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Args } from "../../args.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar wait <event> <what>
       sidecar wait --run "<command>"
       sidecar wait stop <id>
Sidecar waits and tells this conversation, which it wakes if it sleeps, so nothing has to be asked again and again.
<event> is one of ${WaitEvent.join(", ")}. <what> is a pull request as owner/repo#64, a ticket's id or an agent's name or key.
--run starts a long command in this conversation's folder and brings what it printed once it ends.
Alone it lists what waits.`;

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, { switches: ["help"], text: ["run"] });
  const [first, second, ...rest] = positionals;
  if (values.help) return (console.log(USAGE), 0);
  if (values.run && !first) return ServerCall.say("wait/run", { command: values.run });
  if (!first && !values.run) return ServerCall.say("wait/list", {});
  if (!second || rest.length || values.run) throw new Refusal(USAGE, 2);
  if (first === "stop") return ServerCall.say("wait/stop", { id: second });
  if (!WaitEvent.some((event) => event === first))
    throw new Refusal(`nothing is called ${first}: wait for ${WaitEvent.join(", ")}`, 2);
  return ServerCall.say("wait/begin", { event: first, of: second });
};

export const WaitCommand = { run };
