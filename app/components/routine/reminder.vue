<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { Cast } from "~/utils/channel/cast";
import type { Reminder } from "~~/shared/types/wait";

const { cast, reminder } = defineProps<{ cast: Cast; reminder: Reminder }>();

const routine = $routine();
const failure = ref("");
const by = computed(() => ChannelCast.speaker(cast, reminder.key));

const remove = async (): Promise<void> => {
  failure.value =
    (await failureOf(
      () => routine.forget(reminder),
      (error) => failLine(error, "It was not removed"),
    )) ?? "";
};
</script>

<template>
  <RoutineItem
    :id="reminder.id"
    :at="reminder.at"
    :by="by"
    :title="reminder.about"
    :under="`${by.name} brings it back`"
  >
    <RoutineRemove @remove="remove" />
    <ErrorLine v-if="failure" :text="failure" />
  </RoutineItem>
</template>
