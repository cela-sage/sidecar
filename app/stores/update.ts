import type { AppUpdate } from "~~/shared/types/update";

const UNSAVED = "Save the file you are editing first, since a restart would lose it.";

/** Sidecar's own next version, which only the desktop app can fetch and start. */
export const $update = defineStore(() => {
  const shell = sidecarShell().update;
  const told = ref<AppUpdate>();
  const held = ref<string>();

  const version = computed(() => (told.value?.step.kind === "off" ? undefined : told.value?.version));
  const next = computed((): NextVersion | undefined => {
    const said = told.value && UpdateWords.nextOf(told.value.step);
    return said && held.value ? { ...said, line: held.value } : said;
  });

  const hear = (update: AppUpdate): void => {
    told.value = update;
    held.value = undefined;
  };

  // Whatever holds unsaved words objects to the window closing, so asking it first keeps them.
  const isUnsaved = (): boolean => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

  const press = (): void => {
    const does = next.value?.press?.does;
    const closes = does === "go" && told.value?.step.kind !== "available";
    held.value = closes && isUnsaved() ? UNSAVED : undefined;
    if (does && !held.value) shell?.press(does);
  };

  const look = (): Promise<string | undefined> =>
    failureOf(
      async () => shell?.look(),
      () => "Sidecar could not look for a newer version. Check your connection and try again.",
    );

  const listen = async (): Promise<void> => {
    shell?.onTold(hear);
    if (shell) hear(await shell.tell());
  };
  void listen();

  return { look, next, press, version };
});
