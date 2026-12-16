<script lang="ts" setup>
import { MARK_LABEL } from "~/components/org/mark/index.vue";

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
  [
    conversation,
    place.value?.group?.project.name,
    task.value && (task.value.title || Tasks.nameOf(sc.catalogue.value, task.value.slug).name),
  ]
    .filter(Boolean)
    .join(" · "),
);
</script>

<template>
  <span v-if="place" class="peek" role="group" :aria-label="place.row.title">
    <span class="head">
      <ProjectFace
        v-if="place.group"
        :icon="place.group.project.icon"
        :image="place.group.project.image"
        :name="place.group.project.name"
        :project="place.group.project.key"
        :tint="place.group.tint"
      />
      <span class="title">{{ place.row.title }}</span>
    </span>
    <span class="step">
      <OrgMark :mark="place.row.mark" />
      <span class="line" :data-working="place.row.mark === 'working'">{{ step }}</span>
    </span>
    <span class="meta">{{ meta }}</span>
  </span>
</template>

<style scoped>
.peek {
  @apply flex flex-col items-start gap-2 px-3.5 py-3 text-left;
}

.head,
.step {
  @apply flex w-full min-w-0 items-center gap-2;
}

.title {
  @apply min-w-0 flex-1 truncate ink-text-caption-strong text-ink;
}

.line {
  @apply min-w-0 flex-1 ink-text-caption-strong text-ink;
}

.meta {
  @apply w-full truncate ink-text-meta text-ink-secondary;
}
</style>
