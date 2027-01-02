<script lang="ts" setup>
import { Badge, CutText, FileIcon, Icon, Tooltip } from "@cela/design";

const { row, words } = defineProps<{ row: CodeRefRow; words: string }>();

const { branches } = $code();
const { busy } = $conversation();

const branch = computed(() => (row.ref?.kind === "local" ? branches.named(row.ref.name) : undefined));
const isYours = computed(() => !!branch.value && branches.isYours(branch.value));
const agent = computed(() => (branch.value?.tree && !isYours.value ? branch.value.agent : undefined));
const isWorking = computed(() => !!agent.value && !!busy.keys[agent.value.key]?.doing);
const isPicked = computed(() => !!row.ref && !branches.isAll && branches.isPicked(row.ref));
const icon = computed(() => (row.ref?.kind === "tag" ? "flag" : "gitBranch"));

const bits = computed(() => {
  const word = words.trim().toLowerCase();
  const at = word ? row.name.toLowerCase().indexOf(word) : -1;
  return at < 0
    ? [row.name]
    : [row.name.slice(0, at), row.name.slice(at, at + word.length), row.name.slice(at + word.length)];
});

const up = computed(() => (branches.hasRemote ? (branch.value?.ahead ?? 0) : 0));
const down = computed(() => {
  const { behind = 0, lag = 0 } = branch.value ?? {};
  const main = branches.main?.name ?? "main";
  if (behind) return { count: behind, label: `${plural(behind, "commit")} to pull` };
  return { count: lag, label: `${main} has ${plural(lag, "commit")} it lacks` };
});
</script>

<template>
  <button
    class="ref plain-button focusable"
    role="treeitem"
    type="button"
    :aria-expanded="row.isOpen"
    :aria-level="row.depth + 1"
    :aria-selected="isPicked"
    :data-quiet="!!row.ref && !branch?.tree"
    :style="{ '--depth': row.depth }"
  >
    <span class="mark">
      <FileIcon v-if="!row.ref" folder :open="row.isOpen" />
      <CodeFace v-else-if="agent" :agent="agent" :size="18" :state="isWorking ? 'working' : 'idle'" />
      <Icon v-else class="icon" :name="icon" />
    </span>
    <CutText v-if="bits.length === 1" class="name" :text="row.name" />
    <span v-else class="name">
      <template v-for="(bit, at) in bits" :key="at">
        <mark v-if="at === 1" class="found">{{ bit }}</mark>
        <template v-else>{{ bit }}</template>
      </template>
    </span>
    <Badge v-if="isYours">You</Badge>
    <span class="space" />
    <Tooltip v-if="up" :label="`${plural(up, 'commit')} to push`">
      <span class="count">
        <Icon name="arrowUp" :size="12" />
        {{ up }}
      </span>
    </Tooltip>
    <Tooltip v-if="down.count" :label="down.label">
      <span class="count">
        <Icon class="down" name="arrowUp" :size="12" />
        {{ down.count }}
      </span>
    </Tooltip>
  </button>
</template>

<style scoped>
.ref {
  @apply flex h-7 w-full flex-none items-center gap-2 rounded-lg pr-2.5 pl-[calc(10px_+_var(--depth)_*_16px)] text-left ink-text-body text-ink;
}

.ref:is(:hover, [aria-selected="true"]) {
  @apply bg-surface-raised [--ink-fill:var(--surface)];
}

.ref[data-quiet="true"] {
  @apply text-ink-secondary;
}

.mark {
  @apply grid w-4.5 flex-none place-items-center;
}

.icon {
  @apply text-ink-tertiary;
}

.name {
  @apply min-w-0 truncate;
}

.found {
  @apply bg-transparent font-medium text-ink underline decoration-ink-tertiary underline-offset-2;
}

.space {
  @apply min-w-0 flex-1;
}

.count {
  @apply inline-flex items-center gap-0.5 ink-text-meta text-ink-tertiary tabular-nums;
}

.down {
  @apply rotate-180;
}
</style>
