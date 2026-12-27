import { Host } from "../../../lib/claude.ts";
import { CliSecret } from "../../../lib/sidecar/secret.ts";
import { Args } from "../../args.ts";
import { ServerCall } from "../../client.ts";

const USAGE =
  'sidecar title "<name>" names this conversation, and the name is yours, because where it sits is its seat, which sidecar seat prints';

const run = async (argv: string[]): Promise<number> => {
  const { values, positionals } = Args.read(argv, { switches: ["help"] });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const title = positionals.join(" ").trim();
  const key = Host.key();
  if (!title || !key) {
    console.error(key ? USAGE : `sidecar title runs inside a conversation. ${USAGE}`);
    return 2;
  }
  const reply = await fetch(`${ServerCall.loopback}/api/sessions/${key}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      origin: ServerCall.loopback,
      [CliSecret.SESSION]: Host.session(),
    },
    body: JSON.stringify({ title }),
  });
  if (!reply.ok) {
    console.error(`Sidecar refused the name, HTTP ${reply.status}`);
    return 1;
  }
  console.log(title);
  return 0;
};

export const TitleCommand = { run };
