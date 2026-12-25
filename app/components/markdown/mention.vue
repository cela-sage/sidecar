<script lang="ts" setup>
import { Tag, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";

const { word } = defineProps<{ word: string }>();

const cast = inject(ProseKeys.cast, undefined);
const nav = $nav();
const tree = useOrgTree();

const mark = computed(() => cast && ChannelCast.markOf(word, cast.value));
const speaker = computed(() => mark.value?.speaker);
const agent = computed(() => (speaker.value?.face ? agentOf(speaker.value) : undefined));
const conversation = computed(() => {
  const key = speaker.value?.key;
  return key && Org.placeOf(tree.value, key) ? key : undefined;
});

const tip = computed(() => (conversation.value ? Org.seatOf(tree.value, conversation.value) : (mark.value?.tip ?? "")));

const open = (): void => {
  if (conversation.value) nav.go({ kind: "conversation", key: conversation.value });
};
</script>

<template>
  <Tooltip v-if="mark" :label="tip" :open="tip ? undefined : false">
    <Tag
      :agent="agent"
      :asleep="agent?.asleep"
      :gone="mark.tone === 'removed'"
      kind="agent"
      v-on="conversation ? { click: open } : {}"
    >
      <template v-if="mark.label">{{ mark.label }}</template>
      <slot v-else />
    </Tag>
  </Tooltip>
  <template v-else><slot /></template>
</template>
