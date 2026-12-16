<script lang="ts" setup>
import { ErrorLine, Icon, Tooltip } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";

const {
  error,
  meta,
  label,
  isBusy = false,
} = defineProps<{ error?: string; meta: TaskMeta; label: string; isBusy?: boolean }>();
const emit = defineEmits<{ send: [] }>();
const draft = defineModel<string>({ required: true });

const sc = useSidecar();
const tree = useOrgTree();

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => {
  const project = meta.task.project;
  return project ? TicketBoard.ticketsOf(sc.catalogue.value, project).filter((one) => one.slug !== meta.slug) : [];
});
</script>

<template>
  <form class="composer" @submit.prevent="emit('send')">
    <div class="box">
      <ComposerInput
        v-model="draft"
        :candidates="candidates"
        :label="label"
        opens="up"
        :placeholder="label"
        :tickets="tickets"
        @send="emit('send')"
      />
      <div class="bar">
        <slot />
        <span class="spacer" />
        <slot name="end" />
        <Tooltip kbd="↵" label="Send">
          <button
            class="send plain-button focusable"
            aria-label="Send"
            :disabled="!draft.trim() || isBusy"
            type="submit"
          >
            <Icon name="arrowUp" :size="14" />
          </button>
        </Tooltip>
      </div>
    </div>
    <ErrorLine v-if="error" :text="error" />
  </form>
</template>

<style scoped>
.composer {
  @apply flex-none p-3 pt-1 pb-(--float-clear);
}

.box {
  @apply relative flex flex-col gap-1.5 rounded-xl border border-line-strong bg-surface pt-2.5 pr-2.5 pb-2 pl-3.5 transition-colors duration-quick ease-out;
}

.box:focus-within {
  @apply border-ink;
}

.bar {
  @apply flex items-center gap-2;
}

.bar > :slotted(:first-child) {
  @apply -ml-1.5;
}

.spacer {
  @apply flex-1;
}

.send {
  @apply inline-flex size-7.5 flex-none items-center justify-center rounded-full border-0 bg-ink text-canvas transition-colors duration-quick ease-out;
}

.send:disabled {
  @apply bg-surface-raised text-ink-tertiary;
}
</style>
