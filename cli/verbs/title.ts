import { parseArgs } from "node:util";
import { Host } from "../../lib/host/index.ts";

const USAGE =
  'sidecar title "<name>" names this conversation. The name is yours to choose: where the conversation sits is its seat, which the sidecar keeps, so the name never has to say its project, role or team';

const run = async (argv: string[], address: string): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: { help: { type: "boolean" } },
    allowPositionals: true,
  });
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
  const reply = await fetch(`${address}/api/sessions/${key}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: address },
    body: JSON.stringify({ title }),
  });
  if (!reply.ok) {
    console.error(`the sidecar refused the name, HTTP ${reply.status}`);
    return 1;
  }
  console.log(title);
  return 0;
};

export const TitleCommand = { run };
