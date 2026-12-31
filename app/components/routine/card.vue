<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { RoutineAct } from "~~/shared/types/routine";

const { id } = defineProps<{ id: string }>();

const book = $routine();
const nav = $nav();
const front = $frontProject();
const toasts = $toasts();

const routine = computed(() => book.of(id));
const project = computed(() => routine.value?.project ?? front.project?.key);

const open = (): void => {
  if (!project.value) return;
  nav.go({ kind: "coming", project: project.value });
  book.opened = id;
};

const act = async (how: RoutineAct): Promise<void> => {
  const failure = await failureOf(
    () => book.act(id, how),
    (error) => failLine(error, how === "pause" ? "It was not paused" : "It does not go on"),
  );
  if (failure) toasts.show(failure, "destructive");
};
</script>

<template>
  <ConversationAttachedRow v-if="routine" :detail="ComingDays.lineOf(routine)" :title="routine.title" @open="open">
    <Icon name="clock" />
    <template #act>
      <Button v-if="routine.isPaused" size="sm" @click="act('resume')">Go on</Button>
      <Button v-else size="sm" @click="act('pause')">Pause</Button>
    </template>
  </ConversationAttachedRow>
  <ConversationAttachedRow
    v-else-if="book.isLoaded"
    :can-open="false"
    detail="You removed it, or its agent did"
    title="This no longer starts by itself"
  >
    <Icon name="clock" />
  </ConversationAttachedRow>
</template>
