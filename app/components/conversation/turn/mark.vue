<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { BoardItem, BoardStatus } from "~~/shared/types/board";

export interface BoardLead {
  key: string;
  name: string;
}

const CHOICES: { status: BoardStatus; label: string }[] = [
  { status: "pending", label: "Todo" },
  { status: "in_progress", label: "In progress" },
  { status: "completed", label: "Done" },
];

const {
  item,
  isRunning,
  isWaiting = false,
  lead,
  tasks,
} = defineProps<{ item: BoardItem; isRunning: boolean; isWaiting?: boolean; lead?: BoardLead; tasks?: BoardItem[] }>();
const emit = defineEmits<{ failed: [failure: string | undefined] }>();

const desk = $desk();
const { presence, turn } = $conversation();
const sidecar = $sidecar();
const talker = useTalker(() => sidecar.sessionKey);

const popover = useTemplateRef<{ close: () => void }>("popover");
const trigger = useTemplateRef<HTMLElement>("trigger");
const isOpen = ref(false);

const word = computed(() => CHOICES.find(({ status }) => status === item.status)?.label);
const others = computed(() => CHOICES.filter(({ status }) => status !== item.status));
const list = computed((): BoardItem[] => tasks ?? turn.board);
const when = computed(() => {
  if (!lead && presence.isOffline) return `${talker.value.name} hears this when they wake up.`;
  return `${lead?.name ?? talker.value.name} hears this ${lead || isRunning ? "at their next step" : "with your next message"}.`;
});

watch(isOpen, (open) => {
  if (!open) trigger.value?.focus();
});

const pick = async (status: BoardStatus): Promise<void> => {
  popover.value?.close();
  const { id, status: was } = item;
  if (status === was) return;
  const isLast = status === "completed" && !list.value.some((one) => one.id !== id && one.status !== "completed");
  const { length } = list.value;
  emit("failed", undefined);
  const deny = await turn.mark({ id, status, on: lead?.key });
  if (deny) return emit("failed", withNextStep(deny, "Mark it again in a moment."));
  if (status !== "completed") return;
  desk.offer(isLast ? `All ${length} done` : "Marked done", () => turn.mark({ id, status: was, on: lead?.key }));
};
</script>

<template>
  <Popover ref="popover" v-model:open="isOpen" align="start" placement="top" width="w-61">
    <template #trigger="{ open }">
      <Tooltip label="Change its status">
        <button
          ref="trigger"
          class="mark plain-button focusable"
          aria-haspopup="menu"
          data-region="turn-mark"
          type="button"
          :aria-expanded="open"
          :aria-label="`${word}. Change its status`"
          :data-open="open"
        >
          <span class="box">
            <OrgMark v-if="isWaiting" mark="needs" />
            <ConversationTurnStatus v-else :status="item.status" />
          </span>
          <span class="word">{{ word }}</span>
        </button>
      </Tooltip>
    </template>
    <MenuList data-region="turn-mark-menu" label="Status">
      <MenuItem v-for="choice in others" :key="choice.status" @click="pick(choice.status)">
        <span class="line">
          <span class="box"><ConversationTurnStatus :status="choice.status" /></span>
          {{ choice.label }}
        </span>
      </MenuItem>
      <MenuSeparator />
      <p class="when">{{ when }}</p>
    </MenuList>
  </Popover>
</template>

<style scoped>
.mark {
  @apply -m-1.5 inline-flex size-5 flex-none items-center justify-center rounded-sm border-0 bg-transparent p-0;
}

.word {
  @apply hidden;
}

/* Open, the button is the menu's own line for the status it has now, so it takes that status's name. */
.ink-popover__mouth .mark {
  @apply m-0 w-auto gap-2 ink-text-body text-ink;
}

.ink-popover__mouth .word {
  @apply inline;
}

.mark[data-open="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .mark:hover {
    @apply bg-surface-raised;
  }
}

.line {
  @apply flex min-w-0 items-center gap-2;
}

.box {
  @apply inline-flex size-5 flex-none items-center justify-center;
}

.when {
  @apply m-0 px-2.5 pt-1 pb-1 ink-text-caption text-pretty text-ink-secondary;
}
</style>
