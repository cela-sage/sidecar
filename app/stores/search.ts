import { useIntervalFn } from "@vueuse/core";
import type { AgentResult } from "~~/shared/types/search";
import type { Chip, SearchKind, SearchRow } from "~/utils/search";

const DEBOUNCE_MS = 60;
const POLL_MS = 1500;
const KINDS: readonly SearchKind[] = ["all", "agents", "channels", "decisions", "threads"];

export const $search = defineStore(() => {
  const sidecar = $sidecar();
  const nav = $nav();
  const channel = $channel();
  const task = $task();
  const isOpen = ref(false);
  const text = ref("");
  const chips = ref<Chip[]>([]);
  const kind = ref<SearchKind>("all");
  const selected = ref(0);
  const inputEl = shallowRef<HTMLInputElement>();

  const q = computed(() =>
    [...chips.value.map((one) => `${one.key}:${one.key === "in" ? "#" : "@"}${one.value}`), text.value]
      .join(" ")
      .trim(),
  );

  const isTyped = computed(() => !!text.value.trim());

  const here = computed(() => chips.value.find((one) => one.key === "in")?.value ?? task.slug);

  const { data: answer, refresh: ask } = useApi(
    () => (isTyped.value || chips.value.length ? api.search.ask(q.value) : undefined),
    { debounce: DEBOUNCE_MS, immediate: false, watch: [q, kind] },
  );

  const offer = computed(() => SearchRows.offerOf(text.value));

  const rows = computed<SearchRow[]>(() =>
    SearchRows.of({
      offer: offer.value,
      isTyped: isTyped.value,
      chips: chips.value,
      kind: kind.value,
      answer: answer.value,
      recent: nav.recent,
      sessions: sidecar.sessions,
      catalogue: sidecar.catalogue,
      here: task.slug,
      members: channel.room?.members ?? [],
      roomSlug: channel.room?.slug,
    }),
  );

  const picks = computed(() => rows.value.filter((one) => one.selectable));

  const clearSelection = (): void => {
    selected.value = 0;
  };

  watch([text, chips, kind], clearSelection);
  watch(picks, (now) => {
    selected.value = Math.min(selected.value, Math.max(now.length - 1, 0));
  });

  const { pause, resume } = useIntervalFn(() => void ask(), POLL_MS, { immediate: false });
  watchEffect(() => {
    const phase = answer.value?.state.phase;
    if (isOpen.value && phase && phase !== "ready") resume();
    else pause();
  });

  const { run: wake } = useAction(() => api.search.ask(""));

  const open = async (): Promise<void> => {
    $settings().close();
    isOpen.value = true;
    void wake().catch(() => undefined);
    await nextTick();
    inputEl.value?.focus();
    inputEl.value?.select();
    void ask();
  };

  const close = (): void => {
    isOpen.value = false;
  };

  const move = (by: 1 | -1): void => {
    const count = picks.value.length;
    if (count) selected.value = (selected.value + by + count) % count;
  };

  const stepKind = (by: 1 | -1): void => {
    if (!isTyped.value || chips.value.length) return;
    const at = KINDS.indexOf(kind.value);
    kind.value = KINDS[(at + by + KINDS.length) % KINDS.length] ?? "all";
  };

  const take = (chip: Chip): void => {
    chips.value = [...chips.value.filter((one) => one.key !== chip.key), chip];
    text.value = SearchRows.withoutOffer(text.value);
    kind.value = "all";
    inputEl.value?.focus();
  };

  const dropChip = (): void => {
    chips.value = chips.value.slice(0, -1);
  };

  const widen = (): void => {
    chips.value = [];
  };

  const OPEN: { [T in SearchRow["type"]]?: (row: Extract<SearchRow, { type: T }>) => void } = {
    agent: ({ result }) => nav.go({ kind: "conversation", key: result.key }),
    channel: ({ result }) => nav.go({ kind: "channel", slug: result.slug }),
    decision: ({ result }) => nav.go({ kind: "channel", slug: result.slug }),
    thread: ({ result }) =>
      result.kind === "dm"
        ? channel.land({
            slug: SearchRows.slugOf(result, here.value),
            pair: SearchRows.pairOf(result),
            dm: result.at,
          })
        : channel.land({
            slug: result.slug,
            post: result.post,
            ...(result.replies ? { thread: result.root } : {}),
          }),
    place: ({ place }) => nav.go(place),
  };

  const openRow = <T extends SearchRow["type"]>(type: T, row: Extract<SearchRow, { type: T }>): boolean => {
    const opener: ((one: Extract<SearchRow, { type: T }>) => void) | undefined = OPEN[type];
    if (!opener) return false;
    opener(row);
    return true;
  };

  const pick = (row: SearchRow): void => {
    if (row.type === "offer") return take(row.chip);
    if (row.type === "more") {
      kind.value = row.kind;
      return;
    }
    if (!openRow(row.type, row)) return;
    close();
  };

  const askAgent = (result: AgentResult): void => {
    if (!result.knows) return;
    channel.land({ slug: result.knows.slug, asking: `@${result.name}` });
    close();
  };

  const pickSelected = (): void => {
    const row = picks.value[selected.value];
    if (row) pick(row);
  };

  const isSelected = (row: SearchRow): boolean => picks.value[selected.value]?.id === row.id;

  const { run: retry } = useAction(api.search.rebuild);

  return {
    answer,
    askAgent,
    chips,
    close,
    dropChip,
    here,
    inputEl,
    isOpen,
    isSelected,
    kind,
    move,
    offer,
    open,
    pick,
    pickSelected,
    retry,
    rows,
    stepKind,
    text,
    widen,
  };
});
