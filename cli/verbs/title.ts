import { parseArgs } from "node:util";
import { Host } from "../../lib/host/index.ts";

const USAGE =
  'sidecar title --project <project> [--role EA|DL|SL|AL|IC] [--task <slug>] "<subject>" names this conversation [project] role task subject, which is the shape the tree reads';

const titleOf = ({
  project,
  role,
  task,
  subject,
}: Record<"project" | "subject", string> & { role?: string; task?: string }): string =>
  `[${project}] ${[role, task, subject].filter(Boolean).join(" ")}`;

const run = async (argv: string[], address: string): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      project: { type: "string" },
      role: { type: "string" },
      task: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const subject = positionals.join(" ").trim();
  const key = Host.key();
  if (!values.project || !subject || !key) {
    console.error(key ? USAGE : `sidecar title runs inside a conversation. ${USAGE}`);
    return 2;
  }
  const title = titleOf({ ...values, project: values.project, subject });
  const reply = await fetch(`${address}/api/sessions/${key}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: address },
    body: JSON.stringify({ title }),
  });
  if (!reply.ok) {
    console.error(`the sidecar refused the title, HTTP ${reply.status}`);
    return 1;
  }
  console.log(title);
  return 0;
};

export const TitleCommand = { run };
