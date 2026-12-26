<script lang="ts" setup>
const front = $frontProject();
const { lead: projectLead } = $project();
const seat = computed(() => front.project && `Leads ${front.project.name}`);
</script>

<template>
  <header class="head window-head">
    <ConversationHeadName :face="projectLead.face" :name="projectLead.look.name" :seat="seat" />
  </header>
</template>

<style scoped>
.head {
  @apply flex h-16 flex-none items-center border-b border-b-line px-3.5;
}
</style>
