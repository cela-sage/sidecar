import type { Maybe } from "~/composables/useSidecar";
import type { FindTarget } from "~/stores/find";
import type { ViewRect } from "~/types/frame";
import type { PopupOpen, SidecarShell } from "~/utils/shell";

export interface WebviewTag extends HTMLElement {
  executeJavaScript(code: string): Promise<unknown>;
  findInPage(text: string, options: { findNext: boolean; forward: boolean }): number;
  send(channel: string, ...args: unknown[]): void;
  stopFindInPage(action: "clearSelection" | "keepSelection"): void;
}

export interface FoundInPage {
  result: { activeMatchOrdinal: number; matches: number; requestId: number };
}

export interface WebviewShellOptions {
  shellApi?: SidecarShell;
  view: Maybe<WebviewTag>;
}

export interface WebviewShell {
  closePopup: () => void;
  onFound: (event: FoundInPage) => void;
  placePopup: (rect: ViewRect) => void;
  popup: Maybe<PopupOpen>;
}

export function useWebviewShell({ shellApi, view }: WebviewShellOptions): WebviewShell {
  const find = $find();
  const shown = useFaceShown();
  const popup = ref<PopupOpen>();
  let sought = 0;

  // The proxy frame is left to Chrome's own find, which already searches inside it.
  if (shellApi) {
    const offOpen = shellApi.onPopupOpen((open) => (popup.value = open));
    const offClosed = shellApi.onPopupClosed((id) => {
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
  }

  function onFound({ result }: FoundInPage): void {
    if (result.requestId === sought) find.result = { active: result.activeMatchOrdinal, matches: result.matches };
  }

  function placePopup(rect: ViewRect): void {
    if (popup.value && shellApi) shellApi.placePopup(popup.value.id, rect);
  }
  function closePopup(): void {
    if (popup.value && shellApi) shellApi.closePopup(popup.value.id);
  }

  return { closePopup, onFound, placePopup, popup };
}
