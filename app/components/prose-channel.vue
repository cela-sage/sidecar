<script lang="ts" setup>
import { peekBelow } from "~/components/conversation/peek.vue";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();
const channel = $channel();
const ticket = $ticket();

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug));
const emoji = computed(() => meta.value && Tasks.domainOf(sc.catalogue.value, meta.value)?.task.emoji);

const { at, close, enter, hold, leave } = useHoverCard({ place: peekBelow });

const open = (): void => {
  close();
  channel.land({ slug });
};
</script>

<template>
  <MentionTicket v-if="ticket.isTicket(slug)" :slug="slug"><slot /></MentionTicket>
  <button
    v-else-if="meta"
    class="chip plain-button focusable"
    :aria-label="`Open #${slug}`"
    type="button"
    @click="open"
    @mouseenter="enter"
    @mouseleave="leave"
  >
    <span v-if="emoji" class="emoji" aria-hidden="true">{{ emoji }}</span>
    <span class="hash" aria-hidden="true">#</span>
    <span class="name">{{ slug }}</span>
    <OrgFloat :at="at" @hold="hold" @leave="leave">
      <ChannelCard :meta="meta" />
    </OrgFloat>
  </button>
  <template v-else><slot /></template>
</template>

<style scoped>
.chip {
  @apply tag-pill gap-1.5 text-left text-fg;
}

.emoji {
  @apply inline-flex size-3.5 flex-none items-center justify-center typo-caption leading-none;
}

.hash {
  @apply inline-flex h-3.5 flex-none items-center typo-mono-meta leading-none font-semibold text-muted;
}

.name {
  @apply max-w-40 min-w-0 truncate typo-caption leading-3.5 font-semibold;
}
</style>
