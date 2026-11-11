<script lang="ts" setup>
import { peekBelow } from "~/components/conversation/peek.vue";

const { word } = defineProps<{ word: string }>();

const cast = inject(ProseKeys.cast, undefined);
const tree = useOrgTree();

const mark = computed(() => cast && ChannelCast.markOf(word, cast.value));
const conversation = computed(() => {
  const key = mark.value?.speaker?.key;
  return key && Org.placeOf(tree.value, key) ? key : undefined;
});

const { at, enter, hold, leave } = useHoverCard({ place: peekBelow, lights: () => conversation.value });
</script>

<template>
  <span
    v-if="mark"
    class="mention"
    :data-tip="conversation ? undefined : mark.tip"
    :data-tone="mark.tone"
    @mouseenter="conversation && enter($event)"
    @mouseleave="conversation && leave()"
  >
    <OrgAgentIcon
      v-if="mark.speaker?.face"
      class="face"
      :icon="mark.speaker.face.icon"
      :name="mark.speaker.name"
      :presence="mark.speaker.presence"
      :size="14"
    />
    <template v-if="mark.label">{{ mark.label }}</template>
    <slot v-else />
    <OrgFloat v-if="conversation" :at="at" @hold="hold" @leave="leave">
      <ConversationPeek :conversation="conversation" />
    </OrgFloat>
  </span>
  <template v-else><slot /></template>
</template>

<style scoped>
.mention {
  @apply rounded-sm bg-primary-soft px-0.75 font-semibold text-primary-deep;
}

.face {
  @apply -top-px mr-1;
}

.mention[data-tone="boss"] {
  @apply bg-error-soft text-error;
}

.mention[data-tone="out"] {
  @apply bg-sunken text-fg;
}

.mention[data-tone="removed"] {
  @apply bg-sunken text-subtle;
}
</style>
