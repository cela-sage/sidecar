import { useIntervalFn } from "@vueuse/core";

const WATCH_MS = 3000;

export const $offline = defineStore(() => {
  let slug = "";
  const { data: states, refresh: load } = useApi(() => (slug ? api.workstream.offline(slug) : undefined), {
    default: () => ({ going: [], held: [], kept: {}, refused: {} }),
    immediate: false,
  });
  const { run: putToSleep } = useAction(api.workstream.putToSleep);
  const { run: keepAwake } = useAction(api.workstream.keepAwake);

  const watching = useIntervalFn(() => void load(), WATCH_MS, { immediate: false });
  watch(
    () => states.value.going.length + states.value.held.length,
    (open) => (open ? watching.resume() : watching.pause()),
  );

  const sync = async (named: string): Promise<void> => {
    slug = named;
    await load();
  };

  // Each press hands its failure back as a sentence, for the card that holds the button to show.
  const press = (named: string, key: string): Promise<string | undefined> =>
    failureOf(
      async () => {
        await putToSleep(named, key);
        await sync(named);
      },
      (error) => withNextStep(failLine(error, "Could not put it to sleep"), "Press Put to sleep again in a moment."),
    );

  const keepOnline = async (named: string, key: string): Promise<string | undefined> => {
    const failure = await failureOf(
      () => keepAwake(named, key),
      (error) => withNextStep(failLine(error, "It is still held"), "Press Keep awake again in a moment."),
    );
    await sync(named);
    return failure;
  };

  return { keepOnline, press, states, sync };
});
