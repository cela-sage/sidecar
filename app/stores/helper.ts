import type { Agent } from "@cela/design";
import type { Helper } from "~~/shared/types/helper";

/**
 * The little ones that Chief of Staff and the Project Leads split off for long jobs, each at work, waiting, done or back
 * home. While one leaves or comes back a film draws who it split off, whose real face steps aside for `isParting`.
 */
export const $helper = defineStore(() => {
  const sidecar = $sidecar();
  const { busy } = $conversation();
  const { data: all, refresh } = useApi(api.helper.list, { default: () => [], immediate: false });
  const { run: markSeen } = useAction(api.helper.seen);
  const isParting = ref(false);
  const parted = new Set<string>();
  const onStage = ref<string>();

  // The first job opens the room, which the sidebar and the job's card then name.
  const load = async (): Promise<void> => {
    await refresh();
    const isKnown = ({ room }: Helper): boolean => sidecar.catalogue.some(({ slug }) => slug === room);
    if (!all.value.every(isKnown)) await $task().readTasks();
  };

  const of = (post: string): Helper | undefined => all.value.find(({ id }) => id === post);

  /** Whether a conversation is one of a little one that went home, also while it is still being deleted. */
  const isGone = (key: string): boolean => all.value.some((one) => HelperJob.goneOf(one).includes(key));

  /** A question or a permission prompt holds it, which only its own chat answers. */
  const isHeld = (helper: Helper): boolean => {
    const key = HelperJob.keyOf(helper);
    if (!HelperJob.isOpen(helper)) return false;
    return !!busy.keys[key]?.asking || sidecar.sessions.some((one) => one.key === key && one.status === "waiting");
  };

  const isWaiting = (helper: Helper): boolean => helper.phase === "waiting" || isHeld(helper);

  const stateOf = (helper: Helper): Agent.State => {
    if (isWaiting(helper)) return "needs";
    return HelperJob.isOpen(helper) ? "working" : "idle";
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

  /** Whether a little one's film may play now, one at a time, since each draws who it split off. */
  const takeStage = (key: string): boolean => {
    onStage.value ??= key;
    return onStage.value === key;
  };

  const leaveStage = (key: string): void => {
    if (onStage.value === key) onStage.value = undefined;
  };

  /** The little ones a conversation split off, which only Chief of Staff and a Project Lead do. */
  const startedBy = (key: string): Helper[] => {
    const seat = sidecar.sessionOf(key)?.seat;
    return HelperJob.splits(seat?.role) ? all.value.filter(({ project }) => project === seat?.project) : [];
  };

  return {
    all,
    claim,
    isGone,
    isHeld,
    isParting,
    isWaiting,
    leaveStage,
    load,
    of,
    see,
    startedBy,
    stateOf,
    takeStage,
  };
});
