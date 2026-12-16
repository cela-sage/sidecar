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

const isPeeking = ref(false);

const open = (): void => {
  isPeeking.value = false;
  if (meta.value) nav.go({ kind: "ticket", slug: meta.value.slug });
};
</script>

<template>
  <MentionPeek v-if="meta" v-model:open="isPeeking" width="w-72">
    <Tag :aria-label="`Open ${meta.title}`" kind="ticket" @click="open">{{ cutAtWord(meta.title) }}</Tag>
    <template #card>
      <TicketBoardCard :meta="meta" @open="open" />
    </template>
  </MentionPeek>
  <template v-else><slot /></template>
</template>
