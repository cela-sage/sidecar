import type { BriefDomain, BriefPerson, BriefWorkstream } from "../../../shared/types/brief.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { Project, TaskFile } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Members } from "../channels/members.ts";

const SEATS = ["EA", "DL", "AL", "SL", "IC"];
const ACCOUNTABLE = new Set(["DL", "AL"]);

const seatOf = (name = ""): string | undefined => Titles.parse(name)?.words.find((word) => SEATS.includes(word));

const isKept = ({ archived, presence }: LiveSession): boolean => !archived || presence === "online";

const personOf = (session: LiveSession, seat: string): BriefPerson => ({
  key: session.key,
  name: session.agent?.name ?? session.key,
  seat,
  title: session.name ?? session.key,
  presence: session.presence,
  ...(session.status ? { status: session.status } : {}),
});

const accountableOf = ({ token }: Project, sessions: LiveSession[]): BriefPerson[] =>
  sessions
    .filter((one) => isKept(one) && one.name && Titles.parse(one.name)?.token.toLowerCase() === token.toLowerCase())
    .flatMap((session) => {
      const seat = seatOf(session.name);
      return seat && ACCOUNTABLE.has(seat) ? [personOf(session, seat)] : [];
    })
    .sort(
      (a, b) =>
        Number(a.presence === "offline") - Number(b.presence === "offline") ||
        Number(a.seat === "AL") - Number(b.seat === "AL"),
    );

export interface CardsWorkstreamOptions {
  file: TaskFile;
  sessions: LiveSession[];
  token?: string;
}

const workstreamOf = ({ file, sessions, token }: CardsWorkstreamOptions): BriefWorkstream => ({
  slug: file.slug,
  title: file.title,
  state: file.task.state,
  isPermanent: Workstreams.isPermanent(file.task),
  crew: Members.derive({ sessions, slug: file.slug, token })
    .filter(({ role, session }) => role !== "DL" && session.presence === "online")
    .map(({ session, role }) => personOf(session, role)),
});

export interface CardsGroupedOptions {
  files: TaskFile[];
  sessions: LiveSession[];
  token?: string;
}

const groupedOf = ({
  files,
  sessions,
  token,
}: CardsGroupedOptions): { domains: BriefDomain[]; workstreams: BriefWorkstream[] } => {
  const domains = new Map<string, BriefWorkstream[]>();
  const workstreams: BriefWorkstream[] = [];
  for (const file of files.filter(({ task }) => !Workstreams.isDomain(task))) {
    const row = workstreamOf({ file, sessions, token });
    const { domain } = file.task;
    if (!domain) workstreams.push(row);
    else domains.set(domain, [...(domains.get(domain) ?? []), row]);
  }
  return { domains: [...domains].map(([name, teams]) => ({ name, teams })), workstreams };
};

export const BriefCards = { accountableOf, groupedOf };
