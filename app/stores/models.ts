import type { ModelList } from "~~/shared/types/models";

export const $models = defineStore(() => {
  const list = ref<ModelList>({ current: [], older: [] });
  const olderIds = computed(() => new Set(list.value.older.flatMap((group) => group.models.map((one) => one.id))));

  const load = async (): Promise<void> => {
    const reply = await $fetch<ModelList>("/api/models").catch(() => undefined);
    if (reply) list.value = reply;
  };

  const isOlder = (id?: string): boolean => !!id && olderIds.value.has(id);

  void load();

  return { isOlder, list, load };
});
