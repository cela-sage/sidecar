<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { Channel } from "~~/shared/types/channel";

const { at, channel: slug, post } = defineProps<{ at?: number; channel: string; post: string }>();

const sidecar = $sidecar();
const names = $names();
const channel = $channel();
const events = useEvents();
const room = ref<Channel>();

const helper = computed(() => $helper().of(post));
const name = computed(() => Tasks.saidOf(sidecar.catalogue, slug));
const item = computed(() => {
  const root = room.value && ChannelView.rootOf(room.value, post);
  if (!room.value || !root) return undefined;
  const cast = ChannelCast.castOf(room.value, sidecar.sessions);
  const [head] = ChannelView.paneOf({ channel: room.value, cast, root });
  return head?.kind === "post" ? head : undefined;
});
const count = computed(() => plural(item.value?.thread.count ?? 0, "reply"));

const load = async (): Promise<void> => {
  room.value = await channel.read(slug).catch(() => room.value);
};

watch(() => slug, load, { immediate: true });
events.on("channel.changed", ({ data }) => {
  if (data.slug === slug) void load();
});
</script>

<template>
  <HelperCard v-if="helper" :at="at" :helper="helper" @open="channel.land({ slug, thread: helper.id })" />
  <ConversationBubble v-else-if="item" :at="at" class="bubble">
    <button class="thread plain-button" type="button" @click="channel.land({ slug, thread: item.id })">
      <span class="where"># {{ name }}</span>
      <span class="head">
        <ChannelFace :size="22" :speaker="item.speaker" />
        <b class="name">{{ item.speaker.name }}</b>
        <time class="at" :datetime="item.at">{{ When.stamp(item.at) }}</time>
      </span>
      <span class="text">{{ names.named(Plain.of(item.text)) }}</span>
      <span v-if="item.thread.count" class="replies">
        <span class="pile">
          <ChannelFace v-for="one in item.thread.who" :key="one.key" :size="20" :speaker="one" />
        </span>
        <b class="count">{{ count }}</b>
        <span class="peek">{{ item.thread.peek }}</span>
      </span>
    </button>
  </ConversationBubble>
  <ConversationAttachedRow
    v-else-if="room"
    :at="at"
    detail="This thread is gone"
    :title="`# ${name}`"
    @open="channel.land({ slug })"
  >
    <Icon name="hash" />
  </ConversationAttachedRow>
</template>

<style scoped>
.bubble:has(.thread:hover) {
  background-image: linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 0 0);
}

.thread {
  @apply box-border flex w-full min-w-0 flex-col gap-2 border-0 bg-transparent p-0 pb-(--stamp-line,0px) text-left text-ink outline-none;
}

.thread::after {
  @apply absolute inset-0 rounded-[inherit] content-[""];
}

.thread:focus-visible::after {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.where {
  @apply truncate ink-text-small text-ink-secondary;
}

.head {
  @apply flex min-w-0 items-center gap-2 ink-text-body;
}

.name {
  @apply truncate font-medium;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary tabular-nums;
}

.text {
  @apply line-clamp-3 ink-text-body wrap-anywhere;
}

.replies {
  @apply flex min-w-0 items-center gap-2 ink-text-small;
}

.pile {
  @apply flex flex-none gap-1;
}

.count {
  @apply flex-none font-medium;
}

.peek {
  @apply min-w-0 flex-1 truncate text-ink-secondary;
}
</style>
