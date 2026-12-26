<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
import type { AgentFace, LatestMessage, Presence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { Mark } from "~/utils/org/seat";

const {
  agent,
  conversation,
  count = 0,
  depth = 0,
  foldTip,
  isChannel = false,
  isFront = false,
  isOpen = false,
  latest,
  mark,
  name,
  presence,
  role,
  tip,
} = defineProps<{
  agent?: AgentFace;
  conversation?: string;
  count?: number;
  depth?: number;
  /** What the arrow at its end folds away or shows, where it has one. */
  foldTip?: string;
  isChannel?: boolean;
  isFront?: boolean;
  isOpen?: boolean;
  latest?: LatestMessage;
  mark: Mark;
  name: string;
  presence?: Presence;
  role?: Role;
  tip?: string;
}>();
const emit = defineEmits<{ fold: []; open: [] }>();
const slots = defineSlots<{ default?: () => unknown; lead?: () => unknown }>();

const { menu } = $conversation();
const saved = $saved();
const leaving = useOrgLeaving();
const root = useTemplateRef<HTMLElement>("root");

const isLit = computed(() => !!conversation && menu.lit === conversation);
const away = computed(() => Org.presenceOf({ mark, presence }));
const isNews = computed(() => Org.isNews(mark));
const said = computed(() => (saved.org.hasLatest ? latest : undefined));
const words = computed(() => (said.value?.by === "you" ? `You: ${said.value.text}` : said.value?.text));
const called = computed(() => (role === "EA" ? ROLE_NAME.EA : (agent?.name ?? name)));

onBeforeUnmount(() => {
  if (root.value && conversation && agent)
    leaving.agent({ key: conversation, row: root.value, who: faceOf({ ...agent, role }) });
});
</script>

<template>
  <div
    ref="root"
    class="row"
    role="treeitem"
    :aria-expanded="foldTip ? isOpen : undefined"
    :data-asleep="!!agent && away === 'offline'"
    :data-channel="isChannel"
    :data-conversation="conversation"
    :data-depth="depth"
    :data-front="isFront"
    :data-lit="isLit"
    :data-mark="mark"
    :data-role="role"
    :data-said="!!said"
    :data-tall="saved.org.hasLatest && (isChannel || !!agent)"
    :data-news="isNews"
  >
    <Tooltip class="fill" :label="tip ?? name" :open="agent || !tip ? false : undefined">
      <button class="open plain-button focusable" type="button" @click="emit('open')">
        <span class="lead" :data-channel="isChannel" :data-face="!!agent" aria-hidden="true">
          <slot v-if="slots.lead" name="lead" />
          <OrgAgentIcon
            v-else-if="agent"
            :face="agent"
            :name="agent.name"
            :presence="away"
            :role="role"
            :size="28"
            :state="Org.faceStateOf(mark)"
          />
          <Icon v-else name="message" />
        </span>
        <span class="words">
          <span class="line">
            <span class="name">{{ called }}</span>
            <time v-if="said" class="at">{{ When.brief(said.at) }}</time>
          </span>
          <span v-if="said" class="line latest">
            <span class="text">{{ words }}</span>
          </span>
        </span>
        <span v-if="count" class="count">{{ count }}</span>
        <OrgDot v-else-if="isNews" class="flag" :mark="mark" />
      </button>
    </Tooltip>
    <slot />
    <Tooltip v-if="foldTip" class="folds" :data-open="isOpen" :label="foldTip">
      <IconButton icon="chevronRight" :label="foldTip" size="sm" @click.stop="emit('fold')" />
    </Tooltip>
  </div>
</template>

<style scoped>
.fill {
  @apply flex h-full min-w-0 flex-1;
}

.row {
  @apply relative box-border flex h-9 flex-none items-center gap-2 rounded-lg px-2 text-ink transition-colors duration-quick ease-out;
}

.row[data-tall="true"] {
  @apply h-12;
}

.row[data-depth="1"] {
  @apply pl-7;
}

.row[data-depth="2"] {
  @apply pl-12;
}

.row:is([data-front="true"], [data-lit="true"]) {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }
}

.open {
  @apply relative flex h-full min-w-0 flex-1 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit;
}

.lead {
  @apply grid size-7 flex-none origin-left place-items-center rounded-md text-ink-secondary transition duration-base ease-out;
}

.lead[data-channel="true"] {
  @apply bg-surface-raised;
}

.row:is(:hover, [data-front="true"], [data-lit="true"]) .lead[data-channel="true"] {
  @apply bg-line;
}

.words {
  @apply flex min-w-0 flex-1 flex-col transition-opacity duration-base ease-in;
}

.line {
  @apply flex min-w-0 items-baseline gap-2;
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-body;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary tabular-nums transition-opacity duration-quick ease-out;
}

.latest {
  @apply ink-text-small text-ink-tertiary;
}

.text {
  @apply min-w-0 flex-1 truncate;
}

/* White words and one white dot are what waits on you, and nothing else here is white but a name. */
.row[data-news="true"] .latest {
  @apply text-ink;
}

.row[data-asleep="true"]:not([data-news="true"]) .name {
  @apply text-ink-tertiary;
}

.count {
  @apply grid h-4.5 min-w-4.5 flex-none place-items-center rounded-full bg-invert px-1 ink-text-caption font-medium text-on-invert tabular-nums;
}

.flag {
  @apply flex-none;
}

/* With two lines, both stand at the end of the second, under the time. */
.row[data-said="true"] :is(.count, .flag) {
  @apply absolute right-0 bottom-1.5;
}

.row[data-said="true"] .flag {
  @apply bottom-2.5;
}

.row[data-said="true"]:not([data-closed="true"]):has(.count, .flag) .latest {
  @apply pr-6;
}

.folds {
  @apply absolute top-1 right-1 rounded-full bg-surface-raised opacity-0 transition-opacity duration-instant ease-out;
}

.folds[data-open="true"] :deep(svg) {
  @apply rotate-90;
}

.row:hover .folds,
.folds:focus-within {
  @apply opacity-100;
}

/* While its team or domain is closed, a row is only its face at the end of that one's name, and its words come back last. */
.row[data-tucked] {
  @apply bg-transparent;
}

.row[data-tucked] .words {
  @apply opacity-0 duration-instant ease-out;
}

.row[data-tucked="face"] .lead {
  translate: var(--tuck-x) 0;
  scale: calc(18 / 28);
}

.row[data-tucked="gone"] .lead,
.row:is([data-tucked], [data-closed="true"]) :is(.count, .flag, .folds),
.row[data-closed="true"] .at {
  @apply opacity-0;
}

.row[data-closed="true"] .latest {
  padding-right: var(--tuck-room);
}

@container side (max-width: 9rem) {
  .row[data-depth] {
    @apply pl-4;
  }

  .row:has(.lead:is([data-face="true"], [data-channel="true"])) {
    @apply h-12;
  }

  /* With no name beside it a face is all there is to know an agent by, so it stands larger. */
  .row:not([data-tucked]) .lead {
    scale: calc(36 / 28);
  }

  .words {
    @apply opacity-0;
  }

  .folds {
    @apply hidden;
  }

  .row :is(.count, .flag) {
    @apply absolute top-0 right-auto bottom-auto left-7;
  }

  /* Among faces a channel is only its tile, so it shows while something in it waits or it is the one open. */
  .row[data-channel="true"]:not([data-front="true"], [data-news="true"]) {
    @apply hidden;
  }
}
</style>
