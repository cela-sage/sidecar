<script lang="ts" setup>
import { Tag, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";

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

const isPeeking = ref(false);

const open = (): void => {
  isPeeking.value = false;
  const key = conversation.value;
  if (!key || sc.sessionKey.value === key) return;
  sc.sessionKey.value = key;
  void navigateTo(`/c/${key}`, { replace: true });
};
</script>

<template>
  <MentionPeek v-if="mark && conversation" v-model:open="isPeeking" :lights="conversation">
    <Tag :agent="agent" :gone="mark.tone === 'removed'" kind="agent" @click="open">
      <template v-if="mark.label">{{ mark.label }}</template>
      <slot v-else />
    </Tag>
    <template #card>
      <ConversationPeek :conversation="conversation" />
    </template>
  </MentionPeek>
  <Tooltip v-else-if="mark" :label="mark.tip ?? ''" :open="mark.tip ? undefined : false">
    <Tag :agent="agent" :gone="mark.tone === 'removed'" kind="agent">
      <template v-if="mark.label">{{ mark.label }}</template>
      <slot v-else />
    </Tag>
  </Tooltip>
  <template v-else><slot /></template>
</template>
