import { limitAsync } from "es-toolkit";
import type { DiffState } from "~/utils/diff";
import type { TurnFile } from "~/utils/conversation/turn/list";
import type { FileVersions } from "~~/shared/types/version";
import type { RestoreOptions } from "./restore";

export type FileBody = DiffState | { kind: "reading" } | { kind: "pending" };

interface Read {
  /** Both sides' commits, so a running turn's next edit is read anew and nothing else is. */
  pair: string;
  state: DiffState;
}

// Each pair is a node process under the store's lock, so a 40-file turn must not wait on all of them at once.
const AT_ONCE = 4;

/** What the picked turn changed in each of its files, read as the turn is opened. */
export const useTurnDiffs = ({ picked, versions }: RestoreOptions): ((file: TurnFile) => FileBody) => {
  const sidecar = $sidecar();
  const { run: ask } = useAction(api.version.pair);
  const readPair = limitAsync(ask, AT_ONCE);
  const reads = shallowReactive(new Map<string, Read>());
  const asked = new Set<string>();

  const slotOf = (path: string): string => [sidecar.sessionKey, picked.value?.turn, path].join("\0");
  const entryOf = (path: string): FileVersions | undefined => versions.value?.files.find((one) => one.path === path);

  const pairOf = (path: string): string | undefined => {
    const { turn = 0 } = picked.value ?? {};
    const list = entryOf(path)?.versions ?? [];
    const own = list.find((one) => one.turn === turn);
    return own && `${list.findLast((one) => one.turn < turn)?.sha ?? "base"} ${own.sha}`;
  };

  const read = async (path: string): Promise<void> => {
    const key = sidecar.sessionKey;
    const file = entryOf(path);
    const pair = pairOf(path);
    if (!key || !picked.value || !file || !pair) return;
    const slot = slotOf(path);
    const id = `${slot}\0${pair}`;
    if (reads.get(slot)?.pair === pair || asked.has(id)) return;
    const { turn } = picked.value;
    asked.add(id);
    const got = await readPair(key, { from: turn - 1, path, to: turn }).catch(() => undefined);
    asked.delete(id);
    reads.set(slot, { pair, state: Diff.readPair({ file, to: turn, pair: got }) });
  };

  // A file's last diff stays on screen while its next one loads, so a running turn never blinks to "Reading".
  const bodyOf = ({ kind, path }: TurnFile): FileBody => {
    const turn = picked.value;
    if (!turn) return { kind: "reading" };
    if (pairOf(path)) return reads.get(slotOf(path))?.state ?? { kind: "reading" };
    if (kind === "unchanged") return { kind: "absent", reason: "no change between the start and end of this turn" };
    const skipped = entryOf(path)?.skipped;
    if (skipped) return { kind: "absent", reason: `not versioned, ${skipped}` };
    if (turn.state !== "done" || turn.isOpen) return { kind: "pending" };
    return { kind: "absent", reason: "the version store holds no version of this file from this turn" };
  };

  watch(
    () => sidecar.sessionKey,
    () => reads.clear(),
  );
  watch([picked, versions], () => void Promise.all((picked.value?.files ?? []).map(({ path }) => read(path))), {
    immediate: true,
  });

  return bodyOf;
};
