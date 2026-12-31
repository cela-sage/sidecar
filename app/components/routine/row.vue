<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import type { Cast } from "~/utils/channel/cast";
import type { RoutineAct, RoutineRun, RoutineView } from "~~/shared/types/routine";

const RUNS_SHOWN = 5;
const FAILED: Record<RoutineAct, string> = {
  pause: "It was not paused",
  resume: "It does not go on",
  run: "It did not start",
  stop: "It was not removed",
};

const { at, cast, ran, routine } = defineProps<{
  at?: number;
  cast: Cast;
  ran?: RoutineRun;
  routine: RoutineView;
}>();

const book = $routine();
const doing = ref<RoutineAct>();
const failure = ref("");

const by = computed(() => ChannelCast.speaker(cast, routine.key));
const under = computed(() => ComingDays.underOf({ id: routine.id, kind: "routine", routine, ...filled({ ran }) }));
const runs = computed(() => routine.runs.slice(-RUNS_SHOWN).reverse());

const act = async (how: RoutineAct): Promise<void> => {
  doing.value = how;
  failure.value =
    (await failureOf(
      () => book.act(routine.id, how),
      (error) => failLine(error, FAILED[how]),
    )) ?? "";
  doing.value = undefined;
};
</script>

<template>
  <RoutineItem :id="routine.id" :by="by" :title="routine.title" :under="under" v-bind="filled({ at })">
    <p v-if="ran" class="line">{{ ComingDays.lineOf(routine) }}</p>
    <p class="line about">{{ routine.about }}</p>
    <dl v-if="runs.length" class="runs">
      <template v-for="run in runs" :key="run.at">
        <dt>{{ When.stamp(run.at) }}</dt>
        <dd>{{ ComingDays.saidOf(run) }}</dd>
      </template>
    </dl>
    <div class="acts">
      <Button v-if="routine.isPaused" :disabled="!!doing" size="sm" @click="act('resume')">Go on</Button>
      <Button v-else :disabled="!!doing" size="sm" @click="act('pause')">Pause</Button>
      <Button :disabled="!!doing" size="sm" @click="act('run')">
        {{ doing === "run" ? `Waking ${by.name}` : "Run it now" }}
      </Button>
      <RoutineRemove @remove="act('stop')" />
    </div>
    <ErrorLine v-if="failure" :text="failure" />
  </RoutineItem>
</template>

<style scoped>
.line {
  @apply m-0 text-pretty wrap-anywhere;
}

.about {
  @apply whitespace-pre-line text-ink-secondary;
}

.runs {
  @apply m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-5 gap-y-1 text-ink-secondary;
}

.runs dt {
  @apply text-ink-tertiary tabular-nums;
}

.runs dd {
  @apply m-0 truncate;
}

.acts {
  @apply flex gap-1.5;
}
</style>
