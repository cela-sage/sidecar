import { maxBy } from "es-toolkit";
import type { CodeBlameAsk } from "~~/shared/api/code";
import type { GitAt, GitDiffAsk } from "~~/shared/api/git";
import type { CodeSpot } from "~~/shared/types/code";
import type { GitChange } from "~~/shared/types/git/change";
import type { CodeStep, CodeTab, CodeVersion } from "~/types/code";
import { $branches } from "./branches.ts";
import { $place } from "./place.ts";

/** `tree` is the checkout that has this version of the file, which an old commit is in none of. */
interface Shown {
  blame: CodeBlameAsk;
  path: string;
  tree?: string;
}

export interface CodeSpotIn extends CodeSpot {
  tree: string;
}

export interface CodeShownDiff extends Shown {
  kind: "diff";
  ask: GitDiffAsk;
  at: GitAt;
  isOpened: boolean;
  line?: number;
}

export type CodeShown = CodeShownDiff | (Shown & { kind: "file" });

export const $tabs = defineStore(() => {
  const place = $place();
  const branches = $branches();
  const landing = shallowRef<CodeSpot>();
  const trail = shallowRef<CodeStep[]>([]);

  const all = computed(() => place.left.tabs);
  const current = computed(() => all.value.find((one) => one.path === place.left.tab) ?? all.value.at(-1));

  const diffOf = (
    { from, line, path }: CodeTab,
    { rev, to, tree }: { rev?: string; to?: string; tree?: string },
  ): CodeShown => {
    const root = branches.opened.root;
    const work = rev ? undefined : tree;
    return {
      ...filled({ line, tree }),
      ask: { path, ...filled({ from, rev, to }), scope: work ? "work" : "against" },
      at: { key: place.key, tree: work ?? place.folder },
      blame: { path, tree: work ?? place.folder, ...filled({ rev: to }) },
      isOpened: !!work && work === branches.opened.path,
      kind: "diff",
      path: `${root}/${path}`,
    };
  };

  const onDisk = ({ path }: CodeTab): CodeShown => ({
    blame: { path, tree: branches.opened.path },
    kind: "file",
    path: `${branches.opened.root}/${path}`,
    tree: branches.opened.path,
  });

  const changeIn = (tree: string, path: string): GitChange | undefined =>
    branches.all.find((one) => one.tree?.path === tree)?.tree?.changes.find((one) => one.path === path);

  const workOf = (tab: CodeTab, tree: string): CodeShown => {
    const change = changeIn(tree, tab.path);
    const isNewHere = change?.kind === "U" && tree === branches.opened.path;
    return change && !isNewHere ? diffOf(tab, { tree }) : onDisk(tab);
  };

  const branchOf = (tab: CodeTab, name: string): CodeShown => {
    const { fork: rev, sha: to, tree } = branches.named(name) ?? {};
    return rev ? diffOf(tab, { rev, to, tree: tree?.path }) : onDisk(tab);
  };

  const shownOf = (tab: CodeTab): CodeShown => {
    const { version } = tab;
    if (version.kind === "work") return workOf(tab, version.tree);
    if (version.kind === "branch") return branchOf(tab, version.name);
    return version.kind === "commit" ? diffOf(tab, { rev: version.rev, to: version.to }) : onDisk(tab);
  };

  const shown = computed(() => current.value && shownOf(current.value));

  const set = (tabs: CodeTab[], tab?: string): void => place.keep({ tab, tabs });

  const open = (tab: CodeTab): void => {
    const held = all.value.find((one) => one.path === tab.path);
    const replaced = held ?? (tab.isLoose ? all.value.find((one) => one.isLoose) : undefined);
    const next = { ...tab, ...(held && !held.isLoose ? { isLoose: false } : {}) };
    set(replaced ? all.value.map((one) => (one === replaced ? next : one)) : [...all.value, next], tab.path);
  };

  const versionIn = (tree: string, path: string): CodeVersion => {
    if (changeIn(tree, path)) return { kind: "work", tree };
    const name = branches.all.find((one) => one.tree?.path === tree)?.name;
    return name && tree !== branches.opened.path ? { kind: "branch", name } : { kind: "disk" };
  };

  /** Opens a file by its full path, as it is in the checkout that holds it. */
  const openAt = (at: string, lines?: [number, number]): boolean => {
    const holders = branches.all.filter(({ tree }) => tree && at.startsWith(`${tree.root}/`));
    const { agent, tree } = maxBy(holders, (one) => one.tree?.root.length ?? 0) ?? {};
    if (!tree) return false;
    const path = at.slice(tree.root.length + 1);
    const tab = { isLoose: true, path, version: versionIn(tree.path, path), ...filled({ agent }) };
    if (lines) land(tab, { column: 1, line: lines[0], path });
    else open(tab);
    if (lines && shown.value?.kind === "file") $picks().lines = { lines, path: shown.value.path };
    return true;
  };

  const land = (tab: CodeTab, { column, line, path }: CodeSpot): void => {
    open({ ...tab, line });
    landing.value = { column, line, path };
  };

  /** To another place in the same checkout, from the line the caret is on. */
  const goTo = ({ tree, ...to }: CodeSpotIn, { column, line }: Omit<CodeSpot, "path">): void => {
    const { agent, path } = current.value ?? {};
    if (!current.value || !path) return;
    trail.value = [...trail.value, { column, line, tab: current.value, to: to.path }];
    const isHere = path === to.path;
    land(
      isHere
        ? current.value
        : { isLoose: true, path: to.path, version: versionIn(tree, to.path), ...filled({ agent }) },
      to,
    );
  };

  /** True where the open file was reached from another place, which it then goes back to. */
  const back = (): boolean => {
    const last = trail.value.at(-1);
    const isFrom = !!last && last.to === current.value?.path;
    trail.value = isFrom ? trail.value.slice(0, -1) : [];
    if (isFrom) land(last.tab, { column: last.column, line: last.line, path: last.tab.path });
    return isFrom;
  };

  const arrive = (path: string): CodeSpot | undefined => {
    const spot = landing.value;
    if (spot?.path !== path) return undefined;
    landing.value = undefined;
    return spot;
  };

  const fix = (path: string): void =>
    set(
      all.value.map((one) => (one.path === path ? { ...one, isLoose: false } : one)),
      place.left.tab,
    );

  const show = (path: string): void => place.keep({ tab: path });

  const close = (path: string): void => {
    const at = all.value.findIndex((one) => one.path === path);
    const rest = all.value.filter((one) => one.path !== path);
    const next = current.value?.path === path ? rest[Math.max(0, at - 1)]?.path : current.value?.path;
    set(rest, next);
  };

  return { all, arrive, back, close, current, fix, goTo, landing, open, openAt, show, shown };
});
