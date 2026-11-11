<script lang="ts" setup>
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();

const KIND_LINE = { team: "team channel", domain: "domain channel", other: "channel" } as const;

const sc = useSidecar();
const task = $task();

const where = computed(() => {
  const { project, domain } = meta.task;
  const home = task.projects.find((one) => one.key === project)?.name;
  const lead = Workstreams.isDomain(meta.task)
    ? undefined
    : Tasks.withDomains(sc.catalogue.value).find(
        (one) => Workstreams.isDomain(one.task) && one.task.project === project && one.task.domain === domain,
      )?.title;
  const kind = KIND_LINE[ChannelMembers.kindOf(sc.catalogue.value, meta.slug)];
  return [home, lead, kind].filter(Boolean).join(" · ");
});
</script>

<template>
  <span class="card" role="group" :aria-label="`#${meta.slug}`">
    <span class="head">
      <span class="tile" aria-hidden="true">#</span>
      <span class="title">{{ meta.title || deslug(meta.slug) }}</span>
    </span>
    <span class="meta mono-meta">{{ where }}</span>
  </span>
</template>

<style scoped>
.card {
  @apply flex w-75 flex-col items-start gap-2 rounded-xl border border-border bg-raised px-3.5 py-3 text-left shadow-lg;
}

.head {
  @apply flex w-full min-w-0 items-center gap-2;
}

.tile {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-md bg-sunken typo-mono-meta font-bold text-muted;
}

.title {
  @apply min-w-0 flex-1 truncate typo-caption font-bold text-fg;
}

.meta {
  @apply w-full truncate text-muted normal-case;
}
</style>
