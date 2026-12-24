<script lang="ts" setup>
import type { ChatMedia } from "~/components/conversation/media.vue";
import type { TicketSaid } from "~/utils/ticket/thread";
import type { TicketAttachment } from "~~/shared/types/ticket";
import type { Cast } from "~/utils/channel/cast";

const { cast, item, slug } = defineProps<{ cast: Cast; item: TicketSaid; slug: string }>();

const shown = computed(() => AttachedFiles.mediaOf(item.text));

const mediaOf = ({ name, path, size, src }: TicketAttachment): ChatMedia[] => {
  const kind = FileKind.of(name);
  if (kind !== "image" && kind !== "video" && kind !== "audio") return [];
  return [{ kind, path, src, ...(size ? { size } : {}) }];
};

const media = computed(() => item.attachments.flatMap(mediaOf));
const files = computed(() => item.attachments.filter((one) => !mediaOf(one).length));
</script>

<template>
  <ChannelPostRow :at="item.at" :is-following="item.isFollowing" :speaker="item.speaker">
    <MarkdownMessage v-if="shown.text" class="text" :cast="cast" :value="shown.text" />
    <MarkdownMediaSet v-if="shown.paths.length" :paths="shown.paths.join('\n')" />
    <ConversationMedia v-for="one in media" :key="one.src" :media="one" />
    <a v-for="one in files" :key="one.src" class="file" :href="one.src" rel="noopener" target="_blank">{{
      one.name
    }}</a>
    <TicketPage v-if="item.hasPage" :slug="slug" />
  </ChannelPostRow>
</template>

<style scoped>
.file {
  @apply self-start ink-text-body text-ink-secondary underline underline-offset-4;
}

.file:hover {
  @apply text-ink;
}
</style>
