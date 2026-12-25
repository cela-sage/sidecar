import type { ComputedRef, Ref } from "vue";
import type { FrameHit, FramePending, FrameSelection } from "~/types/frame";
import type { ScrollAnchor } from "~/composables/conversation/scroll-anchor";
import type { Maybe } from "~/composables/conversation/list";

export interface InlineEditsOptions {
  anchor: ScrollAnchor;
  clearPick: () => void;
  isLive: () => boolean;
  /** Whether the page is one whose text can be changed in place. */
  isPage: () => boolean;
  isShown: () => boolean;
  /** Reads the page again after a change landed in its file. */
  reload: () => void;
}

export interface InlineEdits {
  applied: () => void;
  close: () => void;
  /** Why a change could not be settled, by its id. */
  failures: Ref<Partial<Record<string, string>>>;
  isHeld: ComputedRef<boolean>;
  /** The page is back after a change, with whatever still waits on it. */
  landed: () => void;
  open: () => void;
  pending: Ref<FramePending[]>;
  reset: () => void;
  /** The words picked to be changed. */
  selection: Maybe<FrameSelection>;
  settle: (action: "accept" | "revert", edit: FramePending) => Promise<void>;
  take: (next: FramePending[]) => void;
}

const selectionOf = ({ height, key, label, left, path, text, top, width }: FrameHit): FrameSelection => ({
  bottom: top + height,
  left: left + width / 2,
  mark: { height, key, label, left, text, top, width },
  path,
  quote: text,
  top,
});

/** A page's words changed in place: picked, asked for, then kept or put back. */
export const useInlineEdits = (options: InlineEditsOptions): InlineEdits => {
  const { anchor, clearPick, isLive, isPage, isShown, reload } = options;
  const sidecar = $sidecar();
  const comment = $comment();
  const { draft } = $composer();
  const { run: send } = useAction(api.artifact.edit);
  const selection = ref<FrameSelection>();
  const pending = ref<FramePending[]>([]);
  const failures = ref<Partial<Record<string, string>>>({});
  const isAwaiting = ref(false);
  const settled = new Set<string>();

  const isHeld = computed(() => isAwaiting.value || !!pending.value.length);

  // The change lands on the page and not in a message, so the pick's piece leaves the prompt.
  const open = (): void => {
    const hit = comment.pick;
    if (!hit || !isPage()) return;
    const waiting = draft.blocks.find((one) => one.note?.mark === hit.key);
    if (waiting) draft.remove(waiting.id);
    selection.value = selectionOf(hit);
  };

  const close = (): void => {
    isAwaiting.value = false;
    selection.value = undefined;
    clearPick();
  };

  const reset = (): void => {
    isAwaiting.value = false;
    selection.value = undefined;
    pending.value = [];
    settled.clear();
  };

  const take = (next: FramePending[]): void => {
    pending.value = next.filter((edit) => !settled.has(edit.id));
  };

  const applied = (): void => {
    isAwaiting.value = true;
    reload();
  };

  const landed = (): void => {
    isAwaiting.value = !!pending.value.length;
  };

  const settle = async (action: "accept" | "revert", { id }: FramePending): Promise<void> => {
    if (!sidecar.slug) return;
    failures.value = { ...failures.value, [id]: undefined };
    anchor.hold();
    try {
      await send(sidecar.slug, { action, id });
    } catch (error) {
      anchor.drop();
      failures.value = { ...failures.value, [id]: failLine(error, "That change could not be settled") };
      return;
    }
    settled.add(id);
    pending.value = pending.value.filter((one) => one.id !== id);
    if (!pending.value.length) close();
    reload();
  };

  watch([() => comment.pick, isLive, isPage], ([hit, isOn, isEditable]) => {
    if (isShown()) comment.isInlineArmed = !!hit && isOn && isEditable;
  });

  watch(
    () => comment.isInlineAsk,
    (isAsked) => {
      if (!isAsked) return;
      comment.isInlineAsk = false;
      open();
    },
  );

  onScopeDispose(() => (comment.isInlineArmed = false));

  return { applied, close, failures, isHeld, landed, open, pending, reset, selection, settle, take };
};
