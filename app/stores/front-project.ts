import type { Project } from "~~/shared/types/workstream/state";

// Only opening a place moves the bar, since leaving a board for Org shows a conversation nobody opened.
export const $frontProject = defineStore(() => {
  const sidecar = $sidecar();
  const task = $task();
  const ticket = $ticket();
  const tree = useOrgTree();
  const router = useRouter();
  const saved = $saved();

  // A Chief of Staff stands over the tree's groups, so only its seat says whose it is.
  const conversationOf = (key: string): string | undefined =>
    Org.placeOf(tree.value, key)?.group?.project.key ?? sidecar.sessionOf(key)?.seat?.project;

  const channelOf = (slug: string): string | undefined => sidecar.metaOf(slug)?.task?.project;

  const routed = (): string | undefined => {
    const { key } = router.currentRoute.value.params;
    return typeof key === "string" ? key : undefined;
  };

  const pick = (key: string): void => {
    saved.nav.project = key;
  };

  const follow = (conversation: string): void => {
    const key = conversationOf(conversation);
    if (key) pick(key);
  };

  // A place is taken once its project resolves, so a pull that briefly loses it cannot undo a later pick.
  const opens = (place: () => string | undefined, projectOf: (at: string) => string | undefined): void => {
    let took: string | undefined;
    const resolved = (): string | undefined => {
      const at = place();
      return at ? projectOf(at) : undefined;
    };
    watch(
      [place, resolved],
      ([at, key]) => {
        if (!at) took = undefined;
        if (!key || at === took) return;
        took = at;
        pick(key);
      },
      { immediate: true },
    );
  };

  watch([() => ticket.project, () => ticket.slug], ([key]) => {
    if (key) pick(key);
  });
  opens(() => task.slug, channelOf);
  opens(routed, conversationOf);

  const project = computed(
    (): Project | undefined => task.projects.find((one) => one.key === saved.nav.project) ?? task.projects[0],
  );

  return { follow, project, pick };
});
