<script lang="ts" setup>
import { useIntervalFn, watchDebounced } from "@vueuse/core";
import { Json } from "~~/lib/json";
import { ResumableRow, type ResumableList, type ResumeScope } from "~~/shared/types/resumable";
import type { SheetTab } from "./tabs.vue";

const { conversation, words = "" } = defineProps<{ conversation: string; words?: string }>();
const emit = defineEmits<{ close: [] }>();

type DeepCut = "stopped" | "died";

const TYPING_MS = 120;
const MORE_WITHIN_PX = 240;
const TICK_MS = 1000;
const ROW = ".past";

const forms = $commandForms();

const list = ref<ResumableList>();
const rows = ref<ResumableRow[]>([]);
const scope = ref<ResumeScope>("project");
const query = ref(words);
const isMoreLoading = ref(false);
const deep = ref<{ words: string; found: number; isDone: boolean; cut?: DeepCut; startedAt: number }>();
const elapsed = ref(0);
const box = useTemplateRef<HTMLElement>("box");
const field = useTemplateRef<{ focus: () => void }>("field");

let source: EventSource | undefined;
let asked = 0;

const base = computed(() => `/api/sessions/${encodeURIComponent(conversation)}/resumable`);
const typed = computed(() => query.value.trim());
const counts = computed(() => list.value?.counts);
const scopeCount = computed(() => counts.value?.[scope.value] ?? 0);
const tabs = computed((): SheetTab<ResumeScope>[] => [
  { id: "project", label: "This project", count: counts.value?.project ?? 0 },
  { id: "all", label: "All projects", count: counts.value?.all ?? 0 },
]);
const where = computed(() => (scope.value === "project" ? "this project" : "your projects"));
const isReading = computed(() => !!deep.value && !deep.value.isDone);

const closeSearch = (): void => {
  source?.close();
  source = undefined;
};

const load = async (): Promise<void> => {
  closeSearch();
  deep.value = undefined;
  asked += 1;
  const mine = asked;
  const got = await $fetch<ResumableList>(base.value, { query: { scope: scope.value, query: typed.value } }).catch(
    () => undefined,
  );
  if (mine !== asked || !got) return;
  list.value = got;
  rows.value = got.rows;
};

const more = async (): Promise<void> => {
  if (deep.value || isMoreLoading.value || !list.value || rows.value.length >= list.value.total) return;
  isMoreLoading.value = true;
  const mine = asked;
  const got = await $fetch<ResumableList>(base.value, {
    query: { scope: scope.value, query: typed.value, from: rows.value.length },
  }).catch(() => undefined);
  isMoreLoading.value = false;
  if (mine === asked && got) rows.value = [...rows.value, ...got.rows];
};

const onScroll = ({ target }: Event): void => {
  if (!(target instanceof HTMLElement)) return;
  const { scrollHeight, scrollTop, clientHeight } = target;
  if (scrollHeight - scrollTop - clientHeight < MORE_WITHIN_PX) void more();
};

const readEveryWord = (): void => {
  closeSearch();
  asked += 1;
  rows.value = [];
  deep.value = { words: typed.value, found: 0, isDone: false, startedAt: Date.now() };
  elapsed.value = 0;
  const url = `${base.value}/search?scope=${scope.value}&query=${encodeURIComponent(typed.value)}`;
  source = new EventSource(url);
  source.addEventListener("row", ({ data }: MessageEvent<string>) => {
    const row = Json.parse(ResumableRow, data);
    if (!row) return console.error("The row event carried a row that does not parse", data);
    rows.value = [...rows.value, row].toSorted((a, b) => b.at - a.at);
    if (deep.value) deep.value.found += 1;
  });
  source.addEventListener("done", finish);
  source.addEventListener("error", () => cutShort("died"));
};

const finish = (): void => {
  closeSearch();
  if (deep.value) deep.value.isDone = true;
};

const cutShort = (cut: DeepCut): void => {
  finish();
  if (deep.value) deep.value.cut = cut;
};

const stop = (): void => cutShort("stopped");

const nothingFound = computed(() => {
  if (deep.value?.cut === "stopped") return "You stopped it before it found any.";
  if (deep.value?.cut === "died") return "It stopped early, before it found any.";
  return `Nothing in ${where.value} holds it.`;
});

const deepNote = computed(() => {
  if (isReading.value) return `Reading every word · ${elapsed.value} s`;
  if (deep.value && !deep.value.found) return undefined;
  if (deep.value?.cut === "stopped") return `Stopped, with ${deep.value.found} so far.`;
  if (deep.value?.cut === "died") return `It stopped early, with ${deep.value.found} so far.`;
  if (deep.value) return `${deep.value.found} of ${scopeCount.value} conversations hold it.`;
  if (!typed.value || !list.value) return undefined;
  return rows.value.length
    ? "Titles, branches, folders and prompts so far."
    : `Every word of ${scopeCount.value} conversations takes a few seconds.`;
});

useIntervalFn(() => {
  if (deep.value) elapsed.value = Math.round((Date.now() - deep.value.startedAt) / 1000);
}, TICK_MS);

onMounted(load);
onBeforeUnmount(closeSearch);
watch(scope, load);
watchDebounced(
  query,
  () => {
    if (deep.value?.words !== typed.value) void load();
  },
  { debounce: TYPING_MS },
);

const moveFocus = (step: number, { target }: Partial<Pick<Event, "target">> = {}): void => {
  const all = [...(box.value?.querySelectorAll<HTMLElement>(ROW) ?? [])];
  const at = target instanceof HTMLElement ? all.indexOf(target) : -1;
  if (at + step < 0) field.value?.focus();
  else all[at + step]?.focus();
};
</script>

<template>
  <ConversationSheetFrame meta="newest first" title="Resume" @close="emit('close')">
    <template #head>
      <ConversationSheetSearch
        ref="field"
        v-model="query"
        placeholder="Search titles, branches, folders and prompts"
        @keydown.down.prevent="moveFocus(1)"
        @keydown.enter.prevent="moveFocus(1)"
      />
      <ConversationSheetTabs v-model="scope" label="Which ones" :tabs="tabs" />
    </template>

    <ConversationSheetNote v-if="!list">Reading your conversations.</ConversationSheetNote>
    <ConversationSheetNote v-else-if="!rows.length && !typed"
      >No conversations found in {{ where }}.</ConversationSheetNote
    >
    <ConversationSheetNote v-else-if="!rows.length && !deep">
      Nothing in the titles, branches, folders or prompts of {{ where }}.
    </ConversationSheetNote>
    <ConversationSheetNote v-else-if="!rows.length && deep?.isDone">{{ nothingFound }}</ConversationSheetNote>
    <ConversationSheetBody v-else @scroll.passive="onScroll">
      <div ref="box" @keydown.down.prevent="moveFocus(1, $event)" @keydown.up.prevent="moveFocus(-1, $event)">
        <ConversationSheetResumeRow
          v-for="row in rows"
          :key="row.key"
          :row="row"
          :shows-folder="scope === 'all'"
          @open="forms.openPast(row, 'open')"
          @read="forms.openPast(row, 'read')"
          @resume="forms.openPast(row, 'resume')"
        />
      </div>
    </ConversationSheetBody>

    <div v-if="deepNote" class="deep">
      <span class="deep-note" :class="{ shimmer: isReading }" role="status">{{ deepNote }}</span>
      <UiButton
        v-if="isReading"
        data-tip="Stops reading, and the rows so far stay"
        size="xs"
        variant="outline"
        @click="stop"
      >
        Stop
      </UiButton>
      <UiButton
        v-else-if="!deep"
        data-tip="Reads every transcript here, on this machine"
        size="xs"
        variant="outline"
        @click="readEveryWord"
      >
        Search every word
      </UiButton>
    </div>
  </ConversationSheetFrame>
</template>

<style scoped>
.deep {
  @apply flex min-h-11.5 flex-none items-center gap-2.5 border-t border-line px-4 py-2;
}

.deep-note {
  @apply min-w-0 flex-1 ink-text-caption text-ink-secondary;
}
</style>
