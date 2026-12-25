import { useIntervalFn } from "@vueuse/core";
import type { MaybeRefOrGetter } from "vue";
import type { SessionFiles } from "~~/shared/types/file";
import type { Maybe } from "../conversation/list";

const REFRESH_MS = 5000;

export const useFiles = (key: MaybeRefOrGetter<string | undefined>): Maybe<SessionFiles> => {
  const isShown = useFaceShown();
  const { data: files, refresh } = useApi(
    () => {
      const at = toValue(key);
      return at ? api.file.list(at) : undefined;
    },
    { resets: true, watch: () => toValue(key) },
  );

  useIntervalFn(() => isShown.value && void refresh(), REFRESH_MS);
  watch(isShown, (now) => now && void refresh());

  return files;
};
