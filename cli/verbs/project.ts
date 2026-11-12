import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import type { OnboardReport, ProjectProposal } from "../../shared/types/project-proposal.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar project onboard <key> [--told "<the user's words>"]
Onboards a project again: its folders, face, domains and teams are kept, Opus xhigh offers domains where it has none and a home for each team with none, and writes a draft scope for every level. An agent runs it only with --told.`;

const POLL_MS = 3000;

const Reply = z.custom<{ proposal?: ProjectProposal; report?: OnboardReport }>();

const listed = (title: string, rows: string[]): string[] =>
  rows.length ? [`${title}:`, ...rows.map((row) => `  ${row}`)] : [];

const printed = ({
  project,
  domainsOpened,
  teamsMoved,
  teamsWithoutHome,
  written,
  kept,
  emojis,
}: OnboardReport): string =>
  [
    `onboarded ${project}`,
    ...listed(
      "domains opened",
      domainsOpened.map(({ slug, title }) => `${title}  #${slug}`),
    ),
    ...listed(
      "teams moved",
      teamsMoved.map(({ slug, domain }) => `#${slug} to ${domain}`),
    ),
    ...listed("teams with no home", teamsWithoutHome),
    ...listed(
      "emoji",
      emojis.map(({ name, emoji }) => `${emoji} ${name}`),
    ),
    ...listed(
      "drafts written",
      written.map(({ level, name }) => `${level} ${name}`),
    ),
    ...listed(
      "saved rules kept as they are",
      kept.map(({ level, name }) => `${level} ${name}`),
    ),
  ].join("\n");

const onboard = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { told: { type: "string" } },
  });
  const [verb, project] = positionals;
  if (verb !== "onboard" || !project) throw new Refusal(USAGE, 2);
  const { told } = values;
  const call = (more: object, isOnce = false): Promise<{ proposal?: ProjectProposal; report?: OnboardReport }> =>
    ServerCall.post({
      address: ServerCall.loopback,
      path: "/api/cli/project/onboard",
      body: { session: ServerCall.sessionOf(), project, ...(told ? { told } : {}), ...more },
      reply: Reply,
      isOnce,
    });
  const started = (await call({}, true)).proposal;
  if (!started) throw new Refusal("the sidecar did not start the proposal");
  let job = started;
  let said = "";
  while (job.phase === "reading" || job.phase === "proposing") {
    await sleep(POLL_MS);
    job = (await call({ id: job.id })).proposal ?? job;
    const now = `${job.phase}, ${job.reads.filter((one) => one.state === "read").length} of ${job.reads.length} read, ${job.domains.filter((one) => one.scope).length} domains written`;
    if (now !== said) console.error(now);
    said = now;
  }
  if (job.phase === "failed") throw new Refusal(`the proposal did not finish: ${job.failure ?? "no reason given"}`);
  const report = (await call({ id: job.id, isApplied: true }, true)).report;
  if (!report) throw new Refusal("the sidecar did not apply the proposal");
  console.log(printed(report));
  return 0;
};

const run = (argv: string[]): Promise<number> =>
  onboard(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const ProjectCommand = { run };
