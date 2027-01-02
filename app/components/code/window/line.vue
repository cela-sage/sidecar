<script lang="ts" setup>
import { Badge, FileIcon, Icon, Tooltip } from "@cela/design";
import type { CodeAgent } from "~~/shared/types/code";

const { graph, isFirst, isLast, isPicked, line } = defineProps<{
  graph?: CodeGraphRow;
  isFirst: boolean;
  isLast: boolean;
  isPicked: boolean;
  line: CodeLine;
}>();

const emit = defineEmits<{ press: [] }>();

const { branches } = $code();

const maker = computed((): CodeAgent | undefined => {
  if (line.kind === "commit") return line.row.maker;
  return line.kind === "work" ? line.branch.agent : undefined;
});
const who = computed(() => maker.value?.face.name ?? (line.kind === "commit" ? line.row.author : "You"));
const changes = computed(() => (line.kind === "work" ? (line.branch.tree?.changes ?? []) : []));
const branchName = computed(() => {
  if (!branches.isAll || line.kind === "label") return undefined;
  const isTip = line.kind === "work" || line.branch?.sha === line.id;
  return isTip && !line.branch?.isMain ? line.branch?.name : undefined;
});
</script>

<template>
  <div
    class="line"
    role="listitem"
    :data-dim="line.kind === 'commit' && !!line.isDim && !isPicked"
    :data-first="isFirst"
    :data-last="isLast"
    :data-picked="isPicked"
  >
    <svg class="graph" :height="CodeGraph.HEIGHT" :width="graph?.width" aria-hidden="true">
      <path
        v-for="stroke in graph?.strokes"
        :key="stroke.d"
        class="stroke"
        :d="stroke.d"
        :data-dashed="stroke.isDashed"
        :style="{ '--hue': CodeLook.hueOf(stroke.of?.agent) }"
      />
      <circle
        v-if="line.kind !== 'label'"
        class="dot"
        :cx="graph?.x"
        :cy="CodeGraph.HEIGHT / 2"
        :data-open="line.kind === 'work'"
        r="4.5"
        :style="{ '--hue': CodeLook.hueOf(maker) }"
      />
    </svg>
    <span v-if="line.kind === 'label'" class="label">{{ line.text }}</span>
    <button v-else class="press plain-button focusable" type="button" :aria-pressed="isPicked" @click="emit('press')">
      <template v-if="line.kind === 'work'">
        <FileIcon v-if="changes.length === 1" :name="changes[0]?.path" />
        <span class="subject">
          {{ changes.length === 1 ? basename(changes[0]?.path ?? "") : plural(changes.length, "file") }}
          <span class="quiet">not committed</span>
        </span>
      </template>
      <CodeSubject v-else class="subject" :text="line.row.subject" />
      <Badge v-if="branchName">{{ branchName }}</Badge>
      <span class="space" />
      <template v-if="line.kind === 'commit'">
        <span v-for="tag in line.row.tags" :key="tag" class="tag">
          <Icon name="flag" :size="14" />
          {{ tag }}
        </span>
      </template>
      <span class="who">
        <CodeFace v-if="maker" :agent="maker" />
        <span class="name">{{ who }}</span>
      </span>
      <span class="when">
        <Tooltip v-if="line.kind === 'commit'" :label="`${When.stamp(line.row.at)} · ${line.row.short}`">
          <time>{{ When.brief(line.row.at) }}</time>
        </Tooltip>
        <template v-else>now</template>
      </span>
    </button>
  </div>
</template>

<style scoped>
.line {
  @apply flex h-8.5 flex-none items-center gap-2 text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .line[data-picked="false"]:has(.press):hover {
    @apply rounded-lg bg-ink/4;
  }
}

.line[data-picked="true"] {
  @apply rounded-none bg-surface-raised [--ink-fill:var(--surface)];
}

.line[data-picked="true"][data-first="true"] {
  @apply rounded-t-lg;
}

.line[data-picked="true"][data-last="true"] {
  @apply rounded-b-lg;
}

.graph {
  @apply flex-none;
}

.stroke {
  fill: none;
  stroke: var(--hue, var(--line-strong));
  stroke-width: 2;
}

.stroke[data-dashed="true"] {
  stroke-dasharray: 2 5;
}

.dot {
  fill: var(--hue, var(--ink));
}

.dot[data-open="true"] {
  fill: var(--surface);
  stroke: var(--hue, var(--ink));
  stroke-width: 2;
}

.label {
  @apply ink-text-small-strong text-ink-secondary;
}

.press {
  @apply flex h-full min-w-0 flex-1 items-center gap-3 pr-3 text-left ink-text-body text-inherit;
}

.subject {
  @apply min-w-0 truncate;
}

.space {
  @apply min-w-0 flex-1;
}

.quiet {
  @apply text-ink-tertiary;
}

.tag {
  @apply inline-flex flex-none items-center gap-1 ink-text-small text-ink-secondary;
}

.who {
  @apply inline-flex w-22 flex-none items-center gap-2.5 ink-text-small text-ink-tertiary;
}

.name {
  @apply min-w-0 truncate;
}

.when {
  @apply flex w-12 flex-none justify-end ink-text-small text-ink-tertiary tabular-nums;
}

.line[data-dim="true"] .subject {
  @apply text-ink-tertiary;
}

.line[data-dim="true"] :is(.who, .dot, .tag) {
  @apply opacity-50;
}

@container git (max-width: 52rem) {
  .who {
    @apply w-auto;
  }

  .name {
    @apply hidden;
  }
}
</style>
