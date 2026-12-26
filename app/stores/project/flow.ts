import { Space } from "@cela/design";
import type { Topics } from "~~/shared/types/events";
import type { Project } from "~~/shared/types/workstream/state";
import type { DraftStep, FlowStep } from "~/utils/project";
import { $editor } from "./editor.ts";

export type FlowPlace = { view: "closed" } | { view: "new"; step: DraftStep };

/** The last screen waits for the window it opens into, then plays the opening over it. */
export type OpeningPhase = "idle" | "landing" | "opening";

/** What the ink is drawing over the stage. */
export type StageFilm = "create" | "domains" | "lead" | "name" | "reading" | "teams";

const BEFORE: Partial<Record<FlowStep, DraftStep>> = {
  chart: "folders",
  name: "voices",
  reading: "folders",
  running: "name",
  voices: "chart",
};

export const $flow = defineStore(() => {
  const task = $task();
  const editor = $editor();
  const { status } = $setup();
  const toasts = $toasts();
  const place = ref<FlowPlace>({ view: "closed" });
  const isRead = ref(false);
  const isFirst = ref(false);
  const isFirstSeen = ref(false);
  const phase = ref<OpeningPhase>("idle");
  const renamingDomain = ref<string>();
  const { data: running } = useApi(() => (ShellPicks.canPick() ? undefined : api.build.running()));
  const { run: sendProject } = useAction(api.project.save);
  const isDropRefused = ref(false);
  const filming = ref<StageFilm>();
  const isDone = ref(false);

  const updateHint = computed(() => (running.value?.isCheckout ? "Run pnpm app:install." : undefined));
  const staleTip = (what: string): string =>
    [`${ShellPicks.staleFor(what)}.`, updateHint.value].filter(Boolean).join(" ");

  const isOpen = computed(() => place.value.view !== "closed");
  const holdsStage = computed(() => isOpen.value || isFirst.value);
  const isShown = computed(() => holdsStage.value || !isRead.value);
  const covers = computed(() => holdsStage.value && phase.value === "idle");
  const coversBar = computed(() => holdsStage.value && phase.value !== "opening");
  const step = computed((): FlowStep | undefined => {
    if (place.value.view === "closed") return undefined;
    return place.value.step === "folders" && status.isNeeded ? "setup" : place.value.step;
  });

  const show = (next: DraftStep): void => {
    editor.draft.step = next;
    place.value = { step: next, view: "new" };
  };

  /** Goes to a step. Everyone on the stage walks there, so only the way in from outside is the page's to move. */
  const goTo = async (next: DraftStep): Promise<void> => {
    if (step.value === next) return;
    if (step.value) return show(next);
    await Space.move(() => show(next));
  };

  // Nothing is made by the draft of a project, so one left while it starts goes back to the step before that.
  const stepLeft = (): DraftStep => {
    const { domains, isAwaiting, step: left } = editor.draft;
    if (isAwaiting) return "reading";
    if (!domains.length || left === "reading") return "folders";
    return left === "running" ? "name" : left;
  };

  const openNew = (): void => {
    $settings().close();
    show(stepLeft());
  };
  const close = (): void => {
    place.value = { view: "closed" };
  };
  /** The project runs, so the stage opens into its window. */
  const finish = (): void => {
    isDone.value = true;
  };
  const forget = (): void => {
    isDone.value = false;
    close();
  };

  /** One step back, and out to where it was opened from on the first. */
  const goBack = async (): Promise<void> => {
    const before = step.value && BEFORE[step.value];
    if (before) return goTo(before);
    await Space.move(close);
  };

  const saveProject = async ({ key, folder: _, ...rest }: Project): Promise<void> => {
    await sendProject(key, rest);
    await task.reloadProjects();
  };

  const addFolders = async (project: Project): Promise<void> => {
    const picked = await ShellPicks.folders();
    if (!picked.length) return;
    await saveProject({ ...project, folders: [...project.folders, ...picked] }).catch((error: unknown) =>
      toasts.show(
        withNextStep(
          failLine(error, `The folder was not added to ${project.name}.`),
          "Try again from the project's menu.",
        ),
        "destructive",
      ),
    );
  };

  /** An agent was asked for a project, or for more folders in one. */
  const heard = ({ project: key }: Topics["project.asked"]): void => {
    const project = task.projects.find((one) => one.key === key);
    if (project) void addFolders(project);
    else openNew();
  };

  return {
    addFolders,
    close,
    covers,
    coversBar,
    filming,
    finish,
    forget,
    goBack,
    goTo,
    heard,
    isDone,
    isDropRefused,
    isFirst,
    isFirstSeen,
    isOpen,
    isRead,
    isShown,
    openNew,
    phase,
    place,
    renamingDomain,
    staleTip,
    step,
    updateHint,
  };
});
