<script lang="ts" setup>
import type { Seat } from "~/utils/project";

const { seat } = defineProps<{ seat: Seat }>();

const LANE = 480;

const { PROJECT } = ProjectDrafts;
const { creation, editor, voices } = $project();
const person = useTemplateRef<{ play: (move: string) => void }>("person");

const face = computed(() => ({
  ...creation.face,
  state: creation.isMet && voices.isWriting(PROJECT) ? ("thinking" as const) : creation.face.state,
}));
</script>

<template>
  <ProjectPerson
    :id="PROJECT"
    ref="person"
    class="own"
    :data-coming="creation.place === 'coming'"
    :face="face"
    :is-texting="creation.isMet"
    :job="ROLE_NAME.PL"
    :lane="LANE"
    :name="face.name"
    :seat="seat"
    :texts="editor.draft.leadTexts"
    @press="person?.play('hop')"
  />
</template>

<style scoped>
.own {
  @apply z-1;
}
</style>
