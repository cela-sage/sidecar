<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { roleOf } from "~/components/channel/face.vue";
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
  <Tooltip v-if="mark" :label="mark.tip ?? ''" :open="conversation || !mark.tip ? false : undefined">
    <span
      class="mention"
      :data-tone="mark.tone"
      @mouseenter="conversation && enter($event)"
      @mouseleave="conversation && leave()"
    >
      <OrgAgentIcon
        v-if="mark.speaker?.face"
        :icon="mark.speaker.face.icon"
        :name="mark.speaker.name"
        :presence="mark.speaker.presence"
        :role="roleOf(mark.speaker)"
        :size="14"
      />
      <template v-if="mark.label">{{ mark.label }}</template>
      <slot v-else />
      <OrgFloat v-if="conversation" :at="at" @hold="hold" @leave="leave">
        <ConversationPeek :conversation="conversation" />
      </OrgFloat>
    </span>
  </Tooltip>
  <template v-else><slot /></template>
</template>

<style scoped>
.mention {
  @apply relative -top-px inline-flex h-4.5 items-center gap-1 rounded-sm bg-surface-raised px-0.75 align-middle leading-3.5 font-medium text-ink;
}

.mention[data-tone="boss"] {
  @apply bg-invert text-on-invert;
}

.mention[data-tone="out"] {
  @apply bg-surface-raised text-ink;
}

.mention[data-tone="removed"] {
  @apply bg-surface-raised text-ink-tertiary;
}
</style>
