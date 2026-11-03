const SETTLED_MS = 20_000;

interface Expected {
  name: string;
  stirredAt: number;
}

// A screen in a background session holds every later message until someone presses Esc there, and each Claude Code release can add a command no list knows.
export const $commandScreen = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const dock = $dock();
  const busy = $busy();
  const expected = new Map<string, Expected>();

  const expect = (key: string, name: string): void => {
    expected.set(key, { name, stirredAt: Date.now() });
  };

  const show = async (key: string, name: string): Promise<void> => {
    const isOpen = await dock.attach(key).then(
      () => true,
      (error: unknown) => {
        chrome.toast(failReason(error) ?? `/${name} opened a screen, and the terminal did not open`, "destructive");
        return false;
      },
    );
    if (isOpen) chrome.toast(`/${name} opened a screen, so it is in the terminal below`, "success");
  };

  // A command sent mid-turn runs when the turn ends, and a job's status lags by its cache, so a turn counts by the transcript too.
  watch(
    () => sc.sessions.value,
    (sessions) => {
      for (const [key, one] of expected) {
        const session = sessions.find((other) => other.key === key);
        if (session?.waitingFor === "dialog open") {
          expected.delete(key);
          void show(key, one.name);
        } else if (busy.keys[key]?.doing || session?.status === "busy" || session?.status === "waiting") {
          one.stirredAt = Date.now();
        } else if (Date.now() - one.stirredAt > SETTLED_MS) expected.delete(key);
      }
    },
  );

  return { expect };
});
