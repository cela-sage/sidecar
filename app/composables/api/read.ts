import { useDebounceFn } from "@vueuse/core";
import type { ShallowRef, WatchSource } from "vue";

export type ApiStatus = "error" | "idle" | "pending" | "success";

export interface UseApiOptions {
  /** How long the watched things stay still before the read, as while the user types. */
  debounce?: number;
  /** Reads as soon as it is made. A store that is told when to read turns it off. */
  immediate?: boolean;
  /** Clears when a watched thing changes, so the answer for the old one never stands beside the new one. */
  resets?: boolean;
  /** Reads again when one of these changes, and drops what was still on its way for the old ones. */
  watch?: WatchSource | WatchSource[];
}

export interface UseApiDefault<T> extends UseApiOptions {
  /** What `data` holds before the first answer and after `clear`. */
  default: () => NoInfer<T>;
}

export interface ApiRead<T, Data = T | undefined> {
  /** The last good answer, which a failed read leaves as it is. */
  data: ShallowRef<Data>;
  error: ShallowRef<unknown>;
  /** The first read has come back, answered or failed. */
  isLoaded: ComputedRef<boolean>;
  isPending: ComputedRef<boolean>;
  status: Ref<ApiStatus>;
  clear: () => void;
  refresh: () => Promise<T | undefined>;
}

/**
 * Reads from the server into `data`. An answer lands unless a newer one landed before it, and `ask` returning nothing
 * means there is nothing to read, which clears.
 */
export function useApi<T>(ask: () => Promise<T> | undefined, options: UseApiDefault<T>): ApiRead<T, T>;
export function useApi<T>(ask: () => Promise<T> | undefined, options?: UseApiOptions): ApiRead<T>;
export function useApi<T>(
  ask: () => Promise<T> | undefined,
  {
    debounce = 0,
    default: first,
    immediate = true,
    resets = false,
    watch: sources = [],
  }: Partial<UseApiDefault<T>> = {},
): ApiRead<T> {
  const data = shallowRef(first?.());
  const error = shallowRef<unknown>();
  const status = ref<ApiStatus>("idle");
  const settled = ref(false);
  let asked = 0;
  let landed = 0;

  const drop = (): void => {
    landed = asked;
  };

  const clear = (): void => {
    drop();
    data.value = first?.();
    error.value = undefined;
    status.value = "idle";
    settled.value = false;
  };

  const refresh = async (): Promise<T | undefined> => {
    const answer = ask();
    if (!answer) {
      clear();
      return undefined;
    }
    const turn = ++asked;
    status.value = "pending";
    const settle = (now: ApiStatus, failure?: unknown): void => {
      settled.value = true;
      if (turn !== asked) return;
      status.value = now;
      error.value = failure;
    };
    try {
      const got = await answer;
      if (turn <= landed) return undefined;
      landed = turn;
      data.value = got;
      settle("success");
      return got;
    } catch (failure) {
      if (turn > landed) settle("error", failure);
      return undefined;
    }
  };

  const later = useDebounceFn(refresh, debounce);
  watch(sources, () => {
    if (resets) clear();
    else drop();
    void later();
  });
  if (immediate) void refresh();

  return {
    clear,
    data,
    error,
    isLoaded: computed(() => settled.value),
    isPending: computed(() => status.value === "pending"),
    refresh,
    status,
  };
}
