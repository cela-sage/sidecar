<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { BoardItem, BoardStatus } from "~~/shared/types/turn";

export interface BoardLead {
  key: string;
  name: string;
}

const CHOICES: { status: BoardStatus; label: string }[] = [
  { status: "pending", label: "Todo" },
  { status: "in_progress", label: "In progress" },
  { status: "completed", label: "Done" },
];
const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

const {
  item,
  isRunning,
  isWaiting = false,
  lead,
  tasks,
} = defineProps<{ item: BoardItem; isRunning: boolean; isWaiting?: boolean; lead?: BoardLead; tasks?: BoardItem[] }>();

const chrome = useChrome();
const desk = $desk();
const presence = $presence();
const turn = $turn();

const popover = useTemplateRef<{ close: () => void }>("popover");
const trigger = useTemplateRef<HTMLElement>("trigger");
const menu = useTemplateRef<HTMLElement>("menu");

const word = computed(() => CHOICES.find(({ status }) => status === item.status)?.label);
const list = computed((): BoardItem[] => tasks ?? turn.board);
const when = computed(() => {
  if (lead) return `${lead.name} hears this at its next step, and a task marked Done by you counts as verified.`;
  if (presence.isOffline) return "It's offline, so it hears this when it wakes.";
  return isRunning
    ? "Claude hears this at its next step, and this turn carries on."
    : "Claude hears this on its next turn.";
});

watch(menu, (opened) => {
  if (opened) opened.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  else trigger.value?.focus();
});

const move = (event: KeyboardEvent): void => {
  const step = STEPS[event.key];
  if (!step || !menu.value) return;
  event.preventDefault();
  const rows = [...menu.value.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
  const active = document.activeElement;
  const at = active instanceof HTMLElement ? rows.indexOf(active) : -1;
  rows[(at + step + rows.length) % rows.length]?.focus();
};

const pick = async (status: BoardStatus): Promise<void> => {
  popover.value?.close();
  const { id, status: was } = item;
  if (status === was) return;
  const isLast = status === "completed" && !list.value.some((one) => one.id !== id && one.status !== "completed");
  const { length } = list.value;
  const deny = await turn.mark({ id, status, on: lead?.key });
  if (deny) return chrome.toast(deny, "destructive");
  if (status !== "completed") return;
  const done = lead ? `All ${length} verified` : `All ${length} done, so the board left`;
  desk.offer(isLast ? done : "Marked done", () => turn.mark({ id, status: was, on: lead?.key }));
};
</script>

<template>
  <Popover ref="popover" :estimated-height="170" placement="top" width="w-61 translate-x-25">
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
          <OrgMark v-if="isWaiting" mark="needs" />
          <ConversationTurnStatus v-else :status="item.status" />
        </button>
      </Tooltip>
    </template>
    <div ref="menu" class="menu" aria-label="Status" data-region="turn-mark-menu" role="menu" @keydown="move">
      <button
        v-for="choice in CHOICES"
        :key="choice.status"
        class="choice plain-button focusable"
        role="menuitemradio"
        type="button"
        :aria-checked="choice.status === item.status"
        @click="pick(choice.status)"
      >
        <span class="box"><ConversationTurnStatus :status="choice.status" /></span>
        <span class="label">{{ choice.label }}</span>
        <span v-if="choice.status === item.status" class="now">now</span>
      </button>
      <p class="when">{{ when }}</p>
    </div>
  </Popover>
</template>

<style scoped>
.mark {
  @apply -m-1.5 inline-flex size-5 flex-none items-center justify-center rounded-sm border-0 bg-transparent p-0;
}

.mark[data-open="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .mark:hover {
    @apply bg-surface-raised;
  }

  .choice:hover {
    @apply bg-line;
  }
}

.menu {
  @apply box-border flex flex-col gap-0.5 p-1;
}

.choice {
  @apply box-border flex h-7.5 items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left ink-text-small font-medium text-ink;
}

.choice[aria-checked="true"] {
  @apply bg-line;
}

.box {
  @apply inline-flex size-5 flex-none items-center justify-center;
}

.label {
  @apply min-w-0 flex-1;
}

.now {
  @apply flex-none ink-text-meta font-medium text-ink-secondary;
}

.when {
  @apply m-0 mt-0.5 border-t border-t-line px-2 pt-2 pb-1 ink-text-caption leading-snug text-pretty text-ink-secondary;
}
</style>
