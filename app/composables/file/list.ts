import { useIntervalFn } from "@vueuse/core";
import type { MaybeRefOrGetter } from "vue";
import type { SessionFiles } from "~~/shared/types/file";
import type { Maybe } from "../conversation/list";

const REFRESH_MS = 5000;

export const useFiles = (key: MaybeRefOrGetter<string | undefined>): Maybe<SessionFiles> => {
  const files = ref<SessionFiles>();
  const isShown = useFaceShown();

  // a transient read failure keeps the last good table rather than blanking it
  const pull = async (): Promise<void> => {
    const value = toValue(key);
    if (!value) return;
    files.value = await $fetch<SessionFiles>(`/api/sessions/${value}/files`).catch(() => files.value);
  };

  onMounted(() => {
    void pull();
    useIntervalFn(() => isShown.value && void pull(), REFRESH_MS);
  });

  watch(isShown, (now) => now && void pull());

  watch(
    () => toValue(key),
    () => {
      files.value = undefined;
      void pull();
    },
  );

  return files;
};
