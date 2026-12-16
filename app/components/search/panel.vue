<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { SearchKind } from "~/utils/search-rows";

const search = $search();
const artifact = $artifact();
const layout = $layout();

const PANEL_W = 640;
const MARGIN = 16;

const inputEl = useTemplateRef<HTMLInputElement>("input");
watch(inputEl, (el) => (search.inputEl = el ?? undefined), { immediate: true });

// The panel opens over its field at the field's own left and width, and centred when the field is hidden.
const place = computed(() => {
  const room = layout.width - MARGIN * 2;
  const bar = artifact.isFull ? undefined : document.querySelector(".ink-titlebar__search");
  const box = bar?.getBoundingClientRect();
  if (box) return { left: `${box.left}px`, top: `${box.top}px`, width: `${Math.min(box.width, room)}px` };
  const width = Math.min(PANEL_W, room);
  return { left: `${(layout.width - width) / 2}px`, width: `${width}px` };
});

const state = computed(() => search.answer?.state);
const mbOf = (bytes: number): string => (bytes / 1e6).toFixed(0);

const band = computed(() => {
  const now = state.value;
  if (!now || now.phase === "ready") return undefined;
  if (now.phase === "failed")
    return {
      title: "Search by meaning is off.",
      meta: "",
      text: "The model could not be fetched, so this search runs on words alone.",
      isRetry: true,
    };
  if (now.phase === "model") {
    const meta = now.total ? ` · ${mbOf(now.loaded)} of ${mbOf(now.total)} MB.` : "";
    return {
      title: "Getting the search model",
      meta,
      text: "Words work now, meaning follows.",
      done: now.total ? now.loaded / now.total : 0,
    };
  }
  return {
    title: "Reading your history",
    meta: ` · ${now.done.toLocaleString()} of ${now.total.toLocaleString()}.`,
    text: "Words work now, meaning is still filling in.",
    done: now.total ? now.done / now.total : 0,
  };
});

const KINDS = [
  { id: "all", label: "All" },
  { id: "agents", label: "Agents" },
  { id: "channels", label: "Channels" },
  { id: "threads", label: "Threads" },
] satisfies { id: SearchKind; label: string }[];

const kinds = computed(() => {
  const a = search.answer;
  if (!a || !search.text.trim() || search.chips.length) return [];
  const counts: Record<SearchKind, number> = {
    all: a.agents.total + a.channels.total + a.threads.total,
    agents: a.agents.total,
    channels: a.channels.total,
    threads: a.threads.total,
  };
  return KINDS.map(({ id, label }) => ({ id, label, count: counts[id] }));
});

const emptyText = computed(() => {
  const q = search.text.trim();
  if (!q || search.rows.length || search.offer) return "";
  const a = search.answer;
  if (!a) return "";
  const now = a.state;
  if (now.phase === "reading")
    return `Nothing yet for ${q}, and ${(now.total - now.done).toLocaleString()} of ${now.total.toLocaleString()} are still to read`;
  if (search.chips.length) {
    const from = search.chips.find((one) => one.key === "from")?.value;
    const within = search.chips.find((one) => one.key === "in")?.value;
    return `No message ${from ? `from ${from} ` : ""}${within ? `in #${within} ` : ""}matches ${q}`;
  }
  return `No agent, channel or thread matches ${q}`;
});

const hasWiden = computed(() => !!emptyText.value && !!search.chips.length);

const onKey = (event: KeyboardEvent): void => {
  if (event.key === "Escape") {
    event.preventDefault();
    search.close();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    search.move(event.key === "ArrowDown" ? 1 : -1);
  } else if (event.key === "Enter") {
    event.preventDefault();
    search.pickSelected();
  } else if (event.key === "Tab") {
    event.preventDefault();
    if (search.offer) search.pickSelected();
    else search.stepKind(event.shiftKey ? -1 : 1);
  } else if (event.key === "Backspace" && !search.text && search.chips.length) {
    event.preventDefault();
    search.dropChip();
  }
};
</script>

<template>
  <Teleport to="body">
    <div aria-hidden="true" class="scrim" @click="search.close()" />
    <div aria-label="Search" class="panel" data-region="search-panel" role="dialog" :style="place" @keydown="onKey">
      <div class="input-row">
        <Icon class="glass" name="search" :size="14" />
        <span v-for="chip in search.chips" :key="chip.key" class="token">
          <span class="token-key">{{ chip.key }}:</span
          ><span class="token-value">{{ chip.key === "in" ? "#" : "@" }}{{ chip.value }}</span>
        </span>
        <input
          ref="input"
          v-model="search.text"
          aria-expanded="true"
          aria-label="Search"
          class="input"
          placeholder="Search agents, channels and threads"
          role="combobox"
          spellcheck="false"
        />
        <Tooltip v-if="search.text || search.chips.length" label="Clear"
          ><IconButton
            icon="x"
            label="Clear"
            size="sm"
            @click="
              search.text = '';
              search.chips = [];
            "
        /></Tooltip>
      </div>

      <div v-if="band" class="band" role="status">
        <span v-if="!band.isRetry" aria-hidden="true" class="dot breathe" />
        <span class="band-text">
          <span class="band-title">{{ band.title }}</span
          >{{ band.meta }} {{ band.text }}
        </span>
        <Button v-if="band.isRetry" size="sm" variant="secondary" @click="search.retry()">Retry</Button>
        <span
          v-if="!band.isRetry"
          aria-hidden="true"
          class="progress"
          :style="{ transform: `scaleX(${band.done ?? 0})` }"
        />
      </div>

      <div v-if="kinds.length" aria-label="Which kind" class="kinds" role="radiogroup">
        <button
          v-for="one in kinds"
          :key="one.id"
          :aria-checked="one.id === search.kind"
          class="kind plain-button"
          :data-selected="one.id === search.kind"
          role="radio"
          type="button"
          @click="search.kind = one.id"
        >
          {{ one.label }}<span class="kind-count">{{ one.count }}</span>
        </button>
      </div>

      <div v-if="search.rows.length" aria-label="Results" class="rows" role="listbox">
        <SearchRow v-for="row in search.rows" :key="row.id" :row="row" />
      </div>

      <div v-if="emptyText" class="empty" role="status">
        <span class="empty-text">{{ emptyText }}</span>
        <button v-if="hasWiden" class="widen plain-button" type="button" @click="search.widen()">
          Search everywhere
        </button>
      </div>

      <div class="foot">
        <span class="key"><kbd class="ink-kbd">↑↓</kbd>move</span>
        <span class="key"><kbd class="ink-kbd">↵</kbd>{{ search.offer ? "take it" : "open" }}</span>
        <span class="key"><kbd class="ink-kbd">tab</kbd>{{ search.offer ? "take it" : "kind" }}</span>
        <span class="key"><kbd class="ink-kbd">esc</kbd>close</span>
        <span class="spacer" />
        <span class="narrowers">in:#channel · from:@name</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim {
  @apply fixed inset-0 z-40;
  background: color-mix(in oklch, var(--ink) 12%, transparent);
}

.panel {
  @apply fixed top-1.5 z-41 flex flex-col overflow-hidden bg-surface-raised shadow-float;
  max-height: min(45rem, calc(100vh - --spacing(7)));
}

.input-row {
  @apply box-border flex h-11 flex-none items-center gap-2 border-b border-b-line pr-2.5 pl-3.5;
}

.glass {
  @apply flex-none text-ink-tertiary;
}

.token {
  @apply flex h-5.5 flex-none items-center rounded-md bg-surface-raised px-1.75 ink-text-meta whitespace-nowrap;
}

.token-key {
  @apply text-ink-secondary;
}

.token-value {
  @apply font-medium text-ink;
}

.input {
  @apply h-full min-w-0 flex-1 border-0 bg-transparent ink-text-body outline-none;
}

.band {
  @apply relative box-border flex min-h-9 flex-none items-center gap-2.25 border-b border-b-line bg-surface-raised px-3.5 py-2;
}

.band-text {
  @apply min-w-0 flex-1 ink-text-caption leading-snug text-pretty text-ink-secondary;
}

.band-title {
  @apply font-medium text-ink;
}

.dot {
  @apply block size-1.5 flex-none rounded-full bg-ink-tertiary;
}

.progress {
  @apply absolute right-0 -bottom-px left-0 h-0.5 origin-left bg-invert;
}

.kinds {
  @apply flex flex-none items-center gap-1.5 border-b border-b-line px-3 py-2;
}

.kind {
  @apply inline-flex h-6 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 ink-text-caption font-medium whitespace-nowrap text-ink-secondary;
}

.kind[data-selected="true"] {
  @apply border-ink bg-ink text-canvas;
}

.kind:not([data-selected="true"]):hover {
  @apply text-ink;
}

.kind-count {
  @apply ink-text-meta opacity-70;
}

.rows {
  @apply flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-1.5 pt-0.5 pb-2;
}

.empty {
  @apply flex flex-none flex-col items-start gap-2 px-4.5 py-5;
}

.empty-text {
  @apply ink-text-caption leading-normal text-pretty text-ink-secondary;
}

.widen {
  @apply bg-transparent ink-text-caption font-medium text-ink;
}

.widen:hover {
  @apply underline;
}

/* The panel is as wide as its field, so the narrowing hint keeps its words together on a line of its own when the keys fill the row. */
.foot {
  @apply flex flex-none flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-t-line px-3.5 py-2;
}

.spacer {
  @apply flex-1;
}

.key {
  @apply inline-flex items-center gap-1.5 ink-text-meta text-ink-tertiary;
}

.narrowers {
  @apply ink-text-meta tracking-widest whitespace-nowrap text-ink-tertiary;
}
</style>
