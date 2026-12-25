import type { GitStage } from "~~/shared/api/git";
import type { GitBox, GitChange, GitTurnFile, GitTurnGroup, GitWorkChange } from "~~/shared/types/git/change";
import type { GitDiffRow } from "~/utils/git";

/** What goes into the next commit: a file, a hunk, a line, or all that one turn changed. */
export const $gitStage = defineStore(() => {
  const sidecar = $sidecar();
  const git = $git();
  const list = $gitList();
  const diff = $gitDiff();
  const isByTurn = ref(false);
  const { data: turns, refresh: readTurns } = useApi(
    () => (sidecar.sessionKey ? api.git.turns(sidecar.sessionKey) : undefined),
    { default: () => [], immediate: false },
  );
  const { run: send } = useAction(api.git.stage);

  const onlyTurn = computed(() => {
    const [first, ...rest] = isByTurn.value ? turns.value.filter((one) => one.box !== "off") : [];
    return rest.length ? undefined : first?.turn || undefined;
  });

  const loadTurns = async (): Promise<void> => {
    if (isByTurn.value) await readTurns();
  };

  const setByTurn = (isOn: boolean): void => {
    isByTurn.value = isOn;
    void loadTurns();
  };

  const set = (body: GitStage): Promise<void> => git.act((key) => send(key, body));

  const setRows = async (rows: GitDiffRow[], isOn: boolean): Promise<void> => {
    const here = list.current;
    const stamp = diff.pick?.stamp;
    if (here && stamp) await set({ from: here.from, isOn, path: here.path, rows: GitPicks.linesOf(rows), stamp });
  };

  const toggleFiles = (rows: GitChange[], box: GitBox): Promise<void> =>
    set({ isOn: box !== "on", paths: rows.flatMap((one) => (one.from ? [one.path, one.from] : [one.path])) });

  const toggleFile = (row: GitWorkChange): Promise<void> => toggleFiles([row], row.box);

  const toggleAll = async (): Promise<void> => {
    const rows = git.repo?.work ?? [];
    if (rows.length) await toggleFiles(rows, GitBoxes.ofAll(rows));
  };

  const toggleTurn = (group: GitTurnGroup, file?: GitTurnFile): Promise<void> =>
    set({ isOn: (file?.box ?? group.box) !== "on", path: file?.path, turn: group.turn });

  const toggleHunk = async (change: number): Promise<void> => {
    const hunk = diff.file?.changes[change];
    if (!hunk || !diff.pick) return;
    const rows = GitPicks.rowsOf(hunk);
    await setRows(rows, GitPicks.stateOf(rows, diff.pick.staged) !== "on");
  };

  const toggleRow = async (change: number, index: number): Promise<void> => {
    const hunk = diff.file?.changes[change];
    const row = hunk && GitPicks.rowsOf(hunk)[index];
    if (row && diff.pick) await setRows([row], !GitPicks.isRowOn(row, diff.pick.staged));
  };

  git.onRead(loadTurns);

  return {
    isByTurn,
    onlyTurn,
    setByTurn,
    toggleAll,
    toggleFile,
    toggleFiles,
    toggleHunk,
    toggleRow,
    toggleTurn,
    turns,
  };
});
