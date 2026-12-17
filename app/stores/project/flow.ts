import { useWindowSize } from "@vueuse/core";
import type { RuleAddress } from "~~/lib/rule/store";
import type { Project } from "~~/shared/types/workstream/state";

export type FlowStep = "folders" | "face" | "domains" | "rules" | "create";
export type EditTab = "folders" | "face" | "domains" | "rules";
export type FlowPlace =
  | { view: "closed" }
  | { view: "new"; step: FlowStep }
  | { view: "edit"; project: string; tab: EditTab }
  | { view: "onboard"; project: string }
  | { view: "rules"; address: RuleAddress };

const NARROW_PX = 1100;

export const $projectFlow = defineStore(() => {
  const task = $task();
  const chrome = useChrome();
  const { width } = useWindowSize();
  const place = ref<FlowPlace>({ view: "closed" });
  const isRead = ref(false);
  const renamingDomain = ref<string>();
  const isCheckout = ref(false);
  const isDropRefused = ref(false);

  const updateHint = computed(() => (isCheckout.value ? "Run pnpm app:install." : undefined));
  const staleTip = (what: string): string =>
    [`${ShellPicks.staleFor(what)}.`, updateHint.value].filter(Boolean).join(" ");

  const readInstall = async (): Promise<void> => {
    const install = await $fetch<{ isCheckout: boolean }>("/api/projects/install").catch(() => undefined);
    if (install) isCheckout.value = install.isCheckout;
  };
  if (!ShellPicks.canPick()) void readInstall();

  const isNarrow = computed(() => width.value < NARROW_PX);
  const isOpen = computed(() => place.value.view !== "closed");

  const open = (next: FlowPlace): void => {
    place.value = next;
  };

  const openNew = (step: FlowStep = "folders"): void => open({ view: "new", step });
  const openEdit = (project: string, tab: EditTab = "folders"): void => open({ view: "edit", project, tab });
  const openOnboard = (project: string): void => open({ view: "onboard", project });
  const openRules = (address: RuleAddress): void => open({ view: "rules", address });
  const close = (): void => open({ view: "closed" });

  const saveProject = async ({ key, folder: _, ...rest }: Project): Promise<void> => {
    await $fetch(`/api/projects/${encodeURIComponent(key)}`, { body: rest, method: "PUT" });
    await task.reloadProjects();
  };

  const addFolders = async (project: Project): Promise<void> => {
    const picked = await ShellPicks.folders();
    if (!picked.length) return;
    await saveProject({ ...project, folders: [...project.folders, ...picked] }).catch((error: unknown) =>
      chrome.toast(
        withNextStep(
          failLine(error, `The folder was not added to ${project.name}.`),
          "Try again from the project's menu.",
        ),
        "destructive",
      ),
    );
  };

  return {
    addFolders,
    close,
    isDropRefused,
    isNarrow,
    isOpen,
    isRead,
    open,
    openEdit,
    openNew,
    openOnboard,
    openRules,
    place,
    renamingDomain,
    saveProject,
    staleTip,
    updateHint,
  };
});
