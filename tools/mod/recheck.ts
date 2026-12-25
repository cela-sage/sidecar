import { execFile } from "node:child_process";
import { promisify } from "node:util";
import z from "zod";
import { Json } from "../../lib/json.ts";
import { until } from "../../lib/polling.ts";

const WORKFLOW = "mod.yml";
const POLL_MS = 5000;
const PATIENCE_MS = 300_000;

const Pull = z.object({ number: z.number(), head: z.object({ sha: z.string() }) });
type Pull = z.infer<typeof Pull>;
const Run = z.object({ id: z.number(), status: z.string() });
const Runs = z.object({ workflow_runs: z.array(Run) });

const command = promisify(execFile);

const ask = async <S extends z.ZodType>(schema: S, path: string): Promise<z.output<S>> => {
  const { stdout } = await command("gh", ["api", `repos/{owner}/{repo}/${path}`]);
  const answer = Json.parse(schema, stdout);
  if (!answer) throw new Error(`GitHub answered ${path} with something else`);
  return answer;
};

// A run that is still going may have merged the main from before, and GitHub starts only a finished one again.
const recheck = async ({ number, head }: Pull): Promise<string> => {
  const { workflow_runs } = await ask(Runs, `actions/workflows/${WORKFLOW}/runs?head_sha=${head.sha}&per_page=1`);
  const [run] = workflow_runs;
  if (!run) return `#${number} has no check yet, its next push starts one`;
  const isOver = async (): Promise<boolean> => (await ask(Run, `actions/runs/${run.id}`)).status === "completed";
  if (!(await until(isOver, { every: POLL_MS, within: PATIENCE_MS }))) throw new Error("its last check never ended");
  await command("gh", ["api", "-X", "POST", `repos/{owner}/{repo}/actions/runs/${run.id}/rerun`]);
  return `#${number} is checked again with this main`;
};

const pulls = await ask(z.array(Pull), "pulls?state=open&base=main&per_page=100");
const outcomes = await Promise.allSettled(pulls.map(recheck));
for (const [index, outcome] of outcomes.entries()) {
  if (outcome.status === "fulfilled") console.info(outcome.value);
  else {
    console.error(`#${pulls[index]?.number} was not checked again: ${outcome.reason}`);
    process.exitCode = 1;
  }
}
