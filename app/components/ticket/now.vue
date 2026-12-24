<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { Speaker } from "~/utils/channel/cast";
import { TicketBoard } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";

type StepState = "done" | "now" | "next";

interface Step {
  key: string;
  name: string;
  state: StepState;
  who?: string;
  /** The ticket of its own this step is. */
  slug?: string;
}

const { meta, owner } = defineProps<{ meta: TaskMeta; owner: Speaker }>();

const STATE_OF = { completed: "done", in_progress: "now", pending: "next" } as const;

const sc = useSidecar();
const boards = $boards();
const nav = $nav();
const talk = $ticketTalk();
const isOpen = ref(false);

const nameBy = (key?: string): string | undefined => {
  const session = sc.sessions.value.find((one) => one.key === key);
  return session && (session.agent?.name ?? nameOf(session));
};

const stateOf = (one: TaskMeta): StepState => {
  const at = TicketBoard.columnOf(one.task);
  if (at === "done") return "done";
  return at === "next" ? "next" : "now";
};

const tasks = computed(() => (meta.task.state === "running" ? TicketBoard.subtasksOf(boards.all, meta) : []));
const steps = computed((): Step[] => [
  ...TicketBoard.childrenOf(sc.catalogue.value, meta.slug).map((one) => ({
    key: one.slug,
    name: one.title,
    slug: one.slug,
    state: stateOf(one),
    ...(one.task.team ? { who: `# ${Tasks.nameOf(sc.catalogue.value, one.task.team).name}` } : {}),
  })),
  ...tasks.value.map(({ id, owner: key, status, subject }) => {
    const who = nameBy(key);
    return { key: id, name: subject, state: STATE_OF[status], ...(who ? { who } : {}) };
  }),
]);

const doing = computed(() => tasks.value.find((one) => one.status === "in_progress"));
const line = computed(() => {
  if (talk.isWriting) return "writing it up";
  if (doing.value) return doing.value.doing ?? doing.value.subject;
  return steps.value.length
    ? `${steps.value.filter((one) => one.state === "done").length} of ${steps.value.length} done`
    : "";
});
const isLive = computed(() => talk.isWriting || !!doing.value);

const open = ({ slug }: Step): void => {
  if (slug) nav.go({ kind: "ticket", slug });
};
</script>

<template>
  <div v-if="line" class="now">
    <ChannelFace class="face" look="faded" :size="36" :speaker="owner" />
    <div class="says">
      <b class="name">{{ owner.name }}</b>
      <button
        class="line plain-button focusable"
        :aria-expanded="steps.length ? isOpen : undefined"
        :disabled="!steps.length"
        type="button"
        @click="isOpen = !isOpen"
      >
        <span :class="{ breathe: isLive }" role="status">{{ line }}</span>
        <Icon v-if="steps.length" class="chevron" name="chevronDown" />
      </button>
      <ol v-if="isOpen" class="steps">
        <li v-for="one in steps" :key="one.key" class="step" :data-state="one.state">
          <span class="node" aria-hidden="true">
            <Icon v-if="one.state === 'done'" name="check" />
            <i v-else class="dot" :class="{ breathe: one.state === 'now' }" />
          </span>
          <button v-if="one.slug" class="subject plain-button focusable" type="button" @click="open(one)">
            {{ one.name }}
          </button>
          <span v-else class="subject">{{ one.name }}</span>
          <span v-if="one.who" class="who">{{ one.who }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.now {
  @apply flex gap-3;
}

.face {
  @apply w-9 flex-none;
}

.says {
  @apply flex min-w-0 flex-1 flex-col items-start gap-0.5;
}

.name {
  @apply ink-text-body-lg font-medium;
}

.line {
  @apply inline-flex max-w-full items-center gap-2 text-left ink-text-body-lg text-ink-tertiary;
}

.line:enabled:hover {
  @apply text-ink-secondary;
}

.chevron {
  @apply flex-none transition-transform duration-quick ease-out;
}

.line[aria-expanded="true"] .chevron {
  @apply rotate-180;
}

.steps {
  @apply m-0 mt-2 flex w-full list-none flex-col gap-2.5 p-0;
}

.step {
  @apply flex min-w-0 items-start gap-2.5 ink-text-body;
}

.node {
  @apply grid h-5.5 w-4 flex-none place-items-center text-ink-tertiary;
}

.dot {
  @apply size-1.5 rounded-full bg-ink-tertiary;
}

.step[data-state="now"] .dot {
  @apply bg-ink;
}

.subject {
  @apply min-w-0 text-left text-pretty text-ink-secondary;
}

button.subject:hover {
  @apply underline underline-offset-4;
}

.step[data-state="now"] .subject {
  @apply text-ink;
}

.who {
  @apply flex-none text-ink-tertiary;
}
</style>
