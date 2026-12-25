import { useIntervalFn } from "@vueuse/core";
import { sumBy } from "es-toolkit";
import type { Restore } from "./restore";
import type { FileBody } from "./turn-diffs";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { Turn, TurnFile } from "~/utils/conversation/turn/list";
import { errorText } from "~~/lib/text";
import type { TurnReceipt } from "~~/shared/types/conversation/receipts";
import type { ConversationVersions } from "~~/shared/types/version";

export interface History extends Restore {
  bodyOf: (file: TurnFile) => FileBody;
  capped: ComputedRef<boolean>;
  /** Set only when the first load failed; a later failed refresh keeps the last good turns. */
  error: Ref<string | undefined>;
  loading: Ref<boolean>;
  pick: (turn: number) => void;
  picked: ComputedRef<Turn | undefined>;
  retry: () => void;
  /** The newest turn the reader had seen when History opened, which is where the divider stays. */
  seen: Ref<number>;
  turns: ComputedRef<Turn[]>;
}

interface Loaded {
  /** What the counts said when this was read, so a conversation that did not move is not read again. */
  mark: string;
  receipts: TurnReceipt[];
  replies: Map<number, ConversationTurn[]>;
  versions: ConversationVersions;
  writes: number;
}

const REFRESH_MS = 5000;

/** What landed between each turn and the next, the work and the words, which is that turn's reply. */
const repliesOf = (receipts: TurnReceipt[], said: ConversationTurn[]): Map<number, ConversationTurn[]> =>
  new Map(
    receipts.flatMap(({ at, turn }, index) => {
      const to = receipts[index + 1]?.at ?? Infinity;
      const rows = said.filter((row) => row.role !== "user" && row.at >= at && row.at < to);
      return rows.some((row) => row.role === "assistant") ? [[turn, rows] as const] : [];
    }),
  );

export const useHistory = (): History => {
  const sidecar = $sidecar();
  const isShown = useFaceShown();
  const picks = $picks();
  const { version: saved } = $saved();
  const { run: readReceipts } = useAction(api.conversation.receipts);
  const { run: readConversation } = useAction(api.conversation.read);
  const { run: readVersions } = useAction(api.version.list);
  const loaded = shallowRef<Loaded>();
  const error = ref<string>();
  const loading = ref(false);
  const seen = ref(0);
  let ticket = 0;
  let isRefreshing = false;

  const versions = computed(() => loaded.value?.versions);
  const turns = computed(() => (loaded.value ? Turns.build({ ...loaded.value, status: sidecar.session?.status }) : []));
  const picked = computed(() => turns.value.find((one) => String(one.turn) === picks.turn) ?? turns.value[0]);

  // Picking the newest leaves no pick behind, so a new turn landing takes its place the way a tail does.
  const pick = (turn: number): void => {
    picks.turn = turn === turns.value[0]?.turn ? undefined : String(turn);
  };

  // The offset is the main transcript's size alone, and a subagent's progress only shows in the other counts.
  // A running turn editing the same file again changes no count, so the newest turn's writes re-pull too.
  const read = async (key: string, held?: Loaded): Promise<Loaded | undefined> => {
    const { offset, turns: receipts } = await readReceipts(key);
    const newest = receipts.at(-1);
    const writes = sumBy(receipts, ({ deleted, wrote }) => wrote.length + deleted.length);
    const work = sumBy(receipts, ({ by = [], ran }) => ran.length + by.length);
    const mark = [offset, receipts.length, writes, work].join(":");
    if (mark === held?.mark) return undefined;
    const isStale = writes !== held?.writes || !!newest?.wrote.length || !!newest?.deleted.length;
    const [store, said] = await Promise.all([
      (!isStale && held?.versions) || readVersions(key),
      readConversation(key).catch(() => ({ turns: [] })),
    ]);
    return { mark, receipts, replies: repliesOf(receipts, said.turns), versions: store, writes };
  };

  const refresh = async (key: string): Promise<void> => {
    if (isRefreshing) return;
    isRefreshing = true;
    const mine = ticket;
    try {
      const got = await read(key, loaded.value);
      if (!got || mine !== ticket) return;
      loaded.value = got;
      error.value = undefined;
      const newest = got.receipts.at(-1);
      if (newest) saved.seen = { ...saved.seen, [key]: newest.turn };
    } catch (caught) {
      if (mine === ticket && !loaded.value) error.value = errorText(caught);
    } finally {
      isRefreshing = false;
      if (mine === ticket) loading.value = false;
    }
  };

  const load = (key?: string): void => {
    ticket += 1;
    isRefreshing = false;
    loaded.value = undefined;
    error.value = undefined;
    loading.value = !!key;
    if (!key) return;
    seen.value = saved.seen[key] ?? 0;
    void refresh(key);
  };

  const tick = (): void => {
    if (isShown.value && sidecar.sessionKey) void refresh(sidecar.sessionKey);
  };

  watch(() => sidecar.sessionKey, load, { immediate: true });
  watch(isShown, tick);
  useIntervalFn(tick, REFRESH_MS);
  onScopeDispose(() => (ticket += 1));

  return {
    ...useRestore({ picked, versions }),
    bodyOf: useTurnDiffs({ picked, versions }),
    capped: computed(() => !!versions.value?.capped),
    error,
    loading,
    pick,
    picked,
    retry: () => load(sidecar.sessionKey),
    seen,
    turns,
  };
};
