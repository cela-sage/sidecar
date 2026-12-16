<script lang="ts" setup>
import { Tag, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import { peekBelow } from "~/components/conversation/peek.vue";

const { word } = defineProps<{ word: string }>();

const cast = inject(ProseKeys.cast, undefined);
const sc = useSidecar();
const tree = useOrgTree();

const mark = computed(() => cast && ChannelCast.markOf(word, cast.value));
const speaker = computed(() => mark.value?.speaker);
const agent = computed(() => (speaker.value?.face ? agentOf(speaker.value) : undefined));
const conversation = computed(() => {
  const key = speaker.value?.key;
  return key && Org.placeOf(tree.value, key) ? key : undefined;
});

const open = (): void => {
  const key = conversation.value;
  if (!key || sc.sessionKey.value === key) return;
  sc.sessionKey.value = key;
  void navigateTo(`/c/${key}`, { replace: true });
};

const { at, enter, hold, leave } = useHoverCard({ place: peekBelow, lights: () => conversation.value });
</script>

<template>
  <Tooltip v-if="mark" :label="mark.tip ?? ''" :open="conversation || !mark.tip ? false : undefined">
    <Tag
      :agent="agent"
      :gone="mark.tone === 'removed'"
      kind="agent"
      @click="open"
      @mouseenter="conversation && enter($event)"
      @mouseleave="conversation && leave()"
    >
      <template v-if="mark.label">{{ mark.label }}</template>
      <slot v-else />
      <OrgFloat v-if="conversation" :at="at" @hold="hold" @leave="leave">
        <ConversationPeek :conversation="conversation" />
      </OrgFloat>
    </Tag>
  </Tooltip>
  <template v-else><slot /></template>
</template>
