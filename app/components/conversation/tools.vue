<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/types/reaction";

const QUICK = ["👍", "❤️", "😂", "🔥", "👀"] as const;

const {
  canReact = false,
  canReply = false,
  reactions = [],
} = defineProps<{ canReact?: boolean; canReply?: boolean; reactions?: ReactionItem[] }>();
const emit = defineEmits<{ react: [emoji: string]; reply: [] }>();
</script>

<template>
  <ReactionQuick v-if="canReact" :emojis="QUICK" :reactions="reactions" @pick="emit('react', $event)" />
  <Tooltip v-if="canReply" label="Reply">
    <IconButton icon="textQuote" label="Reply" size="sm" @click="emit('reply')" />
  </Tooltip>
</template>
