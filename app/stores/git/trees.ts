import { clamp } from "es-toolkit";
import type { GitLanding, GitTreeDetail, GitTreeRow } from "~~/shared/types/git";

export const $gitTrees = defineStore(() => {
  const sc = useSidecar();
  const rows = shallowRef<GitTreeRow[]>([]);
  const selected = ref<string>();
  const detail = shallowRef<GitTreeDetail>();

  const urlOf = (tail: string): string | undefined => {
    const key = sc.sessionKey.value;
    return key ? `/api/sessions/${encodeURIComponent(key)}/git${tail}` : undefined;
  };

  const loadDetail = async (path: string): Promise<void> => {
    const url = urlOf("/worktree");
    if (!url) return;
    const got = await $fetch<GitTreeDetail>(url, { query: { path } }).catch(() => undefined);
    if (got && selected.value === path) detail.value = got;
  };

  const pick = (path: string): void => {
    selected.value = path;
    void loadDetail(path);
  };

  const load = async (): Promise<void> => {
    const url = urlOf("/worktrees");
    if (!url) return;
    const got = await $fetch<GitTreeRow[]>(url).catch(() => undefined);
    if (!got) return;
    rows.value = got;
    const held = got.find((one) => one.path === selected.value) ?? got.find((one) => one.isHere) ?? got[0];
    if (held) pick(held.path);
  };

  const move = (by: number): void => {
    const at = rows.value.findIndex((one) => one.path === selected.value);
    const row = rows.value[clamp(at + by, 0, rows.value.length - 1)];
    if (row) pick(row.path);
  };

  const remove = async (path: string): Promise<void> => {
    const git = useGitHost();
    const url = urlOf("/worktree");
    git.closeArms();
    if (url) await git.tried($fetch<GitLanding>(url, { body: { path }, method: "DELETE" }));
    await git.refresh();
    await load();
  };

  const press = (row: GitTreeRow): void => {
    const git = useGitHost();
    const { path, removal } = row;
    if (!removal) return;
    pick(path);
    if (!removal.panel) return void remove(path);
    if (git.held?.id === path) return void remove(path);
    git.arm({ id: path, panel: removal.panel, run: () => remove(path) });
  };

  watch(
    () => sc.sessionKey.value,
    () => {
      rows.value = [];
      selected.value = undefined;
      detail.value = undefined;
    },
  );

  return { detail, load, move, pick, press, rows, selected };
});
