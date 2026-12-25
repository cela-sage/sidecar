import { errorText } from "~~/lib/text";
import type { ConversationVersions, RestoreResult } from "~~/shared/types/version";
import type { RestorePlan, Turn, TurnFile } from "~/utils/conversation/turn/list";

export type RestoreNotice =
  | { kind: "restored"; was?: number }
  | { kind: "undone" }
  | { kind: "conflict"; turn: number }
  | { kind: "failed"; reason: string };

export interface RestoreOptions {
  picked: ComputedRef<Turn | undefined>;
  versions: ComputedRef<ConversationVersions | undefined>;
}

export interface Restore {
  /** What the last restore of a file came to, by its path, until the reader moves to another turn. */
  notices: Ref<Partial<Record<string, RestoreNotice>>>;
  planOf: (file: TurnFile) => RestorePlan;
  restore: (file: TurnFile, force?: boolean) => Promise<void>;
  /** The path being put back now. */
  restoring: Ref<string | undefined>;
  undo: (file: TurnFile) => Promise<void>;
}

const noticeOf = (done: RestoreResult): RestoreNotice => {
  if (done.restored) return { kind: "restored", was: done.was };
  if (done.forceable) return { kind: "conflict", turn: done.turn };
  return { kind: "failed", reason: done.reason || "no reason was given" };
};

/** Puts a file back the way it was before the picked turn, and takes that back. */
export const useRestore = ({ picked, versions }: RestoreOptions): Restore => {
  const sidecar = $sidecar();
  const { run: ask } = useAction(api.version.restore);
  const notices = ref<Partial<Record<string, RestoreNotice>>>({});
  const restoring = ref<string>();

  // A call that never reached the store proves nothing about disk, so force would not help.
  const send = async (path: string, to: { force?: boolean; turn: number }): Promise<RestoreNotice> => {
    restoring.value = path;
    const done = await ask(sidecar.sessionKey ?? "", { ...to, path }).catch((error: unknown) => ({
      path,
      turn: to.turn,
      restored: false,
      forceable: false,
      reason: errorText(error, "the restore call failed"),
    }));
    restoring.value = undefined;
    return noticeOf(done);
  };

  const say = (path: string, notice: RestoreNotice): void => {
    notices.value = { ...notices.value, [path]: notice };
  };

  // A second Restore finds disk already on the before-state, so only the first knows where Undo goes.
  const restore = async ({ path }: TurnFile, force?: boolean): Promise<void> => {
    if (!picked.value) return;
    const prior = notices.value[path];
    const turn = force && prior?.kind === "conflict" ? prior.turn : picked.value.turn - 1;
    const notice = await send(path, { force, turn });
    say(path, notice.kind === "restored" && prior?.kind === "restored" ? prior : notice);
  };

  const undo = async ({ path }: TurnFile): Promise<void> => {
    const prior = notices.value[path];
    if (prior?.kind !== "restored" || typeof prior.was !== "number") return;
    const notice = await send(path, { turn: prior.was });
    say(path, notice.kind === "restored" ? { kind: "undone" } : notice);
  };

  const planOf = (file: TurnFile): RestorePlan =>
    picked.value
      ? Turns.restoreOf({ turn: picked.value, file, versions: versions.value })
      : { isEnabled: false, tip: "" };

  watch([() => sidecar.sessionKey, () => picked.value?.turn], () => (notices.value = {}));

  return { notices, planOf, restore, restoring, undo };
};
