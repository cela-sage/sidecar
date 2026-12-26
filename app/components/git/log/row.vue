<script lang="ts" setup>
import { CutText, Tooltip } from "@cela/design";
import type { GitGraphRow } from "~/utils/git/graph";
import type { GitLogRow } from "~~/shared/types/git/log";

const { graph, row } = defineProps<{ graph?: GitGraphRow; row: GitLogRow }>();

const { log, tab } = $git();
const sidecar = $sidecar();
</script>

<template>
  <div class="row" role="listitem" :data-on="row.sha === log.selected" @click="log.pick(row.sha)">
    <svg class="graph" :width="graph?.width" height="26" aria-hidden="true">
      <line
        v-for="(one, at) in graph?.lines"
        :key="at"
        :data-tone="one.tone"
        :x1="one.x1"
        :x2="one.x2"
        :y1="one.y1"
        :y2="one.y2"
      />
      <circle
        :cx="graph?.x"
        cy="13"
        r="4"
        :data-hollow="!!graph?.isHollow && !!tab.repo?.hasRemote"
        :data-tone="graph?.tone"
      />
    </svg>
    <span class="what">
      <CutText class="subject" :text="row.subject" />
      <span v-for="one in row.refs" :key="one.name" class="ref" :data-head="!!one.isHead">{{ one.name }}</span>
    </span>
    <Tooltip v-if="row.maker" :label="`${row.maker.name ?? 'A conversation'} made this · opens that turn in History`">
      <button class="maker plain-button focusable" type="button" @click.stop="log.openMaker(row.maker)">
        <OrgAgentIcon
          v-if="row.maker.isAgent"
          :face="row.maker.face"
          :name="row.maker.name"
          :presence="sidecar.sessionOf(row.maker.key)?.presence"
          :role="row.maker.role"
          :size="16"
        />
        <span class="maker-name">{{ row.maker.name ?? row.author }}</span>
      </button>
    </Tooltip>
    <span v-else class="who">{{ row.author }}</span>
    <span class="when ink-text-caption">{{ When.age(row.at, tab.now) }}</span>
  </div>
</template>

<style scoped>
.row {
  @apply flex h-6.5 cursor-pointer items-center gap-2 rounded-md px-1.5;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }
}

.row[data-on="true"] {
  @apply bg-surface-raised;
}

.graph {
  @apply flex-none overflow-hidden;
}

.graph line,
.graph circle {
  stroke-width: 1.5;
}

.graph [data-tone="ink"] {
  @apply fill-ink stroke-ink;
}

.graph [data-tone="main"] {
  @apply fill-ink-secondary stroke-ink-secondary;
}

.graph [data-tone="side"] {
  @apply fill-ink-tertiary stroke-ink-tertiary;
}

.graph circle[data-hollow="true"] {
  @apply fill-surface;
}

.what {
  @apply flex min-w-0 flex-1 items-center gap-1.5;
}

.subject {
  @apply min-w-0 truncate ink-text-body;
}

.row[data-on="true"] .subject {
  @apply font-medium;
}

.ref {
  @apply flex-none rounded-full bg-surface-raised px-1.5 py-px ink-text-meta-strong whitespace-nowrap text-ink-secondary;
}

.ref[data-head="true"] {
  @apply bg-invert text-canvas;
}

.who {
  @apply w-24 flex-none truncate ink-text-caption text-ink-secondary;
}

.maker {
  @apply inline-flex w-24 flex-none cursor-pointer items-center gap-1.5;
}

.maker-name {
  @apply min-w-0 truncate ink-text-caption text-ink;
}

.when {
  @apply w-16 flex-none text-right whitespace-nowrap text-ink-tertiary;
}
</style>
