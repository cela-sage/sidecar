import type { Helper } from "~~/shared/types/helper";

/**
 * The little ones Chief of Staff split off for long jobs, each at work, done or back home. While one leaves or comes
 * back a film draws Chief of Staff, so its real face steps aside for `isParting`.
 */
export const $helper = defineStore(() => {
  const sc = useSidecar();
  const busy = $busy();
  const { data: all, refresh } = useApi(api.helper.list, { default: () => [], immediate: false });
  const { run: markSeen } = useAction(api.helper.seen);
  const isParting = ref(false);
  const parted = new Set<string>();

  // The first job opens the room, which the sidebar and the job's card then name.
  const load = async (): Promise<void> => {
    await refresh();
    const isKnown = ({ room }: Helper): boolean => sc.catalogue.value.some(({ slug }) => slug === room);
    if (!all.value.every(isKnown)) await $task().readTasks();
  };

  const of = (post: string): Helper | undefined => all.value.find(({ id }) => id === post);

  /** Whether a conversation is a little one's, whose files its thread already shows. */
  const isAny = (key: string | undefined): boolean => !!key && all.value.some(({ keys }) => keys.includes(key));

  const isWaiting = (helper: Helper): boolean => {
    const key = HelperJob.keyOf(helper);
    if (helper.phase !== "working") return false;
    return !!busy.keys[key]?.asking || sc.sessions.value.some((one) => one.key === key && one.status === "waiting");
  };

  /** Says the user has read the result, which sends the little one home. */
  const see = async ({ id, phase }: Helper): Promise<void> => {
    if (phase === "done") await markSeen(id).catch(load);
  };

  /** Each little one is seen to leave once, in whichever chat shows it first. */
  const claim = (key: string): boolean => {
    if (parted.has(key)) return false;
    parted.add(key);
    return true;
  };

  return { all, claim, isAny, isParting, isWaiting, load, of, see };
});
