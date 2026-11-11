<script lang="ts" setup>
import { peekBelow } from "~/components/conversation/peek.vue";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();
const channel = $channel();

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug));

const { at, close, enter, hold, leave } = useHoverCard({ place: peekBelow });

const open = (): void => {
  close();
  channel.land({ slug });
};
</script>

<template>
  <button
    v-if="meta"
    class="chip plain-button focusable"
    :aria-label="`Open #${slug}`"
    type="button"
    @click="open"
    @mouseenter="enter"
    @mouseleave="leave"
  >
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

.hash {
  @apply flex-none typo-mono-meta font-semibold text-muted;
}

.name {
  @apply max-w-40 min-w-0 truncate typo-caption font-semibold;
}
</style>
