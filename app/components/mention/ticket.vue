<script lang="ts" setup>
import { Tag } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();
const nav = $nav();

const meta = computed(() => sc.catalogue.value.filter(TicketBoard.isTicket).find((one) => one.slug === slug));
</script>

<template>
  <Tag v-if="meta" kind="ticket" :title="meta.title" @click="nav.go({ kind: 'ticket', slug })">{{ meta.title }}</Tag>
  <template v-else><slot /></template>
</template>
