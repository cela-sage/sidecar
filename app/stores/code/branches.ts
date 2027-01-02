import type { CodeBranch, CodePull, CodeTree } from "~~/shared/types/code";
import { $place } from "./place.ts";

const ALL = "all";

export const $branches = defineStore(() => {
  const place = $place();
  const events = useEvents();
  const atOf = (folder: string): { folder: string; project: string } => ({ folder, project: place.project });
  const views = useApiBook((folder) => api.code.view(atOf(folder)));
  const asked = useApiBook((folder) => api.code.pulls(atOf(folder)));

  const view = computed(() => views.book.value[place.folder]);
  const all = computed(() => view.value?.branches ?? []);
  const isAll = computed(() => place.left.branch === ALL);
  const trees = computed(() => all.value.flatMap((one) => one.tree ?? []));

  const mine = computed((): CodeTree => {
    const { folder, left } = place;
    const there = (path?: string): CodeTree | undefined => trees.value.find((one) => one.path === path);
    return there(left.tree) ?? there(folder) ?? { changes: [], path: folder, root: view.value?.root ?? folder };
  });
  const isMine = (branch: CodeBranch): boolean => !!branch.tree && branch.tree.path === mine.value.path;

  const hasRemote = computed(() => !!view.value?.hasRemote);
  const main = computed(() => all.value.find((one) => one.isMain));
  const named = (name?: string): CodeBranch | undefined => all.value.find((one) => one.name === name);
  const picked = computed(() =>
    isAll.value ? undefined : (named(place.left.branch) ?? all.value.find(isMine) ?? all.value[0]),
  );
  const pullOf = ({ name }: CodeBranch): CodePull | undefined =>
    asked.book.value[place.folder]?.find((one) => one.branch === name);

  const pick = (branch?: CodeBranch): void => place.keep({ branch: branch?.name ?? ALL });

  const moveTo = (tree: string): void => place.keep({ tree });

  const refresh = async (): Promise<void> => {
    if (place.isShown) await Promise.all(place.folders.map(views.read));
  };

  // Agents give a change that spans two folders one branch name in both.
  const alsoIn = ({ isMain, name }: CodeBranch): string | undefined =>
    isMain
      ? undefined
      : place.folders.find(
          (one) =>
            one !== place.folder &&
            views.book.value[one]?.branches.some((other) => other.name === name && other.commits),
        );

  const readPulls = (): void => {
    if (place.isShown && place.folder) void asked.read(place.folder);
  };

  for (const topic of ["folder.changed", "git.changed"] as const)
    events.on(topic, ({ data }) => data.key === place.key && void refresh());
  events.on("pull.changed", readPulls);
  events.onReady(refresh);
  watch([() => place.isShown, () => place.folder], refresh, { immediate: true });
  watch(
    () => [place.isShown, ...all.value.map((one) => one.sha)].join(" "),
    () => view.value && readPulls(),
    { immediate: true },
  );

  return { all, alsoIn, hasRemote, isAll, isMine, main, mine, moveTo, named, pick, picked, pullOf, refresh, view };
});
