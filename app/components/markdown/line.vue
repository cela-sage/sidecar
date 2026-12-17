<script lang="ts">
import { Tag, Tooltip } from "@cela/design";
import type { InjectionKey } from "vue";
import type { LineSpan } from "~/utils/editor/code/notes";

export const revealLines: InjectionKey<(lines: LineSpan) => void> = Symbol("reveal-lines");
</script>

<script lang="ts" setup>
const { from, to } = defineProps<{ from: number; to: number }>();

const reveal = inject(revealLines, undefined);
</script>

<template>
  <Tooltip :label="`Show ${from === to ? `line ${from}` : `lines ${from}-${to}`}`">
    <Tag kind="file" @click="reveal?.([from, to])"><slot /></Tag>
  </Tooltip>
</template>
