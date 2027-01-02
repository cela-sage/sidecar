export const useCodeTurn = (): Ref<number> => {
  const { place } = $code();
  const turn = ref(0);
  const events = useEvents();
  for (const topic of ["folder.changed", "git.changed"] as const)
    events.on(topic, ({ data }) => {
      if (data.key === place.key) turn.value += 1;
    });
  return turn;
};
