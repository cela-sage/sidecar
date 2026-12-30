import { errorText } from "../../../lib/text.ts";
import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { OnboardReport } from "../../../shared/types/project.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ProjectTool } from "../../../shared/utils/tool/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { ProjectAsk } from "../project/ask.ts";
import { ProjectChange } from "../project/change.ts";
import { Projects } from "../project/index.ts";
import { ProjectProposals } from "../project/proposal/index.ts";
import { ProjectOnboard, type ApplyAsk } from "../project/proposal/onboard.ts";
import { Dismissal } from "../tasks/dismissal/run.ts";
import { ToolRuns } from "./bind.ts";

const LOOK_MS = 1000;

const changed = ({ name, token, folders, lead }: Project): string => {
  const { color, picked, voice } = lead ?? {};
  return [
    `${name} (${token}): ${folders.join(", ")}`,
    ...(lead ? [`lead: ${lead.name}`, `color: ${picked ?? `auto, ${color ?? "still being looked for"}`}`] : []),
    ...(voice ? [`voice: ${voice.told ?? voice.name}`] : []),
  ].join("\n");
};

const listed = (title: string, rows: string[]): string[] =>
  rows.length ? [`${title}:`, ...rows.map((row) => `  ${row}`)] : [];

const reported = (report: OnboardReport): string =>
  [
    `${report.project} was read again.`,
    ...listed(
      "domains opened",
      report.domainsOpened.map(({ slug, title }) => `${title}  #${slug}`),
    ),
    ...listed(
      "teams moved",
      report.teamsMoved.map(({ slug, domain }) => `#${slug} to ${domain}`),
    ),
    ...listed("teams with no home", report.teamsWithoutHome),
    ...listed(
      "emoji",
      report.emojis.map(({ name, emoji }) => `${emoji} ${name}`),
    ),
    ...listed(
      "rules written",
      report.written.map(({ level, name }) => `${level} ${name}`),
    ),
    ...listed(
      "rules kept as they are",
      report.kept.map(({ level, name }) => `${level} ${name}`),
    ),
  ].join("\n");

const applied = async (asked: ApplyAsk): Promise<string> => {
  await Pace.until(() => !ProjectProposals.isRunning(ProjectProposals.of(asked.id)), { every: LOOK_MS });
  const { failure, phase } = ProjectProposals.of(asked.id);
  if (phase === "failed") throw new Refusal(`the proposal did not finish: ${failure ?? "no reason given"}`);
  return reported(ProjectOnboard.apply(asked));
};

const onboard = async (asked: ApplyAsk): Promise<void> => {
  const { caller, project } = asked;
  const text = await applied(asked).catch((error: unknown) => {
    console.error(`[project] ${project.key} was not read again`, error);
    return `${project.name} was not read again: ${errorText(error)}`;
  });
  if (caller.key) await deliver({ key: caller.key, text });
};

const named = (given: string): Project => {
  const project = Projects.named(given);
  if (!project) throw new Refusal(`no project '${given}'`, 2);
  return project;
};

export const ProjectRuns = ToolRuns.bind(ProjectTool, {
  change: async ({ project, tag, ...fields }, session) => {
    const asked = ProjectChange.Body.safeParse({ session, project, ...fields, ...filled({ token: tag }) });
    if (!asked.success) throw new Refusal(`nothing changed. ${ToolRuns.wrongOf(asked.error)}`, 2);
    return changed(await ProjectChange.change(asked.data));
  },
  folders: ({ project }, session) =>
    `The folder picker for ${ProjectAsk.folders({ project, session })} is open in the user's window`,
  onboard: ({ project: given, told }, session) => {
    const caller = ProjectOnboard.authorised(session, told);
    const project = named(given);
    const { id } = ProjectProposals.onboard(project);
    void onboard({ id, project, caller, ...filled({ told }) });
    return `Reads ${project.name} again, which takes minutes. ${keyOf(session) ? "You hear here what came of it, so end your turn." : "Its page shows what came of it."}`;
  },
  remove: async ({ project, reason }, session) =>
    (await Dismissal.run("project", { session, targets: [project], ...filled({ reason }) })).said,
  new: (_, session) => {
    ProjectAsk.start(session);
    return "New project is open in the user's window";
  },
});
