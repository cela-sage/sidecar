<script lang="ts" setup>
import { ListRow, Tooltip } from "@cela/design";
import type { MentionWhere } from "~~/shared/types/workstream/history";
import type { Speaker } from "~/utils/channel/cast";
import type { TimelineRow } from "~/utils/workstream/timeline";

const { row, isPicked = false } = defineProps<{ row: TimelineRow; isPicked?: boolean }>();
const emit = defineEmits<{ pick: [] }>();

const nav = $nav();
const channel = $channel();
const sidecar = $sidecar();

const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
// A gone conversation keeps its role's name, since nothing live says who it was.
const speaker = computed((): Speaker => {
  const key = row.who === "YOU" ? "YOU" : row.from;
  const known = key ? cast.value.get(key) : undefined;
  if (known) return known;
  const name = row.who === "YOU" || row.who === "UNSEATED" ? "A conversation" : ROLE_NAME[row.who];
  return { key: key ?? "", kind: "agent", name, work: "", isMember: false, presence: "removed" };
});
const hasKey = computed(() => speaker.value.kind !== "you" && !!speaker.value.key);

const open = (where: MentionWhere): void => {
  if (where.kind === "channel") return channel.land({ slug: where.slug, post: where.post });
  nav.go(
    where.kind === "conversation" ? { kind: "conversation", key: where.key } : { kind: "ticket", slug: where.slug },
  );
};

const at = computed(() => (When.isToday(row.at) ? When.clock(row.at) : When.day(row.at)));
</script>

<template>
  <ListRow
    class="row focusable"
    :current="isPicked"
    data-region="task-history-row"
    :data-picked="isPicked"
    :data-you="row.who === 'YOU'"
    @click="emit('pick')"
  >
    <span class="at mono-meta">{{ at }}</span>
    <ChannelFace class="face" look="plain" :size="20" :speaker="speaker" />
    <span class="body">
      <Tooltip v-if="hasKey" :label="speaker.key">
        <span class="name">{{ speaker.name }}</span>
      </Tooltip>
      <span v-else class="name">{{ speaker.name }}</span>
      <span class="text">
        <strong v-if="row.lead">{{ row.lead }}</strong>
        <span>{{ row.text }}</span>
      </span>
      <span v-if="row.chips.length" class="chips">
        <span v-for="chip in row.chips" :key="chip" class="chip mono-meta">{{ chip }}</span>
        <span
          v-if="row.where"
          class="chip link mono-meta"
          role="link"
          tabindex="0"
          @click.stop="open(row.where)"
          @keydown.enter.stop="open(row.where)"
        >
          open
        </span>
      </span>
    </span>
  </ListRow>
</template>

<style scoped>
.row {
  @apply grid grid-cols-[--spacing(9)_--spacing(6)_minmax(0,1fr)] items-start gap-x-2 rounded-lg border border-transparent px-2 py-2.25 text-ink;
}

.row[data-picked="true"] {
  @apply border-line-strong;
}

.at {
  @apply pt-1.25 text-ink-secondary normal-case;
}

.row[data-picked="true"] .at {
  @apply text-ink;
}

.face {
  @apply mt-0.5;
}

.name {
  @apply ink-text-caption font-medium text-ink;
}

.body {
  @apply flex min-w-0 flex-col items-start gap-1.25;
}

.text {
  @apply line-clamp-3 ink-text-caption leading-snug wrap-anywhere text-ink-secondary;
}

.row[data-you="true"] .text,
.row[data-picked="true"] .text {
  @apply text-ink;
}

.row[data-picked="true"] .text {
  @apply line-clamp-none whitespace-pre-line;
}

.chips {
  @apply flex flex-wrap gap-1.25;
}

.chip {
  @apply rounded-full bg-surface-raised px-1.75 py-px tracking-normal text-ink-secondary normal-case;
}

.row[data-picked="true"] .chip {
  @apply bg-surface;
}

.link {
  @apply cursor-pointer text-ink underline underline-offset-2;
}
</style>
