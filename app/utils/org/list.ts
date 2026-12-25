import { Rows } from "./conversation.ts";
import type { OrgKept, OrgTree } from "./types.ts";

/** One list of the tree, whose `home` is the project, domain or team it belongs to. */
export interface OrgListed {
  home: string;
  kept: OrgKept;
}

const KEPT: OrgKept[] = ["domains", "seats", "streams"];

const keptOf = (name?: string): OrgKept | undefined => KEPT.find((one) => one === name);

const idsIn = ({ projects }: OrgTree, { home, kept }: OrgListed): string[] => {
  const domains = projects.flatMap((one) => one.domains);
  const IDS: Record<OrgKept, () => string[] | undefined> = {
    domains: () => projects.find(({ project }) => project.key === home)?.domains.map(({ meta }) => meta.slug),
    seats: () =>
      projects
        .flatMap(Rows.tasksOf)
        .find(({ meta }) => meta.slug === home)
        ?.leads.flatMap(({ key, role }) => (role === "IC" ? [key] : [])),
    streams: () => domains.find(({ meta }) => meta.slug === home)?.teams.map(({ meta }) => meta.slug),
  };
  return IDS[kept]() ?? [];
};

/** The lists of the tree you put in order by hand: a project's domains, a domain's teams and a team's ICs. */
export const OrgList = { idsIn, keptOf };
