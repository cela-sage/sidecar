<script lang="ts" setup>
import type { AgentFace } from "~~/shared/types/conversation/status";
import type { Project } from "~~/shared/types/workstream/state";

const { project } = defineProps<{ project: Project }>();

const chief = $chief();
const front = $frontProject();
const { lead: projectLead } = $project();
const { needs } = $notice();

const look = computed((): AgentFace => ({
  name: project.lead?.name ?? ROLE_NAME.PL,
  color: projectColorOf(project.lead),
}));
const own = computed(() => needs.needsIn(project.key).cards.filter((card) => card.project === project.key));
const { latest, mark, room } = useProjectRoom({
  project: () => project.key,
  waits: () => ({ count: own.value.length, newest: Math.max(...own.value.map(({ at }) => Date.parse(at) || 0)) }),
});

const open = (): void => {
  front.pick(project.key);
  projectLead.open();
};
</script>

<template>
  <OrgRow
    :agent="look"
    :called="project.name"
    :conversation="room?.key"
    :count="own.length"
    :data-space="chief.crossing ? `project:${project.key}` : undefined"
    data-space-move="carry"
    :latest="latest"
    :mark="mark"
    :name="project.name"
    role="PL"
    @open="open"
  />
</template>
