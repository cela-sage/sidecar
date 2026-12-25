import { clamp } from "es-toolkit";
import type { GitTreeRow } from "~~/shared/types/git";

export const $gitTrees = defineStore(() => {
  const sidecar = $sidecar();
  const selected = ref<string>();
  const {
    clear,
    data: rows,
    refresh: readRows,
  } = useApi(() => (sidecar.sessionKey ? api.git.worktrees(sidecar.sessionKey) : undefined), {
    default: () => [],
    immediate: false,
  });
  const { data: detail, refresh: readDetail } = useApi(
    () => (sidecar.sessionKey && selected.value ? api.git.worktree(sidecar.sessionKey, selected.value) : undefined),
    { immediate: false, watch: selected },
  );
  const { run: removeWorktree } = useAction(api.git.removeWorktree);

  const pick = (path: string): void => {
    if (selected.value === path) void readDetail();
    else selected.value = path;
  };

  const load = async (): Promise<void> => {
    const got = await readRows();
    if (!got) return;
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
    git.closeArms();
    await git.act((key) => removeWorktree(key, path));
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
    () => sidecar.sessionKey,
    () => {
      clear();
      selected.value = undefined;
    },
  );

  return { detail, load, move, pick, press, rows, selected };
});
