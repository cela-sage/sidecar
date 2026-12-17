<script lang="ts" setup>
import type { TaskLook } from "~/utils/workstream/look";
import type { TaskStory } from "~/utils/workstream/timeline";

const { story } = defineProps<{ story: TaskStory }>();

interface Note {
  look: TaskLook;
  title: string;
  text: string;
}

const day = (at: string): string => (When.isToday(at) ? When.clock(at) : When.day(at));

const note = computed<Note | undefined>(() => {
  const { archived, finished, resumed, waiting } = story;
  if (waiting)
    return {
      look: "waiting",
      title: `Waiting${waiting.on ? ` on ${waiting.on}` : ""} since ${day(waiting.since)}`,
      text: `Nothing for you to do, like WAIT on your board.${waiting.reason ? ` It waits until ${waiting.reason}.` : ""} The Individual Contributor picks it back up when they do.`,
    };
  if (resumed)
    return {
      look: "running",
      title: `${resumed.on ?? "They"} came back at ${day(resumed.at)}`,
      text: `The Individual Contributor picked the workstream back up on its own after ${resumed.waited}.`,
    };
  if (finished)
    return {
      look: "needs",
      title: `Finished at ${day(finished.at)}`,
      text: "The Individual Contributor finished its work, and only you archive it. Check it, take its agents offline, then archive it from the strip.",
    };
  if (archived)
    return {
      look: "archived",
      title: `Archived at ${day(archived.at)}`,
      text:
        archived.who === "YOU"
          ? "You checked it and archived it."
          : "An Individual Contributor closed it, before archiving became your mark.",
    };
  return undefined;
});
</script>

<template>
  <div v-if="note" class="note" role="status" data-region="task-note" :data-look="note.look">
    <WorkstreamDot class="note-dot" :look="note.look" />
    <span class="lines">
      <span class="title">{{ note.title }}</span>
      <span class="text">{{ note.text }}</span>
    </span>
  </div>
</template>

<style scoped>
.note {
  @apply flex items-start gap-2.5 rounded-xl border border-line bg-surface-raised px-3.5 py-3;
}

.note-dot {
  @apply mt-1.25 size-2 flex-none;
}

.lines {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.title {
  @apply ink-text-body font-medium;
}

.text {
  @apply ink-text-caption leading-normal text-pretty text-ink-secondary;
}
</style>
