import type { GitPanel } from "~~/shared/types/git/plan";
import type { GitArmed } from "./arm";
import { $arm } from "./arm.ts";
import { $commit } from "./commit.ts";
import { $diff } from "./diff.ts";
import { $land } from "./land.ts";
import { $list } from "./list.ts";
import { $log } from "./log.ts";
import { $rollback } from "./rollback.ts";
import { $stage } from "./stage.ts";
import { $tab } from "./tab.ts";
import { $trees } from "./trees.ts";

export type ReviewTab = "ledger" | "git";

/** Review's two tabs, and what the keys and the panel do in the git one, whichever part is on view. */
export const $view = defineStore(() => {
  const tab = $tab();
  const arm = $arm();
  const list = $list();
  const log = $log();
  const trees = $trees();
  const diff = $diff();
  const stage = $stage();
  const rollback = $rollback();
  const land = $land();
  const commit = $commit();
  const shown = ref<ReviewTab>("ledger");

  const PANEL_OF: Record<GitArmed["kind"], () => GitPanel | undefined> = {
    blocked: () => tab.repo?.commitPush?.panel,
    file: () => rollback.panel,
    held: () => arm.held?.panel,
    hunk: () => rollback.panel,
    land: () => tab.repo?.plan?.panel,
    push: () => tab.repo?.commitPush?.panel,
  };
  const panel = computed(() => (arm.now ? PANEL_OF[arm.now.kind]() : tab.repo?.landing));

  const closePanel = async (): Promise<void> => {
    if (arm.now) arm.drop();
    else await land.close();
  };

  const undoLast = (): Promise<void> => (tab.repo?.landing?.undoKind === "commit" ? commit.undo() : rollback.undo());

  const move = (by: number): void => {
    if (tab.chip === "worktrees") return trees.move(by);
    if (list.zone === "commits") return log.move(by);
    return list.zone === "diff" ? diff.moveHunk(by) : list.move(by);
  };

  const goRight = (): void => {
    if (list.zone !== "commits") return diff.enter();
    if (list.files.length) list.zone = "list";
  };

  const goLeft = (): void => {
    list.zone = tab.chip === "log" && list.zone === "list" ? "commits" : "list";
  };

  const toggle = (): void => {
    if (list.zone === "diff") return void stage.toggleHunk(diff.hunkAt);
    const row = tab.repo?.work.find((one) => one.path === list.current?.path);
    if (row) void stage.toggleFile(row);
  };

  const toggleLines = (): void => {
    if (list.zone === "diff") diff.toggleLines(diff.hunkAt);
  };

  const roll = (): void => {
    if (list.zone === "diff") return void rollback.pressHunk(diff.hunkAt);
    if (list.current && tab.chip === "work") rollback.pressRow(list.current);
  };

  return { closePanel, goLeft, goRight, move, panel, roll, tab: shown, toggle, toggleLines, undoLast };
});
