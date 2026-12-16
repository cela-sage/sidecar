import type { Maybe } from "~/composables/conversation/list";
import type { FindTarget } from "~/stores/find";
import type { ViewRect } from "~/types/frame";
import type { PopupOpen } from "~/utils/desktop";

export interface WebviewImage {
  isEmpty(): boolean;
  toDataURL(): string;
}

export interface WebviewTag extends HTMLElement {
  capturePage(rect: ViewRect): Promise<WebviewImage>;
  executeJavaScript(code: string): Promise<unknown>;
  findInPage(text: string, options: { findNext: boolean; forward: boolean }): number;
  send(channel: string, ...args: unknown[]): void;
  stopFindInPage(action: "clearSelection" | "keepSelection"): void;
}

export interface FoundInPage {
  result: { activeMatchOrdinal: number; matches: number; requestId: number };
}

export interface WebviewShell {
  closePopup: () => void;
  onFound: (event: FoundInPage) => void;
  placePopup: (rect: ViewRect) => void;
  popup: Maybe<PopupOpen>;
}

export const useWebviewShell = (view: Maybe<WebviewTag>): WebviewShell => {
  const shell = sidecarShell();
  const find = $find();
  const shown = useFaceShown();
  const popup = ref<PopupOpen>();
  let sought = 0;

  const offOpen = shell.onPopupOpen((open) => (popup.value = open));
  const offClosed = shell.onPopupClosed((id) => {
    if (popup.value?.id === id) popup.value = undefined;
  });
  const target: FindTarget = {
    clear: () => view.value?.stopFindInPage("clearSelection"),
    focus: () => view.value?.focus(),
    search: (query, { forward, fresh }) => {
      if (view.value) sought = view.value.findInPage(query, { findNext: fresh, forward });
    },
    stop: () => view.value?.stopFindInPage("keepSelection"),
  };
  let detach: (() => void) | undefined;
  watch(
    shown,
    (on) => {
      detach?.();
      detach = on ? find.attach(target) : undefined;
    },
    { immediate: true },
  );
  onUnmounted(() => {
    offOpen();
    offClosed();
    detach?.();
  });

  const onFound = ({ result }: FoundInPage): void => {
    if (result.requestId === sought) find.result = { active: result.activeMatchOrdinal, matches: result.matches };
  };

  const placePopup = (rect: ViewRect): void => {
    if (popup.value) shell.placePopup(popup.value.id, rect);
  };
  const closePopup = (): void => {
    if (popup.value) shell.closePopup(popup.value.id);
  };

  return { closePopup, onFound, placePopup, popup };
};
