<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import { TicketFace } from "~/utils/ticket/owner";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ open: [] }>();

const sidecar = $sidecar();
const column = computed(() => TicketBoard.columnOf(meta.task));
const { lead: projectLead } = $project();
const owner = computed(() => TicketFace.of({ lead: projectLead.look, sessions: sidecar.sessions, task: meta.task }));
const face = computed(() =>
  faceOf({
    ...owner.value.face,
    name: owner.value.name,
    role: owner.value.role,
    state: column.value === "doing" && owner.value.presence === "online" ? "working" : "idle",
  }),
);
</script>

<template>
  <button class="card plain-button focusable" :data-done="column === 'done'" type="button" @click="emit('open')">
    <span class="title">{{ meta.title }}</span>
    <span class="who">
      <AgentAvatar :asleep="isShut(owner.role, owner.presence)" :size="24" v-bind="face" />
      {{ owner.name }}
    </span>
  </button>
</template>

<style scoped>
.card {
  @apply box-border flex w-full flex-none flex-col gap-3.5 rounded-lg bg-surface-raised p-3 text-left ink-text-body-lg transition-colors duration-quick ease-out;
}

.card:hover {
  @apply bg-line;
}

.card[data-done="true"] {
  @apply text-ink-secondary;
}

.card[draggable="true"] {
  @apply cursor-pointer;
}

.card[data-ghost="true"] {
  @apply opacity-40;
}

.title {
  @apply font-medium text-pretty wrap-anywhere;
}

.who {
  @apply flex items-center gap-2 ink-text-body text-ink-secondary;
}
</style>
