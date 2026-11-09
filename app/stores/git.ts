import type {
  GitChange,
  GitCommit,
  GitDiff,
  GitLanding,
  GitPanel,
  GitRepo,
  GitScope,
  GitView,
} from "~~/shared/types/git";

export type ReviewTab = "ledger" | "git";
export type GitChip = "work" | "against";

export interface GitPick {
  scope: GitScope;
  path: string;
  from?: string;
}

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

export interface GitButton {
  label: string;
  tip: string;
  isOff: boolean;
}

const workGroupsOf = (repo: GitRepo): GitFilesGroup[] =>
  [
    { files: repo.staged, id: "staged" as const, kind: "files" as const, label: "Staged", scope: "staged" as const },
    {
      files: repo.unstaged,
      id: "unstaged" as const,
      kind: "files" as const,
      label: "Unstaged",
      scope: "unstaged" as const,
    },
    {
      files: repo.untracked,
      id: "untracked" as const,
      kind: "files" as const,
      label: "Untracked",
      scope: "untracked" as const,
    },
  ].filter((group) => group.files.length);

const againstGroupsOf = (repo: GitRepo): GitGroup[] => {
  const { against } = repo;
  if (!against?.total) return [];
  return [
    { commits: against.commits, id: "commits", kind: "commits", label: "Commits", total: against.total },
    { files: against.files, id: "against", kind: "files", label: "Files", scope: "against" },
  ];
};

export const $git = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const tab = ref<ReviewTab>("ledger");
  const view = shallowRef<GitView>();
  const chip = ref<GitChip>("work");
  const picked = ref<GitPick>();
  const diff = shallowRef<GitDiff>();
  const isArmed = ref(false);
  const isFetching = ref(false);

  const urlOf = (tail = ""): string | undefined => {
    const key = sc.sessionKey.value;
    return key ? `/api/sessions/${encodeURIComponent(key)}/git${tail}` : undefined;
  };

  const repo = computed(() => (view.value?.kind === "repo" ? view.value : undefined));
  const workCount = computed(() => {
    const here = repo.value;
    return here ? here.staged.length + here.unstaged.length + here.untracked.length : 0;
  });
  const isRunning = computed(() => repo.value?.landing?.phase === "running");

  const groups = computed<GitGroup[]>(() => {
    const here = repo.value;
    if (!here) return [];
    return chip.value === "work" ? workGroupsOf(here) : againstGroupsOf(here);
  });

  const current = computed<GitPick | undefined>(() => {
    const fileGroups = groups.value.filter((group): group is GitFilesGroup => group.kind === "files");
    const pick = picked.value;
    const held = fileGroups.find((group) => group.scope === pick?.scope)?.files.find((one) => one.path === pick?.path);
    if (pick && held) return { from: held.from, path: held.path, scope: pick.scope };
    const [first] = fileGroups;
    const [file] = first?.files ?? [];
    return first && file ? { from: file.from, path: file.path, scope: first.scope } : undefined;
  });

  const currentChange = computed(() =>
    groups.value
      .flatMap((group) => (group.kind === "files" && group.scope === current.value?.scope ? group.files : []))
      .find((one) => one.path === current.value?.path),
  );

  const loadDiff = async (): Promise<void> => {
    const pick = current.value;
    const url = urlOf("/diff");
    if (!pick || !url) {
      diff.value = undefined;
      return;
    }
    const rev = pick.scope === "against" ? repo.value?.against?.mergeBase : undefined;
    const got = await $fetch<GitDiff>(url, {
      query: { from: pick.from, path: pick.path, rev, scope: pick.scope },
    }).catch(() => undefined);
    const isStill = current.value?.path === pick.path && current.value?.scope === pick.scope;
    if (got && isStill && JSON.stringify(got) !== JSON.stringify(diff.value)) diff.value = got;
  };

  const refresh = async (): Promise<void> => {
    const key = sc.sessionKey.value;
    const url = urlOf();
    if (!url) {
      view.value = undefined;
      return;
    }
    const got = await $fetch<GitView>(url).catch(() => undefined);
    if (got && key === sc.sessionKey.value) view.value = got;
    await loadDiff();
  };

  const heard = (key: string): void => {
    if (key === sc.sessionKey.value) void refresh();
  };

  const toastFailure = (error: unknown): void => {
    chrome.toast(failReason(error) ?? "The sidecar could not reach its server.", "destructive");
  };

  const press = async (): Promise<void> => {
    const here = repo.value;
    const url = urlOf("/land");
    if (!here?.plan || here.plan.isOff || isRunning.value || !url) return;
    if (here.plan.armedLabel && !isArmed.value) {
      isArmed.value = true;
      return;
    }
    isArmed.value = false;
    await $fetch<GitLanding>(url, { body: { head: here.sha }, method: "POST" }).catch(toastFailure);
    await refresh();
  };

  const closePanel = async (): Promise<void> => {
    if (isArmed.value) {
      isArmed.value = false;
      return;
    }
    const url = urlOf("/land");
    if (!url || isRunning.value) return;
    await $fetch(url, { method: "DELETE" }).catch(toastFailure);
    await refresh();
  };

  const fetchOrigin = async (): Promise<void> => {
    const url = urlOf("/fetch");
    if (!url || isFetching.value) return;
    isFetching.value = true;
    await $fetch(url, { method: "POST" }).catch(toastFailure);
    isFetching.value = false;
    await refresh();
  };

  const button = computed<GitButton | undefined>(() => {
    const plan = repo.value?.plan;
    if (!plan) return undefined;
    if (isRunning.value) return { isOff: true, label: "Pushing", tip: "" };
    if (plan.isOff) return { isOff: true, label: plan.label, tip: "" };
    if (isArmed.value && plan.armedLabel) {
      return { isOff: false, label: plan.armedLabel, tip: "Press again to push · esc cancels" };
    }
    return { isOff: false, label: plan.label, tip: repo.value?.landing?.retryTip ?? plan.tip };
  });

  const panel = computed<GitPanel | undefined>(() => (isArmed.value ? repo.value?.plan?.panel : repo.value?.landing));

  watch(chip, () => void loadDiff());
  watch(picked, () => void loadDiff());
  watch(
    () => sc.sessionKey.value,
    () => {
      view.value = undefined;
      picked.value = undefined;
      diff.value = undefined;
      isArmed.value = false;
      chip.value = "work";
      void refresh();
    },
    { immediate: true },
  );

  return {
    button,
    chip,
    closePanel,
    current,
    currentChange,
    diff,
    fetchOrigin,
    groups,
    heard,
    isArmed,
    isFetching,
    isRunning,
    panel,
    picked,
    press,
    refresh,
    repo,
    tab,
    view,
    workCount,
  };
});
