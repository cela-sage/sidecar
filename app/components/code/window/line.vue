<script lang="ts" setup>
import { Badge, FileIcon, Tooltip } from "@cela/design";
import type { CodeAgent } from "~~/shared/types/code";

const { graph, isPicked, labels, line } = defineProps<{
  graph?: CodeGraphRow;
  isPicked: boolean;
  labels: CodeLabel[];
  line: CodeLine;
}>();

const emit = defineEmits<{ press: [] }>();

const LABELS = 2;

const maker = computed((): CodeAgent | undefined => {
  if (line.kind === "commit") return line.row.maker;
  return line.branch.isMain ? undefined : line.branch.agent;
});
const who = computed(() => maker.value?.face.name ?? (line.kind === "commit" ? line.row.author : "You"));
const changes = computed(() => (line.kind === "work" ? (line.branch.tree?.changes ?? []) : []));
const shown = computed(() => labels.slice(0, LABELS));
const rest = computed(() => labels.slice(LABELS).map((one) => one.name));
</script>

<template>
  <div
    class="line"
    role="listitem"
    :data-dim="line.kind === 'commit' && !!line.isDim && !isPicked"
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
        class="dot"
        :cx="graph?.x"
        :cy="CodeGraph.HEIGHT / 2"
        :data-open="line.kind === 'work'"
        r="4.5"
        :style="{ '--hue': CodeLook.hueOf(maker) }"
      />
    </svg>
    <button class="press plain-button focusable" type="button" :aria-pressed="isPicked" @click="emit('press')">
      <template v-if="line.kind === 'work'">
        <FileIcon v-if="changes.length === 1" :name="changes[0]?.path" />
        <span class="subject">
          {{ changes.length === 1 ? basename(changes[0]?.path ?? "") : plural(changes.length, "file") }}
          <span class="quiet">not committed</span>
        </span>
      </template>
      <CodeSubject v-else class="subject" :text="line.row.subject" />
      <Tooltip v-for="label in shown" :key="label.name" :label="label.name">
        <Badge class="badge" :hue="label.hue">
          <span class="short">{{ label.short }}</span>
        </Badge>
      </Tooltip>
      <Tooltip v-if="rest.length" :label="rest.join(', ')">
        <Badge>+{{ rest.length }}</Badge>
      </Tooltip>
      <span class="space" />
      <span class="who">
        <CodeFace v-if="maker" :agent="maker" />
        <span class="name">{{ who }}</span>
      </span>
      <code class="hash">{{ line.kind === "commit" ? line.row.short : "" }}</code>
      <span class="when">
        <Tooltip v-if="line.kind === 'commit'" :label="When.stamp(line.row.at)">
          <time>{{ When.brief(line.row.at) }}</time>
        </Tooltip>
        <template v-else>now</template>
      </span>
    </button>
  </div>
</template>

<style scoped>
.line {
  @apply flex h-8 flex-none items-center gap-2 rounded-lg text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .line[data-picked="false"]:has(.press):hover {
    @apply bg-ink/4;
  }
}

.line[data-picked="true"] {
  @apply bg-surface-raised [--ink-fill:var(--surface)];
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

.badge {
  @apply max-w-32;
}

.short {
  @apply truncate;
}

.hash {
  @apply w-14 flex-none ink-text-meta font-mono text-ink-tertiary;
}

.who {
  @apply inline-flex w-20 flex-none items-center gap-2.5 ink-text-small text-ink-tertiary;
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

.line[data-dim="true"] :is(.who, .dot, .badge) {
  @apply opacity-50;
}

@container git (max-width: 62rem) {
  .hash {
    @apply hidden;
  }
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
