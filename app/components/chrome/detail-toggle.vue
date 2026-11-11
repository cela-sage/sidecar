<script lang="ts" setup>
import { ListTree, MessageSquareText, ScrollText } from "@lucide/vue";
import type { Component } from "vue";
import type { ChatDetail } from "~/composables/useChatDetail";
import type { ActionShape } from "~/components/chrome/action.vue";

const { shape = "island", size } = defineProps<{ shape?: ActionShape; size?: "sm" | "md" }>();

interface DetailRow {
  hint: string;
  icon: Component;
  label: string;
}

const ROWS: Record<ChatDetail, DetailRow> = {
  answers: { hint: "Your messages and Claude's answers, nothing else", icon: MessageSquareText, label: "Answers" },
  default: { hint: "The chat with its tool calls tidied up", icon: ListTree, label: "Default" },
  verbose: { hint: "Every tool call on its own row, with its input and output", icon: ScrollText, label: "Verbose" },
};

const chat = useChatDetail();
const popover = useTemplateRef<{ close: () => void }>("popover");
const now = computed(() => ROWS[chat.detail.value]);

const pick = (detail: ChatDetail): void => {
  chat.detail.value = detail;
  popover.value?.close();
};
</script>

<template>
  <UiPopover ref="popover" :estimated-height="150" placement="bottom" width="w-72">
    <template #trigger>
      <ChromeAction
        aria-haspopup="menu"
        data-region="detail-toggle"
        :icon="now.icon"
        :shape="shape"
        :size="size"
        :tip="`Chat detail · ${now.label}`"
      />
    </template>
    <div class="menu" role="menu" aria-label="Chat detail">
      <UiMenuItem
        v-for="(row, detail) in ROWS"
        :key="detail"
        :aria-pressed="chat.detail.value === detail"
        :icon="row.icon"
        @click="pick(detail)"
      >
        <span class="row">
          <span>{{ row.label }}</span>
          <span class="hint">{{ row.hint }}</span>
        </span>
      </UiMenuItem>
    </div>
  </UiPopover>
</template>

<style scoped>
.menu {
  @apply flex flex-col gap-0.5 p-1;
}

.row {
  @apply flex min-w-0 flex-1 flex-col text-left;
}

.hint {
  @apply typo-caption text-muted;
}
</style>
