<script lang="ts" setup>
import { Tag } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";

const { slug: given } = defineProps<{ slug: string }>();

const sidecar = $sidecar();
const nav = $nav();

const meta = computed(() => TicketBoard.named(sidecar.catalogue, given));

const open = (): void => {
  if (meta.value) nav.go({ kind: "ticket", slug: meta.value.slug });
};
</script>

<template>
  <Tag v-if="meta" :aria-label="`Open ${meta.title}`" kind="ticket" @click="open">{{ cutAtWord(meta.title) }}</Tag>
  <template v-else><slot /></template>
</template>
