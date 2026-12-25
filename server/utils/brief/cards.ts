import type { BriefDomain, BriefPerson, BriefWorkstream } from "../../../shared/types/brief.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Project, Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Members } from "../channel/members.ts";

const ACCOUNTABLE = new Set<Role>(["DL", "AL"]);

const isKept = ({ archived, presence }: LiveSession): boolean => !archived || presence === "online";

const personOf = (session: LiveSession, seat: string): BriefPerson => ({
  key: session.key,
  name: session.agent?.name ?? session.key,
  seat,
  title: session.name ?? session.key,
  presence: session.presence,
  ...(session.status ? { status: session.status } : {}),
});

const accountableOf = ({ key }: Project, sessions: LiveSession[]): BriefPerson[] =>
  sessions
    .filter((one) => isKept(one) && one.seat?.project === key)
    .flatMap((session) => {
      const role = session.seat?.role;
      return role && ACCOUNTABLE.has(role) ? [personOf(session, role)] : [];
    })
    .sort(
      (a, b) =>
        Number(a.presence === "offline") - Number(b.presence === "offline") ||
        Number(a.seat === "AL") - Number(b.seat === "AL"),
    );

export interface CardsWorkstreamOptions {
  file: TaskFile;
  sessions: LiveSession[];
  project?: string;
}

const workstreamOf = ({ file, sessions, project }: CardsWorkstreamOptions): BriefWorkstream => ({
  slug: file.slug,
  title: file.title,
  state: file.task.state,
  isPermanent: Workstreams.isPermanent(file.task),
  crew: Members.derive({ sessions, slug: file.slug, ...(project ? { project } : {}) })
    .filter(({ role, session }) => role !== "DL" && session.presence === "online")
    .map(({ session, role }) => personOf(session, role)),
});

export interface CardsGroupedOptions {
  files: TaskFile[];
  sessions: LiveSession[];
  project?: string;
}

const groupedOf = ({
  files,
  sessions,
  project,
}: CardsGroupedOptions): { domains: BriefDomain[]; workstreams: BriefWorkstream[] } => {
  const domains = new Map<string, BriefWorkstream[]>();
  const workstreams: BriefWorkstream[] = [];
  for (const file of files.filter(({ task }) => !Workstreams.isDomain(task) && !Workstreams.isRoom(task))) {
    const row = workstreamOf({ file, sessions, ...(project ? { project } : {}) });
    const { domain } = file.task;
    if (!domain) workstreams.push(row);
    else domains.set(domain, [...(domains.get(domain) ?? []), row]);
  }
  return { domains: [...domains].map(([name, teams]) => ({ name, teams })), workstreams };
};

export const BriefCards = { accountableOf, groupedOf };
