<script lang="ts" setup>
import { Button, Chip, Tooltip } from "@cela/design";
import type { History } from "~/composables/version";
import type { Turn } from "~/utils/conversation/turn/list";

const { history, now, shown } = defineProps<{
  history: History;
  /** The file on screen, which the picked turn marks. */
  inView?: string;
  now: number;
  /** The turns the list holds, without those that changed nothing while they are hidden. */
  shown: Turn[];
}>();

const isChangesOnly = defineModel<boolean>("isChangesOnly", { required: true });

const emit = defineEmits<{ file: [path: string]; pick: [turn: number] }>();

const sidecar = $sidecar();
const list = useTemplateRef<HTMLElement>("list");

// The divider sits under the turns that landed since the reader last looked, and only when some did.
const dividerAt = computed(() => {
  const seen = history.seen.value;
  const [first] = shown;
  return seen && first && first.turn > seen ? shown.find((one) => one.turn <= seen)?.turn : undefined;
});

const state = computed(() => {
  if (!sidecar.sessionKey) return "No conversation is selected";
  if (!history.turns.value.length) return "This conversation has no turn recorded yet";
  return shown.length ? undefined : "No turn has changed a file yet";
});

watch(
  () => history.picked.value?.turn,
  () => void nextTick(() => list.value?.querySelector("[aria-current='true']")?.scrollIntoView({ block: "nearest" })),
  { immediate: true },
);
</script>

<template>
  <FaceActions>
    <Tooltip
      v-if="history.turns.value.length"
      :label="isChangesOnly ? 'Show every turn' : 'Hide turns that changed nothing'"
    >
      <Chip :pressed="isChangesOnly" label="Changes only" @click="isChangesOnly = !isChangesOnly" />
    </Tooltip>
  </FaceActions>

  <div ref="list" class="scroll" data-scroll="turns">
    <p v-if="history.loading.value" class="state-list ink-breathe">Reading the turns…</p>
    <div v-else-if="history.error.value" class="empty">
      <p class="error">Couldn't read this conversation's turns.</p>
      <Tooltip :label="history.error.value">
        <Button size="sm" variant="secondary" @click="history.retry()">Try again</Button>
      </Tooltip>
    </div>
    <p v-else-if="state" class="state-list">{{ state }}</p>

    <template v-for="one in shown" :key="one.turn">
      <p v-if="one.turn === dividerAt" class="divider ink-text-caption">new since you looked</p>
      <VersionTurn
        :in-view="inView"
        :is-picked="one.turn === history.picked.value?.turn"
        :now="now"
        :turn="one"
        @file="emit('file', $event)"
        @pick="emit('pick', one.turn)"
      />
    </template>
  </div>
</template>

<style scoped>
.scroll {
  @apply flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pt-1.5 pb-(--float-clear);
}

/* A column flex item shrinks by default, so long content squeezed every row instead of scrolling. */
.scroll > * {
  @apply shrink-0;
}

.scroll > :first-child {
  @apply mr-(--list-room);
}

.divider {
  @apply mx-0 mt-2 mb-1.5 flex items-center gap-2.5 text-ink;
}

.divider::before,
.divider::after {
  @apply h-px flex-1 bg-invert content-[''];
}

.empty {
  @apply p-0.5;
}

.error {
  @apply state-line text-danger;
}
</style>
