<script lang="ts" setup>
import { Tag } from "@cela/design";

const { slug } = defineProps<{ slug: string }>();

const sidecar = $sidecar();
const channel = $channel();
const ticket = $ticket();

const meta = computed(() => Tasks.withDomains(sidecar.catalogue).find((one) => one.slug === slug));
const place = computed(() => Tasks.nameOf(sidecar.catalogue, slug));
const spoken = computed(() => (place.value.domain ? `${place.value.name} in ${place.value.domain}` : place.value.name));

const open = (): void => channel.land({ slug });
</script>

<template>
  <MentionTicket v-if="ticket.isTicket(slug)" :slug="slug"><slot /></MentionTicket>
  <Tag v-else-if="meta" :aria-label="`Open ${spoken}`" kind="channel" @click="open">
    {{ place.name }}
    <span v-if="place.domain" class="domain">{{ place.domain }}</span>
  </Tag>
  <template v-else><slot /></template>
</template>

<style scoped>
.domain {
  @apply text-ink-secondary;
}
</style>
