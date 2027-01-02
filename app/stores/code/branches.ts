import { until } from "@vueuse/core";
import type { CodeBranch, CodePull, CodeRef, CodeTree } from "~~/shared/types/code";
import type { CodeAt } from "~~/shared/api/code";
import { $place } from "./place.ts";

export interface BranchIn {
  branch: CodeBranch;
  folder: string;
}

interface Found {
  ref: CodeRef;
  branch?: CodeBranch;
}

const isSame = (one?: CodeRef, other?: CodeRef): boolean => one?.kind === other?.kind && one?.name === other?.name;

export const $branches = defineStore(() => {
  const place = $place();
  const events = useEvents();
  const atOf = (folder: string): CodeAt => ({ folder, project: place.project });
  const views = useApiBook((folder) => api.code.view(atOf(folder)));
  const asked = useApiBook((folder) => api.code.pulls(atOf(folder)));

  const view = computed(() => views.book.value[place.folder]);
  const all = computed(() => view.value?.branches ?? []);
  const refs = computed(() => view.value?.refs ?? []);
  const isAll = computed(() => !!place.left.isAll);
  const trees = computed(() => all.value.flatMap((one) => one.tree ?? []));

  const opened = computed((): CodeTree => {
    const { folder, left } = place;
    const there = (path?: string): CodeTree | undefined => trees.value.find((one) => one.path === path);
    return there(left.tree) ?? there(folder) ?? { changes: [], path: folder, root: view.value?.root ?? folder };
  });
  const isOpened = ({ tree }: CodeBranch): boolean => !!tree && tree.path === opened.value.path;
  const isYours = ({ tree }: CodeBranch): boolean => !!tree && tree.path === place.folder;

  const hasRemote = computed(() => !!view.value?.hasRemote);
  const main = computed(() => all.value.find((one) => one.isMain));
  const named = (name?: string): CodeBranch | undefined => all.value.find((one) => one.name === name);
  const isLocal = (name: string): boolean => refs.value.some((one) => one.kind === "local" && one.name === name);

  const beyond = computed((): CodeRef | undefined => {
    const { ref } = place.left;
    if (!ref || !view.value || isAll.value) return undefined;
    return ref.kind === "local" && named(ref.name) ? undefined : ref;
  });
  const { data: found, refresh: findAgain } = useApi(
    async (): Promise<Found | undefined> => {
      const ref = beyond.value;
      return ref && place.at ? { ref, ...filled({ branch: await api.code.ref(place.at, ref) }) } : undefined;
    },
    { watch: () => JSON.stringify([place.folder, beyond.value]) },
  );
  const isFinding = computed(() => !!beyond.value && !isSame(found.value?.ref, beyond.value));

  const picked = computed((): CodeBranch | undefined => {
    if (isAll.value || isFinding.value) return undefined;
    const held = beyond.value ? found.value?.branch : named(place.left.ref?.name);
    return held ?? all.value.find(isOpened) ?? all.value[0];
  });
  const pickedRef = computed((): CodeRef | undefined => {
    const { name } = picked.value ?? {};
    if (!name) return undefined;
    return found.value?.branch === picked.value && beyond.value ? beyond.value : { kind: "local", name };
  });
  const pullOf = ({ name }: CodeBranch): CodePull | undefined =>
    asked.book.value[place.folder]?.find((one) => one.branch === name);

  const isPicked = (ref: CodeRef): boolean => isSame(beyond.value ?? pickedRef.value, ref);
  const pick = (ref?: CodeRef): void => place.keep(ref ? { isAll: false, ref } : { isAll: true });

  const open = (tree: string): void => place.keep({ tree });

  const refresh = async (): Promise<void> => {
    if (place.isShown) await Promise.all([...place.folders.map(views.read), findAgain()]);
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

  /** The branch an agent works on, in whichever of the project's folders it is. */
  const ofAgent = async (key: string): Promise<BranchIn | undefined> => {
    const seek = (): BranchIn | undefined => {
      for (const folder of [place.folder, ...place.folders]) {
        const branch = views.book.value[folder]?.branches.find((one) => one.agent?.key === key);
        if (branch) return { branch, folder };
      }
      return undefined;
    };
    await until(() => !!seek() || place.folders.every((one) => views.book.value[one])).toBe(true);
    return seek();
  };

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

  return {
    all,
    alsoIn,
    hasRemote,
    isAll,
    isLocal,
    isOpened,
    isPicked,
    isYours,
    main,
    named,
    ofAgent,
    open,
    opened,
    pick,
    picked,
    pickedRef,
    pullOf,
    refresh,
    refs,
    view,
  };
});
