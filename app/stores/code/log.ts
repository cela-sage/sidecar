import { uniqBy } from "es-toolkit";
import type { CodeLogAsk } from "~~/shared/api/code";
import type { CodeBranch, CodeLogPage, CodeLogRow } from "~~/shared/types/code";
import type { CodeAuthor } from "~/types/code";
import { $branches } from "./branches.ts";
import { $filter } from "./filter.ts";
import { $place } from "./place.ts";

export const $log = defineStore(() => {
  const place = $place();
  const branches = $branches();
  const filter = $filter();
  const older = shallowRef<CodeLogRow[]>([]);

  const withBases = (branch: CodeBranch): string[] => {
    const below = branches.named(branch.base);
    return [branch.sha, ...(below ? withBases(below) : [])];
  };

  const ask = computed((): CodeLogAsk | undefined => {
    const { all, isAll, picked } = branches;
    const open = all.filter((one) => !one.isMain && one.commits).map((one) => one.sha);
    if (isAll) return { ...filter.asked, isAll, tip: open };
    return picked && { ...filter.asked, tip: picked.isMain ? [] : withBases(picked) };
  });
  const stamp = computed(() => {
    const { main } = branches;
    return JSON.stringify([place.folder, place.isShown, main?.sha, main?.commits, ask.value]);
  });

  const { data, refresh } = useApi(
    () =>
      place.at && ask.value && place.isShown && branches.view?.root ? api.code.log(place.at, ask.value) : undefined,
    { immediate: false },
  );
  const { isPending, run: readOlder } = useAction(api.code.log);
  const last = shallowRef<Pick<CodeLogPage, "next">>();

  const rows = computed(() => [...(data.value?.rows ?? []), ...older.value]);
  const next = computed(() => (last.value ?? data.value)?.next);
  const hasMore = computed(() => !!next.value);

  const seen = new Map<string, CodeLogRow>();
  const rowOf = (sha: string): CodeLogRow | undefined => rows.value.find((one) => one.sha === sha) ?? seen.get(sha);
  const people = shallowRef<CodeAuthor[]>([]);
  const meet = (): void => {
    for (const row of rows.value) seen.set(row.sha, row);
    const met = [...seen.values()].map(({ author, maker }) => ({
      name: maker?.face.name ?? author,
      ...filled({ maker }),
    }));
    people.value = uniqBy(met, ({ maker, name }) => maker?.key ?? name).toSorted((a, b) =>
      a.name.localeCompare(b.name),
    );
  };

  const know = (row: CodeLogRow): void => void seen.set(row.sha, row);

  const more = async (): Promise<void> => {
    if (!place.at || !hasMore.value || isPending.value) return;
    const asked = stamp.value;
    const got = await readOlder(place.at, { ...ask.value, skip: next.value });
    if (asked !== stamp.value) return;
    older.value = [...older.value, ...got.rows];
    last.value = got;
  };

  const read = async (): Promise<void> => {
    if (branches.view && !ask.value) return;
    const before = data.value?.rows.at(-1)?.sha;
    await refresh();
    if (before && before === data.value?.rows.at(-1)?.sha) return;
    older.value = [];
    last.value = undefined;
  };

  useEvents().on("git.changed", ({ data: { key } }) => key === place.key && void read());

  watch([stamp, () => branches.view?.root], read, { immediate: true });
  watch(
    () => place.folder,
    () => seen.clear(),
  );
  watch(rows, meet, { immediate: true });

  return { hasMore, know, more, people, rowOf, rows };
});
