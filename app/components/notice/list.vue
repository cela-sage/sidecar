<script lang="ts" setup>
import { AgentAvatar, Badge } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";
import { Titles } from "~~/shared/utils/titles";

const { signOffs } = defineProps<{ signOffs: TaskMeta[] }>();

const stack = $noticeStack();
const sc = useSidecar();
const nav = $nav();

const leadOf = ({ task }: TaskMeta): string | undefined => {
  if (!task.team) return undefined;
  const seat = Tasks.railOf(sc.sessions.value, task.team).find((one) => Titles.parse(nameOf(one))?.role === "AL");
  return seat ? (seat.agent?.name ?? nameOf(seat)) : undefined;
};

const isPassed = (meta: TaskMeta): boolean =>
  TicketBoard.reviewOf(meta).some((one) => one.key === "qa" && one.state === "done");
</script>

<template>
  <div class="needs" data-region="notice-list">
    <template v-if="stack.cards.length">
      <h2 class="section">
        Blocking an agent<span class="count">{{ stack.cards.length }}</span>
      </h2>
      <NoticeCard v-for="one in stack.cards" :key="one.id" :card="one" />
    </template>
    <template v-if="signOffs.length">
      <h2 class="section">
        Finished, waiting for your sign-off<span class="count">{{ signOffs.length }}</span>
      </h2>
      <button
        v-for="meta in signOffs"
        :key="meta.slug"
        class="sign plain-button focusable"
        type="button"
        @click="nav.go({ kind: 'ticket', slug: meta.slug })"
      >
        <AgentAvatar v-if="leadOf(meta)" :animated="false" :name="leadOf(meta)" rank="lead" :size="18" />
        <span class="sign-words">
          <span class="sign-title">{{ meta.title }}</span>
          <span class="sign-where">
            {{ meta.task.team ? `# ${meta.task.team}` : "No team yet" }}
            <Badge v-if="isPassed(meta)">QA passed</Badge>
          </span>
        </span>
        <span class="sign-verb">Sign off</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.needs {
  @apply flex flex-col gap-2;
}

.section {
  @apply m-0 flex items-baseline gap-2 px-1.5 pt-2 ink-text-caption font-normal text-ink-secondary;
}

.count {
  @apply text-ink-tertiary;
}

.sign {
  @apply flex items-center gap-3 rounded-lg border-0 bg-surface-raised py-3 pr-3 pl-3.5 text-left text-ink hover:bg-line;
}

.sign-words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.sign-title {
  @apply ink-text-body-strong;
}

.sign-where {
  @apply flex items-center gap-1.5 ink-text-caption text-ink-secondary;
}

.sign-verb {
  @apply inline-flex h-7 flex-none items-center rounded-full bg-surface px-3 ink-text-small font-medium text-ink;
}
</style>
