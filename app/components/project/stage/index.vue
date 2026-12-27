<script lang="ts" setup>
import { Film } from "@cela/design";
import type { Room } from "~/utils/project";

const { room } = defineProps<{ room: Room }>();
const emit = defineEmits<{ send: [] }>();

const { creation, flow, proposal, rules, voices } = $project();
const scene = useTemplateRef<HTMLElement>("scene");
const menu = useTemplateRef<{ openFor: (event: MouseEvent, id: string) => void }>("menu");

const { cast, coming, cues, drawn, end, hung, isReadingOver, showing } = useStageFilms({
  room: () => room,
  scene: () => scene.value ?? undefined,
});
const { chart, folders, lane, mark, places, scale } = cast;
const { lift } = useTeamCarry({
  places: () => chart.value,
  room: () => room,
  scene: () => scene.value ?? undefined,
});

const CAST = new Set(["chart", "name", "running", "voices"]);
const people = computed(() => (flow.step && CAST.has(flow.step) ? drawn.value : []));
const ruled = computed(() => people.value.find(({ id }) => id === rules.open));
const isReading = computed(() => flow.step === "reading" && proposal.phase !== "failed");
const hasLines = computed(() => flow.step === "chart" && !rules.open && drawn.value.length > 0);

const fold = (): void => {
  rules.close();
  voices.close();
};
</script>

<template>
  <div ref="scene" class="stage" @click="fold">
    <ProjectStageFolders v-if="flow.step === 'folders'" :places="folders" />
    <ProjectStageReading v-else-if="isReading" :is-over="isReadingOver" :room="room" />
    <ProjectStageName v-else-if="flow.step === 'name'" :mark="mark" :room="room" @send="emit('send')" />
    <ProjectStageLines v-if="hasLines" :places="chart" />
    <ProjectStageLead
      v-for="(domain, at) in people"
      :key="domain.id"
      :at="at"
      :chart="chart"
      :cues="cues"
      :domain="domain"
      :is-coming="coming === domain.id"
      :is-hung="hung.has(domain.id)"
      :lane="lane"
      :scale="scale"
      :seat="places.leads[at] ?? places.chief"
      @lift="lift"
      @menu="(event, id) => menu?.openFor(event, id)"
    />
    <ProjectStageRules v-if="ruled" :key="ruled.id" :domain="ruled" :room="room" />
    <ProjectStageProjectLead v-if="places.own && creation.place !== 'named'" :seat="places.own" />
    <ProjectStageChief :seat="places.chief" />
    <Film v-for="one in showing" :key="one.id" class="film" aria-hidden="true" :make="one.make" @end="end(one.id)" />
    <ProjectStageMenu ref="menu" />
  </div>
</template>

<style scoped>
.stage {
  @apply absolute inset-0 isolate;
}

.film {
  @apply pointer-events-none absolute inset-0 z-4;
}
</style>
