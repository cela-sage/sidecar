import { clamp } from "es-toolkit";
import type { GitChange, GitScope } from "~~/shared/types/git/change";
import type { GitCommit } from "~~/shared/types/git/log";

export type GitZone = "commits" | "list" | "diff";

export interface GitFilesGroup {
  kind: "files";
  id: GitScope;
  label: string;
  scope: GitScope;
  files: GitChange[];
}

export interface GitCommitsGroup {
  kind: "commits";
  id: "commits";
  label: string;
  total: number;
  commits: GitCommit[];
}

export type GitGroup = GitFilesGroup | GitCommitsGroup;

export interface GitPick {
  scope: GitScope;
  path: string;
}

export interface GitRevs {
  rev?: string;
  to?: string;
}

/** The files on view, and the one that is picked. */
export const $gitList = defineStore(() => {
  const sidecar = $sidecar();
  const git = $git();
  const log = $gitLog();
  const branches = $gitBranches();
  const arm = $gitArm();
  const picked = shallowRef<GitPick>();
  const zone = ref<GitZone>("list");

  const groups = computed<GitGroup[]>(() => {
    if (git.chip === "log") {
      const files = log.card?.files;
      return files ? [{ files, id: "against", kind: "files", label: "Files", scope: "against" }] : [];
    }
    const against = git.chip === "compare" ? branches.compare : git.repo?.against;
    if ((git.chip !== "against" && git.chip !== "compare") || !against?.total) return [];
    return [
      { commits: against.commits, id: "commits", kind: "commits", label: "Commits", total: against.total },
      { files: against.files, id: "against", kind: "files", label: "Files", scope: "against" },
    ];
  });

  const files = computed<GitChange[]>(() => {
    if (git.chip === "work") return git.repo?.work ?? [];
    return groups.value.find((one): one is GitFilesGroup => one.kind === "files")?.files ?? [];
  });

  const scope = computed<GitScope>(() => (git.chip === "work" ? "work" : "against"));

  const current = computed<(GitChange & GitPick) | undefined>(() => {
    const path = picked.value?.scope === scope.value ? picked.value.path : undefined;
    const row = files.value.find((one) => one.path === path) ?? files.value[0];
    return row && { ...row, scope: scope.value };
  });

  const revs = computed<GitRevs>(() => {
    if (git.chip === "log") return { rev: log.card?.parent, to: log.card?.sha };
    if (git.chip === "compare") return { rev: branches.compare?.mergeBase, to: branches.compare?.rightSha };
    return git.chip === "against" ? { rev: git.repo?.against?.mergeBase } : {};
  });

  const ordered = computed<GitChange[]>(() => {
    const root = git.repo?.root ?? "";
    const byPath = new Map(files.value.map((one) => [`${root}/${one.path}`, one]));
    const tree = Tree.fromPaths([...byPath.keys()]);
    const under = (dir: string): GitChange[] =>
      (tree?.children.get(dir) ?? []).flatMap((entry) =>
        entry.kind === "dir" ? under(entry.path) : (byPath.get(entry.path) ?? []),
      );
    return tree ? under(tree.root) : [];
  });

  const pick = (path: string, at: GitScope): void => {
    arm.drop();
    zone.value = "list";
    picked.value = { path, scope: at };
  };

  const move = (by: number): void => {
    const at = ordered.value.findIndex((one) => one.path === current.value?.path);
    const row = ordered.value[clamp(at + by, 0, ordered.value.length - 1)];
    if (row) pick(row.path, scope.value);
  };

  watch(
    () => git.chip,
    (next) => {
      arm.drop();
      zone.value = next === "log" ? "commits" : "list";
    },
  );
  watch(
    () => sidecar.sessionKey,
    () => {
      picked.value = undefined;
    },
  );

  return { current, files, groups, move, pick, picked, revs, zone };
});
