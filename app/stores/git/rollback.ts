import type { GitChange } from "~~/shared/types/git/change";
import type { GitPanel, GitStep } from "~~/shared/types/git/plan";
import { $arm } from "./arm.ts";
import { $diff } from "./diff.ts";
import { $list } from "./list.ts";
import { $tab } from "./tab.ts";

const KEPT = "Sidecar keeps the text, so Undo brings it back.";

const todo = (step: Omit<GitStep, "mark">): GitStep => ({ ...step, mark: "todo" });

/** Taking a file or one of its hunks back to what HEAD has, on a second press. */
export const $rollback = defineStore(() => {
  const tab = $tab();
  const arm = $arm();
  const list = $list();
  const diff = $diff();
  const { run: send } = useAction(api.git.rollback);
  const { run: sendUndo } = useAction(api.git.undo);

  const isFileArmed = computed(() => arm.isOn("file"));

  const hunkPanel = (path: string, change: number): GitPanel => {
    const hunk = diff.file?.changes[change];
    const others = (diff.file?.changes.length ?? 1) - 1;
    const where = hunk ? GitPicks.whereOf(hunk) : { place: "", subject: "" };
    return {
      intro: `${where.subject} back to what HEAD has, and ${others === 1 ? "the other hunk stays" : `the other ${others} hunks stay`} as they are. ${KEPT}`,
      meta: where.place,
      steps: [todo({ command: diff.pick?.hunkCommand ?? "", label: "Reverse the hunk", sub: "this hunk only" })],
      title: `Roll back 1 hunk of ${path}`,
    };
  };

  const filePanel = ({ kind, path }: GitChange): GitPanel => {
    const command = diff.view?.restoreCommand ?? "";
    if (kind === "U") {
      return {
        intro: `It has no version in HEAD to go back to, so rolling it back deletes it. ${KEPT}`,
        meta: "git has never seen it",
        steps: [todo({ command, label: "Delete the file", sub: "untracked" })],
        title: `Delete ${path}`,
      };
    }
    const counts = diff.file && Lines.counts(diff.file.changes);
    return {
      intro: `${counts ? `${counts.added} added and ${counts.removed} removed lines go` : "Its changes go"} from the working tree, and what is staged in this file goes with them. ${KEPT}`,
      meta: `back to HEAD at ${tab.repo?.shortHead ?? ""}`,
      steps: [todo({ command, label: "Go back to HEAD", sub: "the whole file" })],
      title: `Roll back ${path}`,
    };
  };

  const panel = computed<GitPanel | undefined>(() => {
    if (!list.current) return undefined;
    if (arm.now?.kind === "hunk") return hunkPanel(list.current.path, arm.now.change);
    return isFileArmed.value ? filePanel(list.current) : undefined;
  });

  const pressFile = async (): Promise<void> => {
    if (!isFileArmed.value) return arm.set({ kind: "file" });
    arm.drop();
    const here = list.current;
    if (here) await tab.act((key) => send(key, { from: here.from, path: here.path }));
  };

  const pressHunk = async (change: number): Promise<void> => {
    if (!arm.isOnHunk(change)) return arm.set({ change, kind: "hunk" });
    arm.drop();
    const here = list.current;
    const stamp = diff.pick?.stamp;
    if (here && stamp) {
      await tab.act((key) => send(key, { from: here.from, hunk: { change, stamp }, path: here.path }));
    }
  };

  const pressRow = ({ path }: GitChange): void => {
    if (list.current?.path === path) return void pressFile();
    list.pick(path, "work");
    arm.set({ kind: "file" });
  };

  const undo = (): Promise<void> => tab.act(sendUndo);

  return { isFileArmed, panel, pressFile, pressHunk, pressRow, undo };
});
