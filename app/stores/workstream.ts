import { useLocalStorage } from "@vueuse/core";
import { isEqual } from "es-toolkit";
import type { ReviewThread } from "~~/shared/types/artifact";
import type { Topics } from "~~/shared/types/events";
import type { HistoryEntry, TaskDecided } from "~~/shared/types/workstream/history";
import type { TaskState } from "~~/shared/types/workstream/state";
import { Parts, type Part } from "~~/shared/utils/parts";
import type { Decision } from "~/composables/api/workstream";

export type TaskFace = "document" | "history";

interface TaskAbout {
  asks: ReviewThread[];
  entries: HistoryEntry[];
  parts: Part[];
}

export interface ShowOptions {
  slug: string;
  edit?: boolean;
}

export const $task = defineStore(() => {
  const sc = useSidecar();
  const {
    data: projects,
    isLoaded: areProjectsLoaded,
    refresh: reloadProjects,
  } = useApi(api.project.list, { default: () => [], immediate: false });
  const isEditing = ref(false);
  const tuneAsks = ref(0);
  const slug = ref<string>();
  const face = ref<TaskFace>("document");
  const editsNext = ref<string>();
  const describing = ref<string>();
  const {
    clear: clearAbout,
    data: about,
    refresh,
  } = useApi(
    () => {
      const at = slug.value;
      const gather = async (from: string): Promise<TaskAbout> => {
        const [entries, detail, source] = await Promise.all([
          api.workstream.history(from).catch(() => []),
          api.artifact.read(from).catch(() => undefined),
          api.artifact.source(from).catch(() => undefined),
        ]);
        return {
          asks: (detail?.threads ?? []).filter((thread) => !!thread.ask),
          entries,
          parts: source && "text" in source ? Parts.of(source.text) : [],
        };
      };
      return at ? gather(at) : undefined;
    },
    { default: () => ({ asks: [], entries: [], parts: [] }), immediate: false },
  );
  const asks = computed(() => about.value.asks);
  const entries = computed(() => about.value.entries);
  const parts = computed(() => about.value.parts);
  const {
    clear: clearStands,
    data: stands,
    isPending: isStanding,
    refresh: stand,
  } = useApi(() => (slug.value ? api.workstream.stands(slug.value).catch(() => undefined) : undefined), {
    immediate: false,
  });
  const { run: readCatalogue } = useAction(api.artifact.list);
  const { run: sendDecision } = useAction(api.workstream.decide);
  const { run: sendMove } = useAction(api.workstream.move);
  const { run: saveDescription } = useAction(api.workstream.describe);
  const picked = ref(-1);
  const onlyDecisions = ref(false);
  const hasRail = useLocalStorage("sc:task-rail", true);

  const loadProjects = async (): Promise<void> => {
    if (!projects.value.length) await reloadProjects();
  };

  // The poll brings the same list nearly every time, and assigning it redraws everything that reads the tree.
  const readTasks = async (): Promise<void> => {
    const fresh = await readCatalogue().catch(() => undefined);
    if (fresh && !isEqual(fresh, toRaw(sc.catalogue.value))) sc.catalogue.value = fresh;
  };

  const askTune = (): void => {
    tuneAsks.value += 1;
  };

  const open = async (next: string): Promise<void> => {
    if (slug.value !== next) {
      slug.value = next;
      face.value = "document";
      clearAbout();
      clearStands();
      picked.value = -1;
      onlyDecisions.value = false;
    }
    await refresh();
  };

  const close = (): void => {
    slug.value = undefined;
    isEditing.value = false;
  };

  const takeEdit = (at: string): boolean => {
    const wanted = editsNext.value === at;
    if (wanted) editsNext.value = undefined;
    return wanted;
  };

  const show = ({ slug: next, edit = false }: ShowOptions): void => {
    if (edit) editsNext.value = next;
    void open(next);
  };

  const decide = async (thread: string, answer: Decision): Promise<TaskDecided> => {
    const decided = await sendDecision(slug.value ?? "", { thread, ...answer });
    await refresh();
    return decided;
  };

  const move = async (at: string, state: TaskState): Promise<void> => {
    await sendMove(at, state);
    await Promise.all([readTasks(), refresh()]);
  };

  const describe = async (at: string, description: string): Promise<void> => {
    await saveDescription(at, description);
    await Promise.all([readTasks(), at === slug.value ? refresh() : undefined]);
  };

  return {
    areProjectsLoaded,
    askTune,
    asks,
    close,
    decide,
    describe,
    describing,
    entries,
    face,
    hasRail,
    isEditing,
    isStanding,
    loadProjects,
    reloadProjects,
    move,
    onlyDecisions,
    open,
    parts,
    picked,
    projects,
    readTasks,
    refresh,
    show,
    slug,
    stand,
    stands,
    takeEdit,
    tuneAsks,
  };
});

export const $raised = defineStore(() => {
  const {
    data: summaries,
    isLoaded,
    refresh: load,
  } = useApi(api.channel.all, { default: () => ({}), immediate: false });

  const slugs = computed(() => Object.entries(summaries.value).flatMap(([slug, one]) => (one.raised ? [slug] : [])));

  const heard = ({ slug, ...one }: Topics["channel.changed"]): void => {
    summaries.value = { ...summaries.value, [slug]: one };
  };

  return { heard, isLoaded, load, slugs, summaries };
});
