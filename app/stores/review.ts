import { Json } from "~~/lib/json";
import {
  ReviewSnapshot,
  type ReviewAsk,
  type ReviewFile,
  type ReviewReply,
  type ReviewRow,
} from "~~/shared/types/review";

/** Where a press came from, so what it says stands beside it. */
export type ReviewSpot = "list" | "page";

export type ReviewNote =
  | { kind: "failure"; where: ReviewSpot; text: string }
  /** A press that waits for a second one, which sends `again`. */
  | { kind: "committed" | "mixed"; where: ReviewSpot; paths: string[]; again: ReviewAsk };

// Snapshots are held by conversation, so a chat you come back to shows its lines at once, and the file that takes the place of one just kept is the next to read.
export const $review = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const busy = $busy();
  const git = $git();

  const key = computed(() => sc.sessionKey.value);
  const snapshots = ref<Partial<Record<string, ReviewSnapshot>>>({});
  const snapshot = computed(() => (key.value ? snapshots.value[key.value] : undefined));
  const isOwnShown = ref(false);
  const files = computed(() => (snapshot.value?.files ?? []).filter((row) => isOwnShown.value || !row.isOwn));
  const undone = computed(() => snapshot.value?.undone ?? []);
  const lines = computed(() => {
    const sum = { added: 0, removed: 0 };
    for (const { added, removed } of files.value) {
      sum.added += added;
      sum.removed += removed;
    }
    return sum;
  });
  const isWorking = computed(
    () => !!key.value && !isOffline(sc.sessions.value, key.value) && !!busy.keys[key.value]?.doing,
  );

  const selected = ref<string>();
  const place = ref(0);
  const at = computed(() => files.value.findIndex(({ path }) => path === selected.value));
  const row = computed(
    (): ReviewRow | undefined => files.value[at.value] ?? files.value[Math.min(place.value, files.value.length - 1)],
  );
  const number = computed(() => files.value.findIndex((one) => one === row.value) + 1);
  watch(key, () => {
    selected.value = undefined;
    place.value = 0;
  });
  watch(at, (now) => {
    if (now >= 0) place.value = now;
  });
  watch(row, (now) => (selected.value = now?.path ?? selected.value));

  const file = shallowRef<ReviewFile>();
  const read = async (): Promise<void> => {
    const [conversation, path] = [key.value, row.value?.path];
    if (!conversation || !path) {
      file.value = undefined;
      return;
    }
    const found = await $fetch<ReviewFile>(`/api/sessions/${encodeURIComponent(conversation)}/review/file`, {
      query: { path },
    }).catch(() => undefined);
    if (key.value === conversation && row.value?.path === path) file.value = found;
  };

  const isCompact = ref(true);
  const isWrapped = ref(true);
  const isDirty = ref(false);
  const isActing = ref(false);
  const note = ref<ReviewNote>();

  const isShown = computed(() => chrome.view.current.value === "review" && git.tab === "ledger");
  watch([() => isShown.value, key, () => row.value?.path, () => row.value?.version], ([shown]) => {
    if (shown) void read();
  });
  watch([key, isShown], () => (note.value = undefined));

  /** Named from the checkout the agent works in, so a row says only what tells files apart. */
  const folderOf = (path: string): string => {
    const at = path.slice(0, -basename(path).length - 1);
    const root = snapshot.value?.place?.path ?? sc.sessions.value.find((one) => one.key === key.value)?.cwd;
    return root && `${at}/`.startsWith(`${root}/`) ? at.slice(root.length + 1) : homePath(at);
  };

  const step = (by: -1 | 1): void => {
    const next = files.value[number.value - 1 + by];
    if (next) selected.value = next.path;
  };

  const open = (path?: string): void => {
    if (path) selected.value = path;
    git.tab = "ledger";
    chrome.view.set("review");
  };

  const act = async (ask: ReviewAsk, where: ReviewSpot): Promise<void> => {
    if (!key.value || isActing.value) return;
    isActing.value = true;
    note.value = undefined;
    try {
      const reply = await $fetch<ReviewReply>(`/api/sessions/${encodeURIComponent(key.value)}/review`, {
        body: ask,
        method: "POST",
      });
      if ("mixed" in reply) return;
      const { refused } = reply;
      const isAsking = refused.reason === "committed" && (ask.do === "undo" || ask.do === "undo-lines");
      note.value = isAsking
        ? { kind: "committed", where, paths: refused.paths, again: { ...ask, canCommit: true } }
        : { kind: "failure", where, text: Review.refused(refused) };
    } catch {
      note.value = {
        kind: "failure",
        where,
        text: withNextStep("That never reached Sidecar's server", "Try again once Sidecar is back."),
      };
    } finally {
      isActing.value = false;
    }
  };

  const keep = (paths: string[], where: ReviewSpot): Promise<void> => act({ do: "keep", paths }, where);
  const undo = (paths: string[], where: ReviewSpot): Promise<void> => act({ do: "undo", paths }, where);
  const putBack = (path: string): Promise<void> => act({ do: "put-back", path }, "list");

  // One file read side by side can go with the other's lines, which takes a second press.
  const undoRead = async (): Promise<void> => {
    const { path, mixedWith } = row.value ?? {};
    if (!path) return;
    const again: ReviewAsk = { do: "undo", paths: [path], canMix: true };
    if (mixedWith) note.value = { kind: "mixed", where: "page", paths: [path], again };
    else await undo([path], "page");
  };

  const decideHunk = async (change: number, isKept: boolean): Promise<void> => {
    if (!file.value) return;
    const { path, blob, hash } = file.value;
    const picks = Review.hunkOf(file.value, change);
    await act({ do: isKept ? "keep-lines" : "undo-lines", path, ...picks, blob, hash }, "page");
  };

  const confirm = async (): Promise<void> => {
    if (note.value && note.value.kind !== "failure") await act(note.value.again, note.value.where);
  };
  const dismiss = (): void => {
    note.value = undefined;
  };

  let source: EventSource | undefined;
  watch(
    key,
    (now) => {
      source?.close();
      source = now ? Stream.open(`/api/sessions/${encodeURIComponent(now)}/review/stream`) : undefined;
      source?.addEventListener("review", ({ data }: MessageEvent<string>) => {
        const heard = Json.parse(ReviewSnapshot, data);
        if (heard) snapshots.value = { ...snapshots.value, [heard.key]: heard };
      });
    },
    { immediate: true },
  );
  onScopeDispose(() => source?.close());

  return {
    act,
    confirm,
    decideHunk,
    dismiss,
    file,
    files,
    folderOf,
    isActing,
    isCompact,
    isDirty,
    isOwnShown,
    isShown,
    isWorking,
    isWrapped,
    keep,
    lines,
    note,
    number,
    open,
    putBack,
    row,
    snapshot,
    step,
    undo,
    undoRead,
    undone,
  };
});
