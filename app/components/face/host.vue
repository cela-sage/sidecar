<script lang="ts" setup>
const { face } = defineProps<{ face?: Face }>();

const chrome = useChrome();
const task = $task();
const stage = $face();
const shown = computed(() => !task.slug && (face ? chrome.view.current.value === face : !stage.isFolded));
provide(FACE_SHOWN, shown);
</script>

<template>
  <div v-show="shown" class="face" :data-face="face">
    <slot />
  </div>
</template>

<style scoped>
/* Kept mounted once opened, so coming back fades in what was there instead of reading it all again. */
.face {
  @apply h-full min-h-0 settle;
}
</style>
