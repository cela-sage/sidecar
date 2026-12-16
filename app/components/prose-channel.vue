<script lang="ts" setup>
import { Tag } from "@cela/design";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();
const channel = $channel();
const ticket = $ticket();

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug));

const isPeeking = ref(false);

const open = (): void => {
  isPeeking.value = false;
  channel.land({ slug });
};
</script>

<template>
  <MentionTicket v-if="ticket.isTicket(slug)" :slug="slug"><slot /></MentionTicket>
  <MentionPeek v-else-if="meta" v-model:open="isPeeking">
    <Tag :aria-label="`Open #${slug}`" kind="channel" @click="open">{{ slug }}</Tag>
    <template #card>
      <ChannelCard :meta="meta" />
    </template>
  </MentionPeek>
  <template v-else><slot /></template>
</template>
