<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { DockBand, DockCommand } from "~/composables/dock";
import { ShellRow } from "~~/shared/utils/shell";

const { lit, pinned } = defineProps<{ lit?: DockBand; pinned?: DockCommand }>();

const NAME_CHARS = 40;
const HANDED_CHARS = 8000;

const { draft } = $composer();
const talker = useTalker(() => draft.key ?? "");

const band = computed(() => (lit?.command.from === pinned?.from ? undefined : lit));

const hand = ({ name, printed }: DockCommand): void =>
  draft.attach({
    label: clip(name, NAME_CHARS),
    text: `$ ${name}\n${ShellRow.tail(printed(), HANDED_CHARS) || "(printed nothing)"}`,
  });
</script>

<template>
  <div v-if="draft.key" class="command">
    <div
      v-if="band"
      class="band"
      :data-printed="band.command.hasPrinted"
      :style="{ height: `${band.height}px`, top: `${band.top}px` }"
    >
      <Tooltip
        :label="band.command.hasPrinted ? 'Adds it and what it printed to your message' : 'Adds it to your message'"
      >
        <Button class="ask" size="sm" @click="hand(band.command)" @pointermove.stop>Ask {{ talker.name }}</Button>
      </Tooltip>
    </div>
    <div v-if="pinned" class="pinned">
      <code class="name">{{ pinned.name }}</code>
      <Tooltip v-if="!band" label="Adds it and what it printed to your message">
        <Button class="ask" size="sm" @click="hand(pinned)" @pointermove.stop>Ask {{ talker.name }}</Button>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.command {
  @apply pointer-events-none absolute inset-0 font-sans;
}

.band {
  @apply absolute -inset-x-2 flex items-start justify-end rounded-lg bg-ink/6 px-1 py-0.5 [--ink-fill:var(--line)];
}

.band[data-printed="false"] {
  @apply items-center py-0;
}

.pinned {
  @apply absolute -inset-x-4 -top-2.5 flex h-10 items-center gap-3 border-b border-b-line bg-surface pr-2 pl-4;
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-meta;
}

.ask {
  @apply pointer-events-auto flex-none;
}
</style>
