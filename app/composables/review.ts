import type { Ref } from "vue";
import z from "zod";
import type { Maybe, MaybeComputed } from "~/composables/conversation/list";
import { Json } from "~~/lib/json";
import type { ReviewAction, ReviewActionReply, ReviewFile, ReviewSnapshot } from "~~/shared/types/review";

export interface ReviewFace {
  act: (action: ReviewAction, done: string) => Promise<void>;
  busy: Ref<boolean>;
  confirming: Maybe<string>;
  decideAll: (isAccept: boolean) => Promise<void>;
  decideFile: (isAccept: boolean) => Promise<void>;
  decideHunk: (change: number, isAccept: boolean) => Promise<void>;
  decideUnder: (path: string, isAccept: boolean) => Promise<void>;
  file: MaybeComputed<ReviewFile>;
  isCompact: Ref<boolean>;
  isDirty: Ref<boolean>;
  isJobsShown: Ref<boolean>;
  isWrapped: Ref<boolean>;
  listen: (when: () => boolean) => void;
  selected: Maybe<string>;
  snapshot: Maybe<ReviewSnapshot>;
  travel: (way: "redo" | "undo") => Promise<void>;
}

const FAILED: Record<Exclude<ReviewActionReply, { delivered: true }>["reason"], string> = {
  "bad-action": "That action was malformed, so nothing was sent.",
  "no-live-session": "This conversation isn't running and didn't wake, so the review wasn't applied.",
  "refused-by-inbox": "The conversation refused the message. Try again in a moment.",
  "dropped-as-repeat": "Claude Code dropped it as a repeat of the last action, so the review wasn't applied.",
  "mod-not-ready": "This conversation hasn't finished starting, so the review wasn't applied. Try again in a moment.",
};

const SNAPSHOT = z.object({
  key: z.string(),
  live: z.boolean(),
  turn: z.number(),
  files: z.array(
    z.object({
      path: z.string(),
      turns: z.array(z.number()),
      original: z.array(z.string()),
      current: z.array(z.string()),
      changes: z.array(
        z.object({ oldStart: z.number(), oldEnd: z.number(), newStart: z.number(), newEnd: z.number() }),
      ),
      hash: z.string().optional(),
      blob: z.string().optional(),
      isNew: z.literal(true).optional(),
      isDeleted: z.literal(true).optional(),
    }),
  ),
  redo: z.string().optional(),
  undo: z.string().optional(),
}) satisfies z.ZodType<ReviewSnapshot>;

export const useReviewPick = (): Ref<string | undefined> => useState<string | undefined>("rv:selected");

export const useReview = (): ReviewFace => {
  const sc = useSidecar();
  const chrome = useChrome();
  const snapshot = useState<ReviewSnapshot | undefined>("rv:snapshot");
  const selected = useReviewPick();
  const isCompact = useState("rv:compact", () => true);
  const isWrapped = useState("rv:wrapped", () => true);
  const isDirty = useState("rv:dirty", () => false);
  const isJobsShown = useState("rv:jobs", () => false);
  const confirming = useState<string | undefined>("rv:confirming");
  const busy = useState("rv:busy", () => false);
  const actions = $review();

  const file = computed(() => {
    const files = snapshot.value?.files ?? [];
    return files.find((one) => one.path === selected.value) ?? files[0];
  });

  const act = async (action: ReviewAction, done: string): Promise<void> => {
    const key = sc.sessionKey.value;
    if (!key || busy.value) return;
    busy.value = true;
    actions.failure = undefined;
    try {
      const reply = await $fetch<ReviewActionReply>(`/api/sessions/${encodeURIComponent(key)}/review`, {
        body: action,
        method: "POST",
      });
      if (reply.delivered) chrome.toast(done);
      else actions.failure = FAILED[reply.reason];
    } catch {
      actions.failure = "Sidecar could not reach its server. Try again once Sidecar is back.";
    } finally {
      busy.value = false;
      confirming.value = undefined;
    }
  };

  const decideHunk = async (change: number, isAccept: boolean): Promise<void> => {
    const here = file.value;
    if (!here) return;
    const lines = Review.hunkOf(here, change);
    await act(
      { do: isAccept ? "accept-lines" : "reject-lines", path: here.path, ...lines },
      isAccept ? "Accepted the hunk" : "Rejected the hunk, Claude is told",
    );
  };

  // Rejecting a whole file throws away work, so it takes a second press.
  const decideFile = async (isAccept: boolean): Promise<void> => {
    const here = file.value;
    if (!here) return;
    if (!isAccept && confirming.value !== here.path) {
      confirming.value = here.path;
      return;
    }
    await act(
      { do: isAccept ? "approve" : "reject", paths: [here.path] },
      isAccept ? `Approved ${basename(here.path)}` : `Rejected ${basename(here.path)}, Claude is told`,
    );
  };

  // A tree row's press, a folder's or a file's, arming its reject on the row's own path.
  const decideUnder = async (path: string, isAccept: boolean): Promise<void> => {
    const paths = Review.under(snapshot.value?.files ?? [], path);
    const [only] = paths;
    if (!only) return;
    if (!isAccept && confirming.value !== path) {
      confirming.value = path;
      return;
    }
    const what = paths.length === 1 ? basename(only) : `${plural(paths.length, "file")} in ${basename(path)}/`;
    await act(
      { do: isAccept ? "approve" : "reject", paths },
      isAccept ? `Approved ${what}` : `Rejected ${what}, Claude is told`,
    );
  };

  const decideAll = async (isAccept: boolean): Promise<void> => {
    const paths = (snapshot.value?.files ?? []).map((one) => one.path);
    if (!paths.length) return;
    if (!isAccept && confirming.value !== "*") {
      confirming.value = "*";
      return;
    }
    await act(
      { do: isAccept ? "approve" : "reject", paths },
      isAccept ? "Approved everything" : "Rejected everything, Claude is told",
    );
  };

  const travel = async (way: "redo" | "undo"): Promise<void> => {
    const label = snapshot.value?.[way];
    if (!label) return;
    await act({ do: way }, `${way === "undo" ? "Undid" : "Redid"} ${label}`);
  };

  // Called once by the pane's head, so one stream serves its menu and the review alike, and only while the pane is open.
  const listen = (when: () => boolean): void => {
    let source: EventSource | undefined;
    const disconnect = (): void => {
      source?.close();
      source = undefined;
    };
    watch(
      [() => sc.sessionKey.value, isJobsShown, when],
      ([key, withJobs, isOn], before) => {
        disconnect();
        if (!before || key !== before[0]) snapshot.value = undefined;
        if (!key || !isOn) return;
        const query = withJobs ? "?jobs=1" : "";
        source = Stream.open(`/api/sessions/${encodeURIComponent(key)}/review/stream${query}`);
        source.addEventListener("review", (event: MessageEvent<string>) => {
          snapshot.value = Json.parse(SNAPSHOT, event.data) ?? snapshot.value;
        });
      },
      { immediate: true },
    );
    onScopeDispose(disconnect);
  };

  return {
    act,
    busy,
    confirming,
    decideAll,
    decideFile,
    decideHunk,
    decideUnder,
    file,
    isCompact,
    isDirty,
    isJobsShown,
    isWrapped,
    listen,
    selected,
    snapshot,
    travel,
  };
};
