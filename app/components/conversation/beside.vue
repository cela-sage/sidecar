<script lang="ts" setup>
const { spot } = defineProps<{
  /** The bubble it stands beside. */
  spot?: string;
}>();

const chrome = useChrome();
const isOffered = computed(() => !!spot && chrome.comment.offered.value?.bubble?.spot === spot);
</script>

<!-- The chip that offers a comment on a passage takes the same place, so while it shows this holds the room and nothing else. -->
<template>
  <span class="beside" :data-offered="isOffered"><slot /></span>
</template>

<style scoped>
.beside {
  @apply contents;
}

.beside[data-offered="true"] {
  @apply invisible;
}
</style>
