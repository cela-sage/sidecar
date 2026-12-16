<script lang="ts" setup>
import { type Agent, MenuItem, MenuLabel, MenuList, Tag } from "@cela/design";
import type { MentionSymbol } from "~/utils/mentions";

export interface QuickTag {
  id: string;
  kind: "agent" | "ticket";
  name: string;
  agent?: Agent;
}

const { tags } = defineProps<{ tags: QuickTag[] }>();
const emit = defineEmits<{ type: [symbol: MentionSymbol] }>();

const HELP: { symbol: MentionSymbol; name: string; why: string }[] = [
  { symbol: "@", name: "Someone", why: "Point it at an agent in the tree" },
  { symbol: "#", name: "A conversation", why: "Bring a conversation in" },
  { symbol: "!", name: "A ticket", why: "Attach a ticket from the board" },
];
</script>

<template>
  <div class="list">
    <template v-if="tags.length">
      <MenuLabel>Goes with it</MenuLabel>
      <div class="tags">
        <Tag v-for="tag in tags" :key="tag.id" :agent="tag.agent" :kind="tag.kind">{{ tag.name }}</Tag>
      </div>
      <p class="note">Chief of Staff reads them with your prompt. Nobody else is woken.</p>
    </template>
    <MenuList v-else :autofocus="false" class="help" label="Tag anything">
      <MenuLabel>Tag anything</MenuLabel>
      <MenuItem v-for="one in HELP" :key="one.symbol" @click="emit('type', one.symbol)" @mousedown.prevent>
        <span class="line">
          <kbd class="ink-kbd">{{ one.symbol }}</kbd>
          <span class="name">{{ one.name }}</span>
        </span>
        <template #end>
          <span class="meta">{{ one.why }}</span>
        </template>
      </MenuItem>
    </MenuList>
  </div>
</template>

<style scoped>
.list {
  @apply box-border flex min-h-38 flex-col gap-px border-t border-t-line p-2;
}

.help {
  @apply static min-w-0 border-0 bg-transparent p-0 shadow-none;
}

.line {
  @apply flex min-w-0 items-center gap-2.5;
}

.name {
  @apply min-w-0 truncate;
}

.meta {
  @apply min-w-0 truncate ink-text-caption text-ink-tertiary;
}

.tags {
  @apply flex flex-wrap gap-2 px-2 pt-1.5 pb-2.5;
}

.note {
  @apply m-0 px-2 pb-1.5 ink-text-small text-ink-tertiary;
}
</style>
