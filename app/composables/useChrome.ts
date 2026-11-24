import type { CanvasFitOptions } from "@cela/design";
import { createSharedComposable, useLocalStorage } from "@vueuse/core";
import type { RemovableRef } from "@vueuse/core";
import type { Component, ComputedRef, Ref } from "vue";
import type { Maybe, MaybeComputed } from "~/composables/useSidecar";
import type { FrameHit } from "~/types/frame";
import type { ElementPick } from "~~/shared/types/pick";
import { useComment } from "./chrome/comment";
import type { CommentHover, CommentOffer, CommentSpot } from "./chrome/comment-spot";

export { ringOf, spotOf } from "./chrome/comment-spot";
export type {
  CommentHover,
  CommentOffer,
  CommentOwner,
  CommentSpot,
  CommentTarget,
  SpotOptions,
} from "./chrome/comment-spot";

export const FACES = ["artifacts", "review", "files", "history"] as const;
export type Face = (typeof FACES)[number];

export type ToastTone = "destructive" | "neutral" | "success" | "warning";

export interface Toast {
  action?: string;
  icon?: Component;
  id: number;
  open?: () => void;
  stays?: boolean;
  text: string;
  tip?: string;
  tone: ToastTone;
}

export type Notice = Omit<Toast, "id" | "tone"> & { tone?: ToastTone };

export interface CanvasHooks {
  fit?: (options?: CanvasFitOptions) => void;
  reset?: () => void;
  step?: (factor: number) => void;
  zoom?: () => number;
}

export interface FrameInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Chrome {
  canvas: {
    fit: MaybeComputed<(options?: CanvasFitOptions) => void>;
    register: (hooks: CanvasHooks) => void;
    reset: MaybeComputed<() => void>;
    step: MaybeComputed<(factor: number) => void>;
    zoom: MaybeComputed<number>;
  };
  comment: {
    arm: (holding?: boolean) => void;
    armed: Ref<boolean>;
    /** The pick on the page is a waiting artifact block that can be edited in place. */
    canEdit: ComputedRef<boolean>;
    compose: (element: ElementPick) => void;
    disarm: () => void;
    /** Opens the inline edit panel at the pick, which takes its piece out of the prompt. */
    edit: () => void;
    held: Ref<boolean>;
    hover: Maybe<CommentHover>;
    light: (next?: CommentHover) => void;
    offer: (next?: CommentOffer) => void;
    offered: Maybe<CommentOffer>;
    /** Takes the offered selection, false when there is none, so ⌘K falls through to arming. */
    openOffer: () => boolean;
    /** Takes back an offer only while it is still the one shown, since a later surface may have replaced it. */
    withdraw: (mine?: CommentOffer) => void;
    pick: Maybe<FrameHit>;
    release: () => void;
    select: (hit?: FrameHit) => void;
    /** A sidecar view's note becomes a piece in the prompt at once. */
    take: (at: CommentSpot) => void;
    /** ⌥ is down, wherever focus is, so every surface widens its ring without waiting for the pointer to move. */
    wide: Ref<boolean>;
    widen: (on: boolean) => void;
  };
  dismiss: () => boolean;
  frame: {
    insets: Ref<FrameInsets>;
    set: (measure: { dock: number; board: number }) => void;
  };
  islands: { shelved: Ref<boolean> };
  notify: (notice: Notice) => number;
  retract: (id: number) => void;
  toast: (text: string, tone?: ToastTone) => void;
  toasts: Ref<Toast[]>;
  view: {
    close: () => void;
    current: MaybeComputed<Face>;
    faces: Ref<Face[]>;
    set: (face: Face) => void;
    toggle: (face: Face) => void;
    width: RemovableRef<number>;
  };
}

const readChromeTokens = (): { gutter: number; stageTop: number } => {
  const style = getComputedStyle(document.documentElement);
  const gutter = Number.parseFloat(style.getPropertyValue("--gutter")) || 0;
  const island = Number.parseFloat(style.getPropertyValue("--island-row-h")) || 0;
  const stageTop = Number.parseFloat(style.getPropertyValue("--stage-top")) || gutter * 2 + island;
  return { gutter, stageTop };
};

// Not useState: a callback is nothing to hydrate, and the mounted canvas is the only writer.
const hooks = shallowRef<CanvasHooks>({});
let toastSeq = 0;

const useSidebar = createSharedComposable(() => ({
  face: useLocalStorage("sc:sidebar-face", ""),
  width: useLocalStorage("sc:sidebar", Pane.sidebar.initial),
}));

// Every face is a pane layout now, so it shelves; this re-asserts it after an artifact page unshelved them.
export const useChrome = (): Chrome => {
  const faces = useState<Face[]>("sc:faces", () => []);
  const sidebar = useSidebar();
  const toasts = useState<Toast[]>("sc:toasts", () => []);
  const insets = useState<FrameInsets>("sc:frame-insets", () => ({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  }));
  const shelved = useState<boolean>("sc:islands-shelved", () => false);

  const current = computed(() => faces.value.find((face) => face === sidebar.face.value));

  watch(
    current,
    () => {
      shelved.value = true;
    },
    { immediate: true },
  );

  // A colour asserts an outcome, and most of these only say a message left.
  const notify = ({ tone = "neutral", ...notice }: Notice): number => {
    const id = ++toastSeq;
    toasts.value = [...toasts.value, { id, tone, ...notice }];
    return id;
  };

  const retract = (id: number): void => {
    toasts.value = toasts.value.filter((row) => row.id !== id);
  };

  const toast = (text: string, tone?: ToastTone): void => {
    notify({ text, tone });
  };

  const register = (next: CanvasHooks): void => {
    hooks.value = next;
    onScopeDispose(() => {
      if (hooks.value === next) hooks.value = {};
    }, true);
  };

  const set = (measure: { dock: number; board: number }): void => {
    const { gutter, stageTop } = readChromeTokens();
    insets.value = {
      top: stageTop,
      right: gutter,
      bottom: measure.dock + 2 * gutter,
      left: measure.board ? measure.board + 2 * gutter : gutter,
    };
  };

  const { comment, dismiss } = useComment();

  return {
    canvas: {
      fit: computed(() => hooks.value.fit),
      register,
      reset: computed(() => hooks.value.reset),
      step: computed(() => hooks.value.step),
      zoom: computed(() => hooks.value.zoom?.()),
    },
    comment,
    dismiss,
    frame: { insets, set },
    islands: { shelved },
    notify,
    retract,
    toast,
    toasts,
    view: {
      close: () => {
        sidebar.face.value = "";
      },
      current,
      faces,
      set: (face) => {
        sidebar.face.value = face;
      },
      toggle: (face) => {
        sidebar.face.value = current.value === face ? "" : face;
      },
      width: sidebar.width,
    },
  };
};
