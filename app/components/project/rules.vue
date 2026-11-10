<script lang="ts" setup>
import type { RuleAddress } from "~~/lib/sidecar/rules";

const { address } = defineProps<{ address: RuleAddress }>();

const flow = $projectFlow();
const task = $task();
const sc = useSidecar();

const projectName = computed(() => task.projects.find((one) => one.key === address.project)?.name ?? address.project);
const tasks = computed(() => Tasks.of(sc.catalogue.value));
const domainTitle = computed(
  () => tasks.value.find((one) => one.task.project === address.project && one.task.domain === address.domain)?.title,
);
const team = computed(() => tasks.value.find((one) => one.slug === address.team));
const teamDomain = computed(
  () =>
    tasks.value.find(
      (one) => one.task.project === address.project && Workstreams.isDomain(one.task) && one.task.domain === team.value?.task.domain,
    )?.title,
);
const crumbs = computed(() =>
  [projectName.value, domainTitle.value ?? teamDomain.value, team.value?.title].filter((one): one is string => !!one),
);
</script>

<template>
  <ProjectFrame title="Rules" @close="flow.close()">
    <template #title>
      <span class="crumbs">
        <span v-for="(crumb, at) in crumbs" :key="crumb" class="crumb" :data-last="at === crumbs.length - 1">
          <span v-if="at" class="slash" aria-hidden="true">/</span>{{ crumb }}
        </span>
        <span class="title">Rules</span>
      </span>
    </template>
    <ProjectRulesBody :address="address" />
  </ProjectFrame>
</template>

<style scoped>
.crumbs {
  @apply inline-flex flex-none items-center gap-1.5 typo-caption text-muted;
}

.crumb {
  @apply inline-flex items-center gap-1.5 font-medium;
}

.crumb[data-last="true"] {
  @apply font-bold text-fg;
}

.slash {
  @apply text-subtle;
}

.title {
  @apply ml-1.5 typo-subheading font-extrabold tracking-tight text-fg;
}
</style>
