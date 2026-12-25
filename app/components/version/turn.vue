<script lang="ts" setup>
import { FileList, ListRow, type ChangedFile } from "@cela/design";
import type { Turn, TurnFileKind } from "~/utils/conversation/turn/list";

const STATUS: Record<TurnFileKind, ChangedFile["status"]> = {
  changed: "modified",
  created: "added",
  deleted: "deleted",
  unchanged: undefined,
};

const {
  turn,
  isPicked = false,
  inView,
  now,
} = defineProps<{ turn: Turn; isPicked?: boolean; inView?: string; now: number }>();
const emit = defineEmits<{ pick: []; file: [path: string] }>();

const age = computed(() => When.age(turn.at, now));
const files = computed((): ChangedFile[] =>
  turn.files.map((one) => ({
    path: one.path,
    status: STATUS[one.kind],
    additions: one.churn?.added,
    deletions: one.churn?.removed,
  })),
);
const ask = computed(() => (turn.isOpen ? `Agents kept working after turn ${turn.turn - 1}` : (turn.prompt ?? "")));

const tell = computed(() => {
  const what = turn.files.length ? `which changed ${plural(turn.files.length, "file")}` : "which changed no files";
  return `About ${turn.isOpen ? `the work after turn ${turn.turn - 1}` : `turn ${turn.turn}`}, ${what}:`;
});
</script>

<template>
  <div class="row" :data-picked="isPicked" :data-open="turn.isOpen">
    <ListRow
      class="turn focusable"
      :current="isPicked"
      data-cmt="turn"
      :data-cmt-label="turn.isOpen ? 'Agents after the session' : `Turn ${turn.turn}`"
      :data-cmt-tell="tell"
      :data-cmt-excerpt="turn.prompt"
      @click="emit('pick')"
    >
      <span class="number ink-text-caption">{{ turn.isOpen ? "" : turn.turn }}</span>
      <span class="body">
        <span class="ask">{{ ask }}</span>
        <VersionMeta :turn="turn" has-agents />
      </span>
      <span class="age ink-text-caption">{{ age }}</span>
    </ListRow>

    <FileList
      v-if="isPicked && turn.files.length"
      class="files"
      :current="inView"
      :files="files"
      @select="(path) => emit('file', path)"
    />
  </div>
</template>

<style scoped>
.row {
  @apply flex flex-col gap-2 rounded-lg border border-transparent;
}

.row[data-picked="true"] {
  @apply border-line-strong bg-surface-raised pb-2;
}

.turn {
  @apply grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-x-2 py-2.5 pr-2 pl-1.5;
}

.row[data-picked="true"] .turn {
  @apply pb-0;
}

.number {
  @apply pt-0.5 text-right ink-text-caption text-ink-tertiary;
}

.row[data-picked="true"] .number {
  @apply font-medium text-ink;
}

.body {
  @apply flex min-w-0 flex-col gap-1.5;
}

.ask {
  @apply line-clamp-2 ink-text-body wrap-anywhere whitespace-pre-line text-ink;
}

.row[data-picked="true"] .ask {
  @apply line-clamp-none text-pretty;
}

.row[data-open="true"] .ask {
  @apply text-ink-secondary;
}

.age {
  @apply pt-0.5 whitespace-nowrap text-ink-tertiary;
}

.files {
  @apply my-0 mr-2 ml-9;
}
</style>
