<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { ResumableRow } from "~~/shared/types/conversation/resumable";

const { row, showsFolder = false } = defineProps<{ row: ResumableRow; showsFolder?: boolean }>();
const emit = defineEmits<{ resume: []; read: []; open: [] }>();

const STATUS = { here: "This conversation", online: "Awake" } as const;

const sizeOf = (bytes: number): string => {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return bytes < 10_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.round(bytes / 1_000_000)} MB`;
};

const sub = computed(() =>
  pastLine({ at: row.at, branch: row.branch, size: sizeOf(row.size), folder: showsFolder ? row.folder : undefined }),
);
const status = computed(() => (row.presence === "asleep" ? undefined : STATUS[row.presence]));
const look = computed(() => (row.presence === "online" ? "good" : undefined));

const go = (): void => {
  if (row.presence === "asleep") emit("resume");
  else if (row.presence === "online") emit("open");
};

const onSpace = (): void => {
  if (row.presence === "asleep") emit("read");
};
</script>

<template>
  <CommandSheetRow
    class="past"
    is-sub-mono
    :data-here="row.presence === 'here'"
    :look="look"
    :name="row.title"
    role="button"
    :status="status"
    :sub="sub"
    tabindex="0"
    @click="go"
    @keydown.enter.prevent="go"
    @keydown.space.prevent="onSpace"
  >
    <template #end>
      <div v-if="row.presence !== 'here'" class="actions">
        <Tooltip v-if="row.presence === 'online'" label="It is awake, so this goes to it">
          <Button size="sm" @click.stop="emit('open')">Open</Button>
        </Tooltip>
        <template v-else>
          <Tooltip kbd="space" label="Opens it and leaves it asleep">
            <Button size="sm" @click.stop="emit('read')">Read</Button>
          </Tooltip>
          <Tooltip kbd="↵" label="Opens it and wakes it">
            <Button size="sm" @click.stop="emit('resume')">Wake up</Button>
          </Tooltip>
        </template>
      </div>
    </template>
    <span v-if="row.hit" class="hit">
      <span>{{ row.hit.before }}</span>
      <mark class="word">{{ row.hit.word }}</mark>
      <span>{{ row.hit.after }}</span>
    </span>
  </CommandSheetRow>
</template>

<style scoped>
.past {
  @apply cursor-pointer;
}

.past[data-here="true"] {
  @apply cursor-default;
}

.actions {
  @apply hidden flex-none items-center gap-2;
}

.hit {
  @apply truncate px-2 pb-2 ink-text-caption text-ink-secondary;
}

.word {
  @apply rounded-xs bg-surface-raised text-ink;
}

.past:focus-within .actions,
.past:focus-visible .actions {
  @apply flex;
}

@media (hover: hover) and (pointer: fine) {
  .past:hover .actions {
    @apply flex;
  }
}
</style>
