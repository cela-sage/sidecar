<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();
const nav = $nav();

const meta = computed(() => sc.catalogue.value.filter(TicketBoard.isTicket).find((one) => one.slug === slug));
</script>

<template>
  <button
    v-if="meta"
    class="chip plain-button focusable"
    :aria-label="`Open ${meta.title}`"
    type="button"
    @click="nav.go({ kind: 'ticket', slug })"
  >
    <TicketKind :bug="!!meta.task.bug" />
    <span class="name">{{ meta.title }}</span>
  </button>
  <template v-else><slot /></template>
</template>

<style scoped>
.chip {
  @apply tag-pill gap-1.5 text-left text-ink;
}

.name {
  @apply max-w-60 min-w-0 truncate ink-text-caption leading-3.5 font-medium;
}
</style>
