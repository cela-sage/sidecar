import type { GitPanel } from "~~/shared/types/git/plan";
import type { GitArmed } from "./arm";

export type ReviewTab = "ledger" | "git";

/** Review's two tabs, and what the keys and the panel do in the git one, whichever part is on view. */
export const $gitView = defineStore(() => {
  const git = $git();
  const arm = $gitArm();
  const list = $gitList();
  const log = $gitLog();
  const trees = $gitTrees();
  const diff = $gitDiff();
  const stage = $gitStage();
  const rollback = $gitRollback();
  const landing = $gitLand();
  const commit = $gitCommit();
  const tab = ref<ReviewTab>("ledger");

  const PANEL_OF: Record<GitArmed["kind"], () => GitPanel | undefined> = {
    blocked: () => git.repo?.commitPush?.panel,
    file: () => rollback.panel,
    held: () => arm.held?.panel,
    hunk: () => rollback.panel,
    land: () => git.repo?.plan?.panel,
    push: () => git.repo?.commitPush?.panel,
  };
  const panel = computed(() => (arm.now ? PANEL_OF[arm.now.kind]() : git.repo?.landing));

  const closePanel = async (): Promise<void> => {
    if (arm.now) arm.drop();
    else await landing.close();
  };

  const undoLast = (): Promise<void> => (git.repo?.landing?.undoKind === "commit" ? commit.undo() : rollback.undo());

  const move = (by: number): void => {
    if (git.chip === "worktrees") return trees.move(by);
    if (list.zone === "commits") return log.move(by);
    return list.zone === "diff" ? diff.moveHunk(by) : list.move(by);
  };

  const goRight = (): void => {
    if (list.zone !== "commits") return diff.enter();
    if (list.files.length) list.zone = "list";
  };

  const goLeft = (): void => {
    list.zone = git.chip === "log" && list.zone === "list" ? "commits" : "list";
  };

  const toggle = (): void => {
    if (list.zone === "diff") return void stage.toggleHunk(diff.hunkAt);
    const row = git.repo?.work.find((one) => one.path === list.current?.path);
    if (row) void stage.toggleFile(row);
  };

  const toggleLines = (): void => {
    if (list.zone === "diff") diff.toggleLines(diff.hunkAt);
  };

  const roll = (): void => {
    if (list.zone === "diff") return void rollback.pressHunk(diff.hunkAt);
    if (list.current && git.chip === "work") rollback.pressRow(list.current);
  };

  return { closePanel, goLeft, goRight, move, panel, roll, tab, toggle, toggleLines, undoLast };
});
