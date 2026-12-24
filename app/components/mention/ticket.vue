<script lang="ts" setup>
import { Tag } from "@cela/design";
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

const open = (): void => {
  if (meta.value) nav.go({ kind: "ticket", slug: meta.value.slug });
};
</script>

<template>
  <Tag v-if="meta" :aria-label="`Open ${meta.title}`" kind="ticket" @click="open">{{ cutAtWord(meta.title) }}</Tag>
  <template v-else><slot /></template>
</template>
