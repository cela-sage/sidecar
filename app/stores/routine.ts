import type { ComingUp, RoutineAct, RoutineView } from "~~/shared/types/routine";
import type { Reminder } from "~~/shared/types/wait";

export const $routine = defineStore(() => {
  const events = useEvents();
  const { data, isLoaded, refresh } = useApi(api.routine.coming, {
    default: (): ComingUp => ({ reminders: [], routines: [] }),
  });
  const { run: send } = useAction(api.routine.act);
  const { run: sendForget } = useAction(api.wait.forget);
  const opened = ref<string>();

  events.on("routine.changed", () => void refresh());
  events.on("wait.changed", () => void refresh());

  const of = (id: string): RoutineView | undefined => data.value.routines.find((one) => one.id === id);

  const among = (ids: string[]): ComingUp => {
    const isAmong = ({ id }: { id: string }): boolean => ids.includes(id);
    return { reminders: data.value.reminders.filter(isAmong), routines: data.value.routines.filter(isAmong) };
  };

  // What belongs to no project is the user's own, so it stands in every one.
  const inProject = (key: string): ComingUp => {
    const isIn = ({ project = key }: { project?: string }): boolean => project === key;
    return { reminders: data.value.reminders.filter(isIn), routines: data.value.routines.filter(isIn) };
  };

  const hasAny = (key: string): boolean => {
    const { reminders, routines } = inProject(key);
    return reminders.length + routines.length > 0;
  };

  const act = async (id: string, how: RoutineAct): Promise<void> => {
    await send(id, how);
    await refresh();
  };

  const forget = async ({ id }: Reminder): Promise<void> => {
    await sendForget(id);
    await refresh();
  };

  return { act, among, forget, hasAny, inProject, isLoaded, of, opened };
});
