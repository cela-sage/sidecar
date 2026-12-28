import type { Agent } from "@cela/design";
import type { LookColor } from "~~/shared/types/look";
import type { ChartChange, SplitName } from "~~/shared/utils/project";
import type { TeamPlace } from "~/stores/project/hand";
import type { DraftDomain, DraftTeam } from "~/utils/project";
import { $editor } from "./editor.ts";

interface Found {
  domain: DraftDomain;
  at: number;
  team?: DraftTeam;
  teamAt: number;
}

interface NewPiece {
  name: string;
  covers?: string;
}

const MOST = 8;

const tidy = (text: string): string => capital(oneLine(text));

const isNamed =
  (name: string) =>
  (one: { name: string }): boolean =>
    ProjectDrafts.isSame(one.name, name);

export const $chart = defineStore(() => {
  const editor = $editor();
  const note = ref<string>();

  const domains = computed(() => editor.draft.domains);
  const leadFace = (domain: DraftDomain, state?: Agent.State): Agent =>
    faceOf({ ...DraftLeads.lookOf(domain, domains.value), name: domain.lead, role: "DL", state });
  const canAdd = computed(() => domains.value.length < MOST);
  const canRemove = computed(() => domains.value.length > 1);

  const emptied = computed((): DraftDomain | undefined => {
    const hadTeams = new Set(editor.before?.flatMap(({ id, teams }) => (teams.length ? [id] : [])));
    return canRemove.value ? domains.value.find(({ id, teams }) => !teams.length && hadTeams.has(id)) : undefined;
  });

  const find = (id: string): Found | undefined => {
    for (const [at, domain] of domains.value.entries()) {
      if (domain.id === id) return { at, domain, teamAt: -1 };
      const teamAt = domain.teams.findIndex((one) => one.id === id);
      const team = domain.teams[teamAt];
      if (team) return { at, domain, team, teamAt };
    }
    return undefined;
  };

  const refuse = (twin: DraftTeam): undefined => {
    const home = domains.value.find((one) => one.teams.includes(twin));
    note.value = `${twin.name} is already ${home ? `in ${home.name}` : "here"}.`;
  };

  // A team's channel is its name, so the project holds each name once, whichever domain it is under.
  const teamNamed = (name: string, id?: string): DraftTeam | undefined =>
    domains.value.flatMap((one) => one.teams).find((one) => one.id !== id && isNamed(name)(one));
  const domainNamed = (name: string, id?: string): DraftDomain | undefined =>
    domains.value.find((one) => one.id !== id && isNamed(name)(one));

  const withTeams = (id: string, change: (teams: DraftTeam[]) => DraftTeam[]): DraftDomain[] =>
    domains.value.map((one) => (one.id === id ? { ...one, teams: change(one.teams) } : one));

  const rewritten = (list: DraftDomain[], ids: string[]): DraftDomain[] =>
    list.map((one) => (ids.includes(one.id) ? ProjectDrafts.unwritten(one) : one));

  const addDomain = ({ covers = "", name }: NewPiece): string | undefined => {
    const twin = domainNamed(name);
    if (twin) return refuse(twin);
    if (!canAdd.value) {
      note.value = `${countWord(MOST)} is the most a project can have.`;
      return undefined;
    }
    const made = ProjectDrafts.newDomain({ name, note: covers, taken: domains.value });
    editor.edit([...domains.value, made]);
    return ChartSaid.joined(made);
  };

  const addTeam = (home: DraftDomain, { covers, name }: NewPiece): string | undefined => {
    const twin = teamNamed(name);
    if (twin) return refuse(twin);
    const made = withTeams(home.id, (teams) => [...teams, ProjectDrafts.newTeam(name, covers)]);
    editor.edit(rewritten(made, [home.id]));
    return ChartSaid.given(home, name);
  };

  const remove = (id: string): string | undefined => {
    const found = find(id);
    if (!found) return undefined;
    const { domain, team } = found;
    if (team) {
      const left = withTeams(domain.id, (teams) => teams.filter((one) => one.id !== id));
      editor.cut({ domains: left, homeId: domain.id, names: [team.name] });
      return ChartSaid.left(team.name);
    }
    if (!canRemove.value) {
      note.value = "A project needs at least one.";
      return undefined;
    }
    const names = [domain, ...domain.teams].map(({ name }) => name);
    editor.cut({ domains: domains.value.filter((one) => one.id !== id), names });
    return ChartSaid.left(domain.name);
  };

  const rename = (id: string, text: string): string | undefined => {
    const found = find(id);
    const name = tidy(text);
    if (!found || !name) return undefined;
    const { domain, team } = found;
    const twin = team ? teamNamed(name, id) : domainNamed(name, id);
    if (twin) return refuse(twin);
    editor.edit(
      ProjectDrafts.amended(domains.value, { change: { name, rule: ProjectDrafts.renamed(team ?? domain, name) }, id }),
    );
    return ChartSaid.renamed(name);
  };

  const merge = (fromId: string, intoId: string): string | undefined => {
    const [from, into] = [find(fromId), find(intoId)];
    if (!from || !into || from.domain === into.domain) return undefined;
    const joined = ProjectDrafts.merged(into.domain, from.domain);
    editor.edit(domains.value.filter((one) => one.id !== fromId).map((one) => (one.id === intoId ? joined : one)));
    return ChartSaid.merged(joined);
  };

  const move = (teamId: string, { at, into }: Required<TeamPlace>): string | undefined => {
    const [from, to] = [find(teamId), find(into)];
    if (!from?.team || !to) return undefined;
    const { domain: home, team } = from;
    const isHome = home === to.domain;
    const moved = isHome ? team : ProjectDrafts.unwritten(team);
    const without = withTeams(home.id, (teams) => teams.filter((one) => one.id !== teamId));
    const placed = without.map((one) => (one.id === into ? { ...one, teams: one.teams.toSpliced(at, 0, moved) } : one));
    editor.edit(isHome ? placed : rewritten(placed, [home.id, into]));
    return isHome ? undefined : ChartSaid.given(to.domain, team.name);
  };

  const give = (teamId: string, into: string): string | undefined => {
    const [from, to] = [find(teamId), find(into)];
    return !to || from?.domain === to.domain ? undefined : move(teamId, { at: to.domain.teams.length, into });
  };

  const setIcon = (id: string, icon: string): void =>
    editor.edit(domains.value.map((one) => (one.id === id ? { ...one, icon: icon || undefined } : one)));

  const paint = (id: string, color: LookColor): void => {
    const was = find(id)?.domain.color;
    if (!was || was === color) return;
    const colorOf = (one: DraftDomain): LookColor => {
      if (one.id === id) return color;
      return one.color === color ? was : one.color;
    };
    editor.edit(domains.value.map((one) => ({ ...one, color: colorOf(one) })));
  };

  const split = (by: SplitName): string | undefined => {
    const next = editor.turned;
    if (next?.split !== by) return undefined;
    editor.turn();
    return next.why;
  };

  const add = ({ home, name, note: covers }: Extract<ChartChange, { kind: "add" }>): string | undefined => {
    if (!home) return addDomain({ covers, name });
    const host = domainNamed(home);
    return host && addTeam(host, { covers, name });
  };

  const run = (change: ChartChange): string | undefined => {
    note.value = undefined;
    if (change.kind === "undo") return editor.undo() ? ChartSaid.BACK : undefined;
    if (change.kind === "split") return split(change.by);
    if (change.kind === "add") return add(change) ?? note.value;
    const id = (domainNamed(change.name) ?? teamNamed(change.name))?.id;
    if (!id) return undefined;
    if (change.kind === "remove") return remove(id) ?? note.value;
    if (change.kind === "rename") return rename(id, change.to) ?? note.value;
    const into = domainNamed(change.into)?.id;
    if (!into) return undefined;
    return change.kind === "merge" ? merge(id, into) : give(id, into);
  };

  const read = (said: string): ChartChange | undefined => {
    const asked = ChartAsks.of(said);
    if (!asked || asked.kind === "undo" || asked.kind === "split") return asked;
    if (asked.kind === "add") return !asked.home || domainNamed(asked.home) ? asked : undefined;
    const isInto = !("into" in asked) || !!domainNamed(asked.into);
    return isInto && (domainNamed(asked.name) || teamNamed(asked.name)) ? asked : undefined;
  };

  return {
    canAdd,
    canRemove,
    domains,
    emptied,
    find,
    give,
    leadFace,
    merge,
    move,
    note,
    paint,
    read,
    remove,
    rename,
    run,
    setIcon,
  };
});
