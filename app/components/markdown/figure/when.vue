<script lang="ts" setup>
import { Waiting } from "~~/shared/utils/wait";
import type { WaitEvent } from "~~/shared/types/wait";

const { event, of, text } = defineProps<{ event: WaitEvent; of: string; text: string }>();

const waits = $wait();
const reply = inject(ProseKeys.reply, undefined);

const conversation = computed(() => reply?.value?.conversation ?? "");
const ended = computed(() => waits.of(conversation.value, { event, of })?.ended);
const shows = computed(() => Waiting.partOf(["when", { event, of, text }])?.shows);
const says = computed(() => (ended.value?.isMet ? shows.value : undefined));

watch(conversation, (key) => key && void waits.load(key), { immediate: true });
</script>

<template>
  <MarkdownFigureStatus :of="of" :says="says" />
</template>
