import type { CodeBlameAsk } from "~~/shared/api/code";
import type { GitAt, GitDiffAsk } from "~~/shared/api/git";
import type { CodeTab } from "~/types/code";
import { $branches } from "./branches.ts";
import { $place } from "./place.ts";

interface Shown {
  blame: CodeBlameAsk;
  path: string;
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

  const all = computed(() => place.left.tabs);
  const current = computed(() => all.value.find((one) => one.path === place.left.tab) ?? all.value.at(-1));

  const diffOf = (
    { from, line, path }: CodeTab,
    { rev, to, tree }: { rev?: string; to?: string; tree?: string },
  ): CodeShown => {
    const root = branches.opened.root;
    return {
      ...filled({ line }),
      ask: { path, ...filled({ from, rev, to }), scope: tree ? "work" : "against" },
      at: { key: place.key, tree: tree ?? place.folder },
      blame: { path, tree: tree ?? place.folder, ...filled({ rev: to }) },
      isOpened: !!tree && tree === branches.opened.path,
      kind: "diff",
      path: `${root}/${path}`,
    };
  };

  const onDisk = ({ path }: CodeTab): CodeShown => ({
    blame: { path, tree: branches.opened.path },
    kind: "file",
    path: `${branches.opened.root}/${path}`,
  });

  const workOf = (tab: CodeTab, tree: string): CodeShown => {
    const held = branches.all.find((one) => one.tree?.path === tree)?.tree;
    const change = held?.changes.find((one) => one.path === tab.path);
    const isNewHere = change?.kind === "U" && tree === branches.opened.path;
    return change && !isNewHere ? diffOf(tab, { tree }) : onDisk(tab);
  };

  const branchOf = (tab: CodeTab, name: string): CodeShown => {
    const { fork: rev, sha: to } = branches.named(name) ?? {};
    return rev ? diffOf(tab, { rev, to }) : onDisk(tab);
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

  return { all, close, current, fix, open, show, shown };
});
