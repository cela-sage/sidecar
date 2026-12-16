<script lang="ts" setup>
import { Tag } from "@cela/design";
import { peekBelow } from "~/components/conversation/peek.vue";
import { TicketBoard } from "~/utils/ticket/board";

const { slug: given } = defineProps<{ slug: string }>();

const sc = useSidecar();
const nav = $nav();

const meta = computed(() =>
  sc.catalogue.value
    .filter(TicketBoard.isTicket)
    .find((one) =>
      [one.slug, one.task.id, ...(one.task.was ?? [])].some((name) => name?.toLowerCase() === given.toLowerCase()),
    ),
);

const { at, close, enter, hold, leave } = useHoverCard({ place: peekBelow });

const open = (): void => {
  close();
  if (meta.value) nav.go({ kind: "ticket", slug: meta.value.slug });
};
</script>

<template>
  <Tag
    v-if="meta"
    :aria-label="`Open ${meta.title}`"
    kind="ticket"
    @click="open"
    @mouseenter="enter"
    @mouseleave="leave"
  >
    {{ cutAtWord(meta.title) }}
    <OrgFloat :at="at" @hold="hold" @leave="leave">
      <TicketBoardCard class="card" :meta="meta" @open="open" />
    </OrgFloat>
  </Tag>
  <template v-else><slot /></template>
</template>

<style scoped>
.card {
  @apply w-72;
}
</style>
