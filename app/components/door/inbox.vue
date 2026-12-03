<script lang="ts" setup>
import { ArrowRight } from "@lucide/vue";
import type { OrgProject } from "~/utils/org";
import type { TaskMeta } from "~/utils/tasks";

const { projects, rows } = defineProps<{ projects: OrgProject[]; rows: TaskMeta[] }>();

const task = $task();
const desk = $desk();

const routeOf = (meta: TaskMeta): OrgProject | undefined =>
  projects.find((one) => one.project.key === desk.routes[meta.slug]);
const routable = computed(() => rows.filter((one) => !!routeOf(one)));
const tintOf = (key = ""): string =>
  Tasks.tintOf(
    key,
    projects.map((one) => one.project.key),
  );

const routeTask = (meta: TaskMeta): void => {
  const to = routeOf(meta);
  if (to) void desk.place(meta, to.project);
};

const routeAll = (): void => {
  for (const one of routable.value) routeTask(one);
};
</script>

<template>
  <section class="inbox" aria-label="Backlog">
    <div class="inbox-head">
      <span class="inbox-title">Backlog</span>
      <span class="mono-meta">{{ rows.length }} to route</span>
    </div>
    <div class="inbox-rows">
      <div v-for="one in rows" :key="one.slug" class="inbox-row">
        <OrgMark mark="queued" />
        <button class="inbox-name plain-button focusable" type="button" @click="task.show({ slug: one.slug })">
          {{ one.title || deslug(one.slug) }}
        </button>
        <UiButton
          v-if="routeOf(one)"
          :data-tip="`Route to ${routeOf(one)?.project.name}'s Domain Lead`"
          :icon="ArrowRight"
          size="xs"
          variant="outline"
          @click="routeTask(one)"
          ><span class="square" :data-tint="tintOf(routeOf(one)?.project.key)" />{{
            routeOf(one)?.project.name
          }}</UiButton
        >
      </div>
    </div>
    <UiButton v-if="routable.length > 1" class="route-all" size="xs" variant="primary" @click="routeAll"
      >Route all {{ routable.length }}</UiButton
    >
  </section>
</template>

<style scoped>
.inbox {
  @apply flex flex-col gap-2;
}

.inbox-head {
  @apply flex items-center gap-2 text-ink-secondary;
}

.inbox-title {
  @apply ink-text-body font-medium text-ink;
}

.inbox-rows {
  @apply flex flex-col overflow-hidden rounded-xl border border-line;
}

.inbox-row {
  @apply box-border flex min-h-9.5 items-center gap-2 border-t border-t-line py-1.5 pr-2 pl-2.5 first:border-t-0;
}

.inbox-name {
  @apply min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left ink-text-caption text-ink;
}

.square {
  @apply size-1.75 flex-none rounded-xs bg-tint;
}

.route-all {
  @apply self-start;
}
</style>
