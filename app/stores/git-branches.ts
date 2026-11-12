import type { GitBranchList, GitBranchRow, GitCompare, GitPanel } from "~~/shared/types/git";

export type GitBranchField =
  { kind: "new"; from?: string; name: string } | { kind: "rename"; of: string; name: string };

export type GitPopRow =
  | { kind: "action"; id: "update" | "new"; label: string; sub: string; tip: string; isOff: boolean }
  | { kind: "field" }
  | { kind: "head"; text: string }
  | { kind: "line" }
  | { kind: "branch"; row: GitBranchRow };

export interface GitMenuRow {
  label: string;
  tip: string;
  run: () => void;
}

export const $gitBranches = defineStore(() => {
  const sc = useSidecar();
  const isOpen = ref(false);
  const list = shallowRef<GitBranchList>({ local: [], remote: [] });
  const search = ref("");
  const at = ref(0);
  const menuFor = ref<GitBranchRow>();
  const menuAt = ref(0);
  const field = ref<GitBranchField>();
  const compareFrom = ref<string>();
  const compare = shallowRef<GitCompare>();

  const urlOf = (tail: string): string | undefined => {
    const key = sc.sessionKey.value;
    return key ? `/api/sessions/${encodeURIComponent(key)}/git${tail}` : undefined;
  };

  const load = async (): Promise<void> => {
    const url = urlOf("/branches");
    if (!url) return;
    const got = await $fetch<GitBranchList>(url).catch(() => undefined);
    if (got) list.value = got;
  };

  const close = (): void => {
    isOpen.value = false;
    menuFor.value = undefined;
    field.value = undefined;
    compareFrom.value = undefined;
    search.value = "";
  };

  const open = (): void => {
    close();
    isOpen.value = true;
    at.value = 0;
    void load();
  };

  const toggle = (): void => (isOpen.value ? close() : open());

  const newHereSub = (): string => {
    const repo = useGitHost().repo;
    if (!repo) return "";
    return repo.isDetached ? `at ${repo.shortHead}, so a branch holds it` : `at ${repo.shortHead}`;
  };

  const rows = computed<GitPopRow[]>(() => {
    const repo = useGitHost().repo;
    if (!repo) return [];
    const needle = search.value.trim().toLowerCase();
    const shown = (one: GitBranchRow): boolean => !needle || one.name.toLowerCase().includes(needle);
    const place = (one: GitBranchRow): GitPopRow =>
      field.value?.kind === "rename" && field.value.of === one.name ? { kind: "field" } : { kind: "branch", row: one };
    const update: GitPopRow = {
      id: "update",
      isOff: !repo.canUpdate,
      kind: "action",
      label: "Update",
      sub: repo.canUpdate ? `fetch, then fast-forward ${repo.label}` : updateWhy(),
      tip: repo.canUpdate ? "Fetch, then fast-forward · U" : updateWhy(),
    };
    const isNew = field.value?.kind === "new" && !field.value.from;
    const fresh: GitPopRow = isNew
      ? { kind: "field" }
      : {
          id: "new",
          isOff: false,
          kind: "action",
          label: "New branch from here",
          sub: newHereSub(),
          tip: "New branch from here · N",
        };
    const local = list.value.local.filter(shown);
    const remote = list.value.remote.filter(shown);
    return [
      ...(compareFrom.value ? [] : [update, fresh]),
      { kind: "line" },
      ...(local.length ? [{ kind: "head" as const, text: "Local" }, ...local.map(place)] : []),
      ...(remote.length ? [{ kind: "head" as const, text: "Remote · origin" }, ...remote.map(place)] : []),
    ];
  });

  const updateWhy = (): string => {
    const repo = useGitHost().repo;
    if (repo?.isDetached) return "a detached HEAD has nothing to update from";
    return repo?.isDiverged ? "diverged, so it is left alone" : "no upstream to update from";
  };

  const selectable = computed(() => rows.value.filter((one) => one.kind === "action" || one.kind === "branch"));
  const current = computed(() => selectable.value[at.value]);

  const move = (by: number): void => {
    menuFor.value = undefined;
    at.value = Math.min(Math.max(at.value + by, 0), selectable.value.length - 1);
  };

  const post = (tail: string, body?: object): Promise<void> => {
    close();
    return useGitHost().post(tail, body);
  };

  const switchPanel = (name: string): GitPanel => {
    const repo = useGitHost().repo;
    const standing = repo?.standing;
    const reads =
      standing?.count === 1 ? `it reads ${name} from its` : `all ${standing?.count} read ${name} from their`;
    return {
      intro:
        repo?.label === repo?.mainName
          ? `The base checkout moves off ${repo?.mainName}, so the button that lands worktrees stops until it is back.`
          : `The base checkout moves to ${name}.`,
      meta: "no uncommitted changes",
      stand: standing && { people: standing.people, text: `${standing.lead}, so ${reads} next command.` },
      steps: [
        { command: `${repo?.gitPrefix} switch ${name}`, label: "Switch", mark: "todo", sub: "the base checkout" },
      ],
      title: `Switch the base checkout to ${name}`,
    };
  };

  const switchTo = (row: GitBranchRow): void => {
    const git = useGitHost();
    const repo = git.repo;
    if (!repo || row.isCurrent) return close();
    close();
    if (!repo.isBase || repo.work.length || row.holder) return void git.post("/switch", { name: row.name });
    git.arm({
      id: `switch:${row.name}`,
      label: `Switch to ${row.name}? Press again`,
      panel: switchPanel(row.name),
      run: async () => {
        await git.post("/switch", { name: row.name });
        return git.closeArms();
      },
      tip: "Press again to switch · esc cancels",
    });
  };

  const startNew = (from?: string): void => {
    if (!isOpen.value) open();
    menuFor.value = undefined;
    field.value = { from, kind: "new", name: "" };
  };

  const startRename = (of: string): void => {
    menuFor.value = undefined;
    field.value = { kind: "rename", name: of, of };
  };

  const submitField = (): void => {
    const now = field.value;
    const name = now?.name.trim();
    if (!now || !name) return;
    if (now.kind === "new") void post("/branch", { from: now.from, name });
    else void post("/rename", { name: now.of, to: name });
  };

  const openCompare = async (left: string, right: string): Promise<void> => {
    const git = useGitHost();
    const url = urlOf("/compare");
    close();
    if (!url) return;
    const got = await $fetch<GitCompare>(url, { query: { left, right } }).catch(git.toastFailure);
    if (!got) return;
    compare.value = got;
    git.chip = "compare";
  };

  const closeCompare = (): void => {
    const git = useGitHost();
    compare.value = undefined;
    if (git.chip === "compare") git.chip = "work";
  };

  const pickRow = (row: GitBranchRow): void => {
    if (compareFrom.value) return void openCompare(row.name, compareFrom.value);
    switchTo(row);
  };

  const menu = computed<GitMenuRow[]>(() => {
    const row = menuFor.value;
    const repo = useGitHost().repo;
    if (!row || !repo) return [];
    const others = repo.isDetached || row.isCurrent ? [] : [{ left: repo.label, label: `Compare with ${repo.label}` }];
    return [
      ...(row.isCurrent ? [] : [{ label: `Switch to ${row.name}`, run: () => switchTo(row), tip: "Switch · ↵" }]),
      { label: `New branch from ${row.name}`, run: () => startNew(row.name), tip: "" },
      ...others.map(({ label, left }) => ({
        label,
        run: () => void openCompare(left, row.name),
        tip: "Commits and files on both sides",
      })),
      {
        label: "Compare with…",
        run: () => {
          menuFor.value = undefined;
          compareFrom.value = row.name;
          at.value = 0;
        },
        tip: "Pick the other branch",
      },
      ...(row.isRemote
        ? []
        : [{ label: "Rename", run: () => startRename(row.name), tip: "Renames the local branch only" }]),
    ];
  });

  const update = (): Promise<void> => post("/update");

  const openMenu = (row: GitBranchRow): void => {
    menuFor.value = row;
    menuAt.value = 0;
  };

  const enter = (): void => {
    if (field.value) return submitField();
    if (menuFor.value) return menu.value[menuAt.value]?.run();
    const row = current.value;
    if (row?.kind === "branch") return pickRow(row.row);
    if (row?.kind !== "action" || row.isOff) return;
    if (row.id === "update") void update();
    else startNew();
  };

  const right = (): void => {
    const row = current.value;
    if (row?.kind === "branch" && !field.value && !compareFrom.value) openMenu(row.row);
  };

  const back = (): void => {
    if (menuFor.value) menuFor.value = undefined;
    else if (field.value) field.value = undefined;
    else if (compareFrom.value) compareFrom.value = undefined;
    else close();
  };

  const moveMenu = (by: number): void => {
    menuAt.value = Math.min(Math.max(menuAt.value + by, 0), menu.value.length - 1);
  };

  watch(
    () => sc.sessionKey.value,
    () => {
      close();
      compare.value = undefined;
    },
  );

  return {
    at,
    back,
    close,
    closeCompare,
    compare,
    compareFrom,
    current,
    enter,
    field,
    isOpen,
    load,
    list,
    menu,
    menuAt,
    menuFor,
    move,
    moveMenu,
    open,
    openCompare,
    openMenu,
    pickRow,
    right,
    rows,
    search,
    selectable,
    startNew,
    submitField,
    switchTo,
    toggle,
    update,
  };
});
