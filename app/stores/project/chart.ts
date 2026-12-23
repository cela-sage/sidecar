import type { ChartAsk, DraftDomain, DraftTeam } from "~/utils/project";

/** The card or the row that is open for a name. A new team says whose it is. */
export interface Naming {
  id: string;
  domainId?: string;
  isRename?: boolean;
}

interface Found {
  domain: DraftDomain;
  at: number;
  team?: DraftTeam;
  teamAt: number;
}

const tidy = (text: string): string => capital(text.replace(/\s+/g, " ").trim());

const isNamed =
  (name: string) =>
  (one: { name: string }): boolean =>
    ProjectDrafts.isSame(one.name, name);

const renamedRule = ({ name, rule }: DraftTeam, next: string): string =>
  rule.startsWith(`# ${name}\n`) ? `# ${next}${rule.slice(name.length + 2)}` : rule;

export const $projectChart = defineStore(() => {
  const np = $newProject();
  const naming = ref<Naming>();
  const typed = ref("");
  const twinId = ref<string>();
  const note = ref<string>();

  const domains = computed(() => np.draft.domains);
  const canAdd = computed(() => domains.value.length < Chart.MOST && !naming.value);
  const canRemove = computed(() => domains.value.length > 1);

  const find = (id: string): Found | undefined => {
    for (const [at, domain] of domains.value.entries()) {
      if (domain.id === id) return { at, domain, teamAt: -1 };
      const teamAt = domain.teams.findIndex((one) => one.id === id);
      const team = domain.teams[teamAt];
      if (team) return { at, domain, team, teamAt };
    }
    return undefined;
  };

  const refuse = (twin: DraftTeam): false => {
    const home = domains.value.find((one) => one.teams.includes(twin));
    twinId.value = twin.id;
    note.value = `${twin.name} is already ${home ? `in ${home.name}` : "here"}`;
    return false;
  };

  // A team's channel is its name, so the project holds each name once, whichever domain it is under.
  const teamNamed = (name: string, id?: string): DraftTeam | undefined =>
    domains.value.flatMap((one) => one.teams).find((one) => one.id !== id && isNamed(name)(one));
  const domainNamed = (name: string, id?: string): DraftDomain | undefined =>
    domains.value.find((one) => one.id !== id && isNamed(name)(one));

  const drop = (): void => {
    naming.value = undefined;
    typed.value = "";
    twinId.value = undefined;
    note.value = undefined;
  };

  const type = (text: string): void => {
    typed.value = text;
    twinId.value = undefined;
    note.value = undefined;
  };

  const startDomain = (): void => {
    if (canAdd.value) naming.value = { id: crypto.randomUUID() };
  };

  const startTeam = (domainId: string): void => {
    drop();
    naming.value = { domainId, id: crypto.randomUUID() };
  };

  const startRename = (id: string): void => {
    const found = find(id);
    if (!found) return;
    drop();
    naming.value = { id, isRename: true };
    typed.value = (found.team ?? found.domain).name;
  };

  const withTeams = (id: string, change: (teams: DraftTeam[]) => DraftTeam[]): DraftDomain[] =>
    domains.value.map((one) => (one.id === id ? { ...one, teams: change(one.teams) } : one));

  const addDomain = (name: string, id: string = crypto.randomUUID()): boolean => {
    const twin = domainNamed(name);
    if (twin) return refuse(twin);
    if (domains.value.length >= Chart.MOST) return false;
    np.edit([...domains.value, { ...ProjectDrafts.newDomain(name, domains.value), id }]);
    return true;
  };

  const addTeam = (domainId: string, { id = crypto.randomUUID(), name }: { id?: string; name: string }): boolean => {
    const twin = teamNamed(name);
    if (twin) return refuse(twin);
    np.edit(withTeams(domainId, (teams) => [...teams, { ...ProjectDrafts.newTeam(name), id }]));
    return true;
  };

  const labelOf = ({ name, teams }: DraftDomain): string =>
    teams.length ? `${name} and its ${plural(teams.length, "team")}` : name;

  const remove = (id: string): boolean => {
    const found = find(id);
    if (!found || (!found.team && !canRemove.value)) return false;
    const { at, domain, team, teamAt } = found;
    if (team) {
      const spot = { at: teamAt, domainId: domain.id, label: team.name };
      np.edit(
        withTeams(domain.id, (teams) => teams.filter((one) => one.id !== id)),
        spot,
      );
    } else {
      np.edit(
        domains.value.filter((one) => one.id !== id),
        { at, label: labelOf(domain) },
      );
    }
    return true;
  };

  const rename = (id: string, text: string): boolean => {
    const found = find(id);
    const name = tidy(text);
    if (!found || !name) return false;
    const { domain, team } = found;
    const twin = team ? teamNamed(name, id) : domainNamed(name, id);
    if (twin) return refuse(twin);
    np.edit(ProjectDrafts.amended(domains.value, { change: { name, rule: renamedRule(team ?? domain, name) }, id }));
    return true;
  };

  const place = (name: string, { domainId, id, isRename }: Naming): boolean => {
    if (isRename) return rename(id, name);
    return domainId ? addTeam(domainId, { id, name }) : addDomain(name, id);
  };

  /** Puts what was typed on the chart. A name that is taken stays in the field, with what says so. */
  const commit = (): void => {
    const name = tidy(typed.value);
    if (naming.value && (!name || place(name, naming.value))) drop();
  };

  const merge = (fromId: string, intoId: string): boolean => {
    const [from, into] = [find(fromId), find(intoId)];
    if (!from || !into || from.domain === into.domain) return false;
    const joined = ProjectDrafts.merged(into.domain, from.domain);
    np.edit(
      domains.value.filter((one) => one.id !== fromId).map((one) => (one.id === intoId ? joined : one)),
      { at: from.at, label: from.domain.name },
    );
    return true;
  };

  // The rule says whose team it was, so Chief of Staff writes it again unless the user typed it.
  const move = (teamId: string, intoId: string): boolean => {
    const [from, into] = [find(teamId), find(intoId)];
    if (!from?.team || !into || from.domain === into.domain) return false;
    const { rule, ...team } = from.team;
    const moved = { ...team, rule: team.isRuleTyped ? rule : "" };
    const without = withTeams(from.domain.id, (teams) => teams.filter((one) => one.id !== teamId));
    np.edit(without.map((one) => (one.id === intoId ? { ...one, teams: [...one.teams, moved] } : one)));
    return true;
  };

  const setIcon = (id: string, icon: string): void =>
    np.edit(domains.value.map((one) => (one.id === id ? { ...one, icon: icon || undefined } : one)));

  const onlyDomain = (): DraftDomain | undefined => (domains.value.length === 1 ? domains.value[0] : undefined);

  // An ask with no home says a domain on Domains, and on Teams a team where only one domain could hold it.
  const added = ({ home, name }: Extract<ChartAsk, { kind: "add" }>, isTeams: boolean): boolean => {
    const guest = isTeams ? onlyDomain() : undefined;
    const host = home ? domainNamed(home) : guest;
    if (host) return addTeam(host.id, { name }) || !!note.value;
    return !home && !isTeams && (addDomain(name) || !!note.value);
  };

  /** Runs an ask that names one plain change, and says whether it was one. */
  const ask = (said: string, isTeams: boolean): boolean => {
    const asked = ChartAsks.of(said);
    if (!asked) return false;
    drop();
    if (asked.kind === "undo") return np.undo();
    if (asked.kind === "add") return added(asked, isTeams);
    const [first, other] = isTeams ? [teamNamed, domainNamed] : [domainNamed, teamNamed];
    const id = (first(asked.name) ?? other(asked.name))?.id;
    if (!id) return false;
    if (asked.kind === "remove") return remove(id);
    if (asked.kind === "rename") return rename(id, asked.to) || !!note.value;
    const into = domainNamed(asked.into)?.id;
    if (!into) return false;
    return asked.kind === "merge" ? merge(id, into) : move(id, into);
  };

  return {
    ask,
    canAdd,
    canRemove,
    commit,
    domains,
    drop,
    find,
    labelOf,
    merge,
    move,
    naming,
    note,
    remove,
    rename,
    setIcon,
    startDomain,
    startRename,
    startTeam,
    twinId,
    type,
    typed,
  };
});
