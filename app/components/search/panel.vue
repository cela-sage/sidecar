<script lang="ts" setup>
import { Button, Grow, Icon, IconButton, Tabs, Tooltip } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { SearchKind } from "~/utils/search";

const search = $search();
const artifact = $artifact();
const layout = $layout();

const PANEL_W = 640;
const MARGIN = 16;
const REACH = { x: 4, y: 6 };

const inputEl = useTemplateRef<HTMLInputElement>("input");
watch(inputEl, (el) => (search.inputEl = el ?? undefined), { immediate: true });

const fieldOf = (): HTMLElement | undefined => {
  const field = artifact.isFull ? undefined : document.querySelector<HTMLElement>('[data-region="side-find"]');
  return field?.getClientRects().length ? field : undefined;
};

const at = ref<{ left: string; top: string }>();
watch(
  () => search.isOpen,
  (isOpen) => {
    if (!isOpen) return;
    const box = fieldOf()?.getBoundingClientRect();
    at.value = box
      ? { left: `${box.left - REACH.x}px`, top: `${box.top - REACH.y}px` }
      : { left: `${Math.max(MARGIN, (layout.width - PANEL_W) / 2)}px`, top: `${MARGIN}px` };
  },
  { flush: "pre" },
);

const { foldUp, unfold } = useGrowth((panel) => {
  const field = fieldOf();
  if (!field) return undefined;
  return {
    body: panel.querySelector<HTMLElement>(":scope > .rest") ?? undefined,
    home: Grow.homeOf(field),
    panel,
    trigger: field,
    twin: panel.querySelector<HTMLElement>(":scope > .line") ?? undefined,
  };
});

const KINDS = [
  { id: "all", label: "All" },
  { id: "agents", label: "Agents" },
  { id: "channels", label: "Channels" },
  { id: "decisions", label: "Decisions" },
  { id: "threads", label: "Threads" },
] satisfies { id: SearchKind; label: string }[];

const kinds = computed(() => {
  const a = search.answer;
  if (!a || !search.text.trim() || search.chips.length) return [];
  const counts: Record<SearchKind, number> = {
    all: a.agents.total + a.channels.total + a.decisions.total + a.threads.total,
    agents: a.agents.total,
    channels: a.channels.total,
    decisions: a.decisions.total,
    threads: a.threads.total,
  };
  return KINDS.map(({ id, label }) => ({ id, label, count: counts[id] }));
});

const pickKind = (id?: string): void => {
  search.kind = KINDS.find((one) => one.id === id)?.id ?? "all";
};

const KIND_WORDS: Record<SearchKind, string> = {
  all: "No agent, channel, decision or thread",
  agents: "No agent",
  channels: "No channel",
  decisions: "No decision",
  threads: "No thread",
};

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
    return `No message or decision ${from ? `from ${from} ` : ""}${within ? `in #${within} ` : ""}matches ${q}`;
  }
  return `${KIND_WORDS[search.kind]} matches ${q}`;
});

const hasWiden = computed(() => !!emptyText.value && !!search.chips.length);

const onKey = (event: KeyboardEvent): void => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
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

useShortcuts({}, { dismiss: search.close, layer: Layer.Overlay, when: () => search.isOpen });
</script>

<template>
  <Teleport to="body">
    <div v-if="search.isOpen" aria-hidden="true" class="layer scrim" @click="search.close()" />
    <Transition :css="false" @enter="unfold" @leave="foldUp">
      <div
        v-if="search.isOpen"
        aria-label="Search"
        class="panel ink-float"
        data-region="search-panel"
        role="dialog"
        :style="at"
        @keydown="onKey"
      >
        <div class="line">
          <Icon class="glass" name="search" />
          <span v-for="chip in search.chips" :key="chip.key" class="token">
            <span class="token-key">{{ chip.key }}:</span>
            <span class="token-value">{{ chip.key === "in" ? "#" : "@" }}{{ chip.value }}</span>
          </span>
          <input
            ref="input"
            v-model="search.text"
            aria-expanded="true"
            aria-label="Search"
            class="input"
            placeholder="Search agents, channels, decisions and threads"
            role="combobox"
            spellcheck="false"
          />
        </div>
        <Tooltip v-if="search.text || search.chips.length" class="clear" label="Clear">
          <IconButton
            icon="x"
            label="Clear"
            size="sm"
            @click="
              search.text = '';
              search.chips = [];
            "
          />
        </Tooltip>

        <div class="rest">
          <SearchBand />
          <div v-if="kinds.length" class="kinds">
            <Tabs label="Which kind" :model-value="search.kind" :tabs="kinds" @update:model-value="pickKind" />
          </div>

          <div v-if="search.rows.length" aria-label="Results" class="rows" role="listbox">
            <SearchRow v-for="row in search.rows" :key="row.id" :row="row" />
          </div>

          <div v-if="emptyText" class="empty" role="status">
            <span class="empty-text">{{ emptyText }}</span>
            <Button v-if="hasWiden" size="sm" variant="ghost" @click="search.widen()">Search everywhere</Button>
          </div>

          <div class="foot">
            <span class="key">
              <kbd class="ink-kbd">tab</kbd>
              {{ search.offer ? "take it" : "kind" }}
            </span>
            <span class="spacer" />
            <span class="narrowers">in:#channel · from:@name</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.layer {
  @apply z-40;
}

.panel {
  @apply fixed z-41 flex w-160 flex-col overflow-clip;
  max-height: min(45rem, calc(100vh - --spacing(20)));
}

.line {
  @apply mx-1 my-1.5 box-border flex h-9 flex-none items-center gap-2 pr-9 pl-3 text-ink-tertiary;
}

.clear {
  @apply absolute top-2.5 right-2.5;
}

.rest {
  @apply flex min-h-0 flex-1 flex-col border-t border-t-line;
}

.token {
  @apply flex h-5.5 flex-none items-center rounded-md bg-surface px-1.75 ink-text-meta whitespace-nowrap;
}

.token-key {
  @apply text-ink-secondary;
}

.token-value {
  @apply font-medium text-ink;
}

.input {
  @apply h-full min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}

.kinds {
  @apply flex-none border-b border-b-line px-3 py-2;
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

.foot {
  @apply flex flex-none items-center gap-3.5 border-t border-t-line px-3.5 py-2;
}

.spacer {
  @apply flex-1;
}

.key {
  @apply inline-flex items-center gap-1.5 ink-text-caption text-ink-tertiary;
}

.narrowers {
  @apply ink-text-caption text-ink-tertiary;
}
</style>
