<script lang="ts" setup>
import { Tag } from "@cela/design";
import type { PromptName } from "~/utils/composer";

const { namesIn, text } = defineProps<{ namesIn: (said: string) => PromptName[]; text: string }>();

const name = computed(() => namesIn(text)[0]);
</script>

<template>
  <Tag
    v-if="name"
    :agent="name.agent"
    :asleep="name.agent?.asleep"
    class="pill"
    :gone="name.isGone"
    :kind="name.kind"
    tabindex="-1"
  >
    {{ name.label }}
  </Tag>
  <template v-else>{{ text }}</template>
</template>

<style scoped>
.pill {
  @apply pointer-events-none;
}
</style>
