<script lang="ts" setup>
import { Icon } from "@cela/design";
import { useNow } from "@vueuse/core";

const { project } = defineProps<{ project: string }>();

const sidecar = $sidecar();
const routine = $routine();
const { lead: projectLead } = $project();
const now = useNow({ interval: 60_000 });

const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));
const days = computed(() => ComingDays.of(routine.inProject(project), now.value.getTime()));

onBeforeUnmount(() => (routine.opened = undefined));
</script>

<template>
  <section class="coming" aria-label="Coming up" data-region="coming">
    <header class="head window-head">
      <Icon name="clock" :size="20" />
      <h1 class="name">Coming up</h1>
    </header>
    <div class="days">
      <section v-for="day in days" :key="day.name" class="day" :aria-label="day.name">
        <h2 class="title">{{ day.name }}</h2>
        <div class="items">
          <template v-for="one in day.items" :key="one.id">
            <RoutineReminder v-if="one.kind === 'reminder'" :cast="cast" :reminder="one.reminder" />
            <RoutineRow v-else :at="one.at" :cast="cast" :ran="one.ran" :routine="one.routine" />
          </template>
        </div>
      </section>
      <p v-if="routine.isLoaded && !days.length" class="none">
        Nothing is coming up. Ask {{ projectLead.look.name }} to do something every Monday, or each time a check fails.
      </p>
    </div>
    <ConversationPrompt is-quiet />
  </section>
</template>

<style scoped>
.coming {
  @apply absolute inset-0 flex flex-col;
}

.head {
  @apply flex h-16 flex-none items-center gap-3 border-b border-b-line pr-3 pl-4;
}

.name {
  @apply m-0 ink-text-subheading font-medium;
}

.days {
  @apply mx-auto box-border flex min-h-0 w-full max-w-220 flex-1 scrollbar-none flex-col gap-6 overflow-y-auto p-6;
}

.day {
  @apply flex flex-none gap-3;
}

.title {
  @apply m-0 w-32 flex-none pt-4 ink-text-body-lg font-medium text-ink-tertiary;
}

.items {
  @apply flex min-w-0 flex-1 flex-col gap-2;
}

.none {
  @apply state-line m-auto max-w-90 text-center text-pretty;
}
</style>
