<script lang="ts" setup>
const front = $frontProject();
</script>

<!-- Chief of Staff's own head while its conversation is not listed yet, drawn as the one that takes over from it. -->
<template>
  <header class="head window-head">
    <ConversationHeadName
      :face="faceOf({ name: ROLE_NAME.EA, role: 'EA' })"
      :name="ROLE_NAME.EA"
      :seat="front.project?.name"
    />
  </header>
</template>

<style scoped>
.head {
  @apply flex h-16 flex-none items-center border-b border-b-line px-3.5;
}
</style>
