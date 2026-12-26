export const $models = defineStore(() => {
  const { data: list, refresh: load } = useApi(api.model.list, { default: () => ({ current: [], older: [] }) });
  const olderIds = computed(() => new Set(list.value.older.flatMap((group) => group.models.map((one) => one.id))));

  const isOlder = (id?: string): boolean => !!id && olderIds.value.has(id);

  const names = computed(
    () =>
      new Map(
        [...list.value.current, ...list.value.older.flatMap((group) => group.models)].map((one) => [one.id, one.name]),
      ),
  );

  const nameOf = (id: string): string =>
    names.value.get(id) ??
    list.value.current.find((one) => ModelIds.parse(one.id)?.family === id)?.name ??
    SessionModels.nameOf(id);

  return { isOlder, list, load, nameOf };
});
