import type { LiveSession } from "~~/shared/types/session";

const SETTLED_MS = 20_000;
const FIRST_LOOK_MS = 1500;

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

  // The page's list can be 5 seconds old, so a screen that just closed would read as this command's.
  const confirm = async (key: string): Promise<void> => {
    const fresh = await $fetch<LiveSession[]>("/api/sessions", { query: { scope: "live", key } }).catch(() => []);
    const one = expected.get(key);
    if (!one || fresh.find((session) => session.key === key)?.waitingFor !== "dialog open") return;
    expected.delete(key);
    await show(key, one.name);
  };

  // A command sent mid-turn runs when the turn ends, and a job's status lags by its cache, so a turn counts by the transcript too.
  watch(
    () => sc.sessions.value,
    (sessions) => {
      for (const [key, one] of expected) {
        const session = sessions.find((other) => other.key === key);
        if (session?.waitingFor === "dialog open") void confirm(key);
        else if (busy.keys[key]?.doing || session?.status === "busy" || session?.status === "waiting") {
          one.stirredAt = Date.now();
        } else if (Date.now() - one.stirredAt > SETTLED_MS) expected.delete(key);
      }
    },
  );

  // The poll comes every 5 seconds, which is too long to look at nothing after a command that asks a question.
  const expect = (key: string, name: string): void => {
    expected.set(key, { name, stirredAt: Date.now() });
    setTimeout(() => void confirm(key), FIRST_LOOK_MS);
  };

  return { expect };
});
