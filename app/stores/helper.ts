import type { Agent } from "@cela/design";
import type { Helper } from "~~/shared/types/helper";

export const $helper = defineStore(() => {
  const sidecar = $sidecar();
  const { busy } = $conversation();
  const { data: all, refresh } = useApi(api.helper.list, { default: () => [], immediate: false });
  const { run: markSeen } = useAction(api.helper.seen);
  const isParting = ref(false);
  const parted = new Set<string>();
  const onStage = ref<string>();

  const load = async (): Promise<void> => {
    await refresh();
    const isKnown = ({ room }: Helper): boolean => sidecar.catalogue.some(({ slug }) => slug === room);
    if (!all.value.every(isKnown)) await $task().readTasks();
  };

  const of = (post: string): Helper | undefined => all.value.find(({ id }) => id === post);

  const isGone = (key: string): boolean => all.value.some((one) => HelperJob.goneOf(one).includes(key));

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

  const see = async ({ id, phase }: Helper): Promise<void> => {
    if (phase === "done") await markSeen(id).catch(load);
  };

  const claim = (key: string): boolean => {
    if (parted.has(key)) return false;
    parted.add(key);
    return true;
  };

  const takeStage = (key: string): boolean => {
    onStage.value ??= key;
    return onStage.value === key;
  };

  const leaveStage = (key: string): void => {
    if (onStage.value === key) onStage.value = undefined;
  };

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
