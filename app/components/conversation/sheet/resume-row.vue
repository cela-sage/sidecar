<script lang="ts" setup>
import type { ResumableRow } from "~~/shared/types/resumable";

const { row, showsFolder = false } = defineProps<{ row: ResumableRow; showsFolder?: boolean }>();
const emit = defineEmits<{ resume: []; read: []; open: [] }>();

const NOW_MS = 60_000;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const STATUS = { here: "This conversation", online: "Online" } as const;

const ageOf = (at: number): string => {
  const ms = Date.now() - at;
  if (ms < NOW_MS) return "now";
  if (ms < HOUR_MS) return `${Math.round(ms / NOW_MS)} min ago`;
  return ms < DAY_MS ? `${Math.round(ms / HOUR_MS)} h ago` : `${Math.round(ms / DAY_MS)} d ago`;
};

const sizeOf = (bytes: number): string => {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return bytes < 10_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.round(bytes / 1_000_000)} MB`;
};

const sub = computed(() =>
  [ageOf(row.at), row.branch, sizeOf(row.size), showsFolder ? row.folder : undefined].filter(Boolean).join(" · "),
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
  <ConversationSheetRow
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
        <UiButton
          v-if="row.presence === 'online'"
          data-tip="It is online, so this goes to it"
          size="xs"
          variant="outline"
          @click.stop="emit('open')"
        >
          Open
        </UiButton>
        <template v-else>
          <UiButton
            data-tip="Opens it and leaves it asleep · space"
            size="xs"
            variant="outline"
            @click.stop="emit('read')"
          >
            Read
          </UiButton>
          <UiButton data-tip="Opens it and wakes it · enter" size="xs" @click.stop="emit('resume')">Resume</UiButton>
        </template>
      </div>
    </template>
    <span v-if="row.hit" class="hit">
      {{ row.hit.before }}<mark class="word">{{ row.hit.word }}</mark
      >{{ row.hit.after }}
    </span>
  </ConversationSheetRow>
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
  @apply overflow-hidden px-2 pb-2 ink-text-caption whitespace-nowrap text-ink-secondary;
  mask-image: linear-gradient(to right, black calc(100% - --spacing(5)), transparent);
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
