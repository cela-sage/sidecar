import type { MaybeRefOrGetter } from "vue";
import type { SessionFiles } from "~~/shared/types/file";
import type { Maybe } from "../conversation/list";

export const useFiles = (key: MaybeRefOrGetter<string | undefined>): Maybe<SessionFiles> => {
  const {
    clear,
    data: files,
    refresh,
  } = useApi(
    () => {
      const at = toValue(key);
      return at ? api.file.list(at) : undefined;
    },
    { immediate: false },
  );

  watch(() => toValue(key), clear);
  useShownReads({ key: () => toValue(key), read: refresh, topics: ["transcript.changed"] });

  return files;
};
