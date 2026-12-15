import { useEventListener } from "@vueuse/core";
import type { InjectionKey, Ref } from "vue";
import { isTyping } from "~~/lib/web/page/blocks";
import { findOf, isAddressKey, isSearchKey, kOf, stepOf } from "~~/lib/web/page/keys";
import type { WebKey } from "~~/lib/web/page/protocol";

export type BrowserKey = (key: WebKey) => boolean;

export const BROWSER_KEY: InjectionKey<BrowserKey> = Symbol("browser-key");

const owners = shallowReactive(new Set<Ref<boolean>>());

// An artifact in front owns ⌘R, so the run keys that share it step aside.
export const areBrowserKeysLive = (): boolean => [...owners].some((shown) => shown.value);

const keyOf = (event: KeyboardEvent): WebKey | undefined => {
  if (!(event.metaKey || event.ctrlKey)) return undefined;
  if (isSearchKey(event)) return "search";
  if (kOf(event) === "prompt") return "prompt";
  const seek = findOf(event);
  if (seek) return seek;
  if (isAddressKey(event)) return "address";
  if (event.key.toLowerCase() === "r" && !event.shiftKey && !event.altKey) return "reload";
  const by = isTyping(event.target) ? undefined : stepOf(event);
  if (by) return by < 0 ? "back" : "forward";
  return undefined;
};

// With the sidecar focused, ⌘R, ⌘[, ⌘L and ⌘F would act on the sidecar itself rather than the artifact in it.
export const useBrowserKeys = (): BrowserKey => {
  const sc = useSidecar();
  const web = $web();
  const find = $find();
  const shown = useFaceShown();
  owners.add(shown);
  onScopeDispose(() => owners.delete(shown));

  const step = (by: -1 | 1): boolean => {
    if (sc.artifact.value?.kind !== "web") return false;
    web.step(by);
    return true;
  };

  const taken = (act: () => void) => (): boolean => {
    act();
    return true;
  };

  const ACTS: Partial<Record<WebKey, () => boolean>> = {
    address: taken(() => web.askAddress()),
    back: () => step(-1),
    find: () => find.open(),
    "find-next": () => find.step(1),
    "find-previous": () => find.step(-1),
    forward: () => step(1),
    prompt: taken(() => $quickPrompt().open()),
    reload: taken(() => web.reload()),
    search: taken(() => $search().open()),
  };

  const handle: BrowserKey = (key) => ACTS[key]?.() ?? false;

  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    const key = keyOf(event);
    if (shown.value && key && handle(key)) event.preventDefault();
  });
  provide(BROWSER_KEY, handle);
  return handle;
};
