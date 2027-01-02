import type { CodeBranch, CodeChange, CodeFile, CodeLineAt, CodeLogRow, CodeRef } from "~~/shared/types/code";
import type { CodePick, CodeVersion } from "~/types/code";
import { $branches } from "./branches.ts";
import { $log } from "./log.ts";
import { $place } from "./place.ts";
import { $tabs } from "./tabs.ts";

export const $picked = defineStore(() => {
  const place = $place();
  const branches = $branches();
  const log = $log();
  const tabs = $tabs();
  const { busy } = $conversation();
  const asked = ref<CodePick>();
  const takes = ref(0);

  const treeOf = (path: string): CodeBranch | undefined => branches.all.find((one) => one.tree?.path === path);

  const isThere = (one: CodePick): boolean => one.kind !== "work" || !!treeOf(one.tree)?.tree?.changes.length;

  const first = computed((): CodePick | undefined => {
    if (!branches.isAll && !branches.picked) return undefined;
    const one = branches.isAll ? branches.all.find(branches.isOpened) : branches.picked;
    const work: CodePick | undefined = one?.tree?.changes.length ? { kind: "work", tree: one.tree.path } : undefined;
    const isWhole = !!one?.commits || (!!one && !branches.isOpened(one));
    const whole: CodePick | undefined = isWhole && !branches.isAll ? { kind: "branch" } : undefined;
    const [top] = log.rows;
    return (one?.isMain ? (work ?? whole) : (whole ?? work)) ?? (top && { kind: "commit", sha: top.sha });
  });

  const pick = computed(() => (asked.value && isThere(asked.value) ? asked.value : first.value));
  const work = computed(() => (pick.value?.kind === "work" ? treeOf(pick.value.tree) : undefined));
  const isWriting = computed(() => {
    const { agent } = work.value ?? {};
    return !!work.value && !(agent && busy.keys[agent.key]?.doing);
  });
  const commit = computed(() => (pick.value?.kind === "commit" ? log.rowOf(pick.value.sha) : undefined));

  const { data: change, refresh } = useApi(
    (): Promise<CodeChange> | undefined => {
      const one = pick.value;
      if (!one || !place.isShown) return undefined;
      if (one.kind === "work") return api.git.change({ key: place.key, tree: one.tree });
      const at = { key: place.key, tree: place.folder };
      if (one.kind === "commit") return api.git.change(at, { to: one.sha });
      const { fork: rev, sha: to } = branches.picked ?? {};
      return rev ? api.git.change(at, { rev, to }) : undefined;
    },
    { immediate: false },
  );
  const files = computed(() => CodeFiles.inOrder(change.value?.files ?? []));

  const versionOf = (): CodeVersion => {
    const one = pick.value;
    if (one?.kind === "work") return { kind: "work", tree: one.tree };
    const { rev, to } = change.value ?? {};
    if (one?.kind === "commit" && rev && to) return { kind: "commit", rev, to };
    const { fork, name, sha } = branches.picked ?? {};
    if (!name || !sha) return { kind: "disk" };
    return fork && !branches.named(name) ? { kind: "commit", rev: fork, to: sha } : { kind: "branch", name };
  };

  const agent = computed(() => (commit.value ? commit.value.maker : (work.value ?? branches.picked)?.agent));

  const openFile = ({ from, path }: CodeFile, isLoose = true): void => {
    const { at } = pick.value?.kind === "commit" ? pick.value : {};
    const line = at?.path === path ? at.line : undefined;
    tabs.open({ isLoose, path, version: versionOf(), ...filled({ agent: agent.value, from, line }) });
    if (!place.isOpen) place.open();
  };

  const step = (by: 1 | -1): void => {
    const at = files.value.findIndex((one) => one.path === tabs.current?.path);
    const next = files.value.at((at + by + files.value.length) % files.value.length);
    if (next) openFile(next);
  };

  // The file that is open stays open at the version just picked, so one file can be followed from commit to commit.
  const openFirst = (): void => {
    const { at } = pick.value?.kind === "commit" ? pick.value : {};
    const path = at?.path ?? tabs.current?.path;
    const next = files.value.find((one) => one.path === path) ?? files.value[0];
    if (place.isOpen && next) openFile(next);
  };

  const take = (next?: CodePick): void => {
    asked.value = next;
    takes.value += 1;
  };

  const openCommit = (row: CodeLogRow, at: CodeLineAt): void => {
    log.know(row);
    $dock().turnTo("git");
    take({ at, kind: "commit", sha: row.sha });
  };

  const takeRef = (ref?: CodeRef): void => {
    branches.pick(ref);
    take();
  };

  const takeIn = (folder: string, { name }: CodeBranch): void => {
    place.pick(folder, { kind: "local", name });
    take();
  };

  const stamp = computed(() => {
    const { picked } = branches;
    return JSON.stringify([place.folder, pick.value, pick.value?.kind === "branch" && [picked?.fork, picked?.sha]]);
  });

  watch(
    [stamp, takes, () => place.isShown],
    async ([now, count], [, before]) => {
      const got = await refresh();
      if (got && now === stamp.value && (count !== before || !tabs.current)) openFirst();
    },
    { immediate: true },
  );
  watch(
    () => work.value?.tree,
    () => work.value && void refresh(),
  );
  watch(
    () => place.folder,
    () => (asked.value = undefined),
  );

  return { change, commit, files, isWriting, openCommit, openFile, pick, step, take, takeRef, takeIn, work };
});
