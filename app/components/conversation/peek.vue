<script lang="ts">
import { MARK_LABEL } from "~/components/org/mark.vue";
import type { HoverCardAt } from "~/composables/useHoverCard";

const CARD_W = 300;

export const peekBelow = (box: DOMRect): HoverCardAt => ({
  left: Math.max(8, Math.min(box.left - 6, window.innerWidth - CARD_W - 8)),
  top: box.bottom + 4,
});
</script>

<script lang="ts" setup>
const { conversation } = defineProps<{ conversation: string }>();

const sc = useSidecar();
const tree = useOrgTree();

const place = computed(() => Org.placeOf(tree.value, conversation));
const session = computed(() => sc.sessions.value.find((one) => one.key === conversation));
const task = computed(() => {
  const slug = place.value?.row.slug;
  return slug ? Tasks.of(sc.catalogue.value).find((one) => one.slug === slug) : undefined;
});
const step = computed(() => {
  const mark = place.value?.row.mark;
  return session.value?.detail || (mark ? MARK_LABEL[mark] : "");
});
const meta = computed(() =>
  [conversation, place.value?.group?.project.name, task.value && (task.value.title || deslug(task.value.slug))]
    .filter(Boolean)
    .join(" · "),
);
</script>

<template>
  <span v-if="place" class="peek" role="group" :aria-label="place.row.title">
    <span class="head">
      <OrgAvatar v-if="place.group" :project="place.group.project" :tint="place.group.tint" />
      <span class="title">{{ place.row.title }}</span>
    </span>
    <span class="step">
      <OrgMark :mark="place.row.mark" />
      <span class="line" :data-working="place.row.mark === 'working'">{{ step }}</span>
    </span>
    <span class="meta mono-meta">{{ meta }}</span>
  </span>
</template>

<style scoped>
.peek {
  @apply flex w-75 flex-col items-start gap-2 rounded-lg border border-line bg-surface px-3.5 py-3 text-left shadow-float;
}

.head,
.step {
  @apply flex w-full min-w-0 items-center gap-2;
}

.title {
  @apply min-w-0 flex-1 truncate ink-text-caption font-medium text-ink;
}

.line {
  @apply min-w-0 flex-1 ink-text-caption leading-snug font-medium text-ink;
}

.line[data-working="true"] {
  @apply shimmer;
}

.meta {
  @apply w-full truncate text-ink-secondary normal-case;
}
</style>
