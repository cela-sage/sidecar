<script lang="ts" setup>
import type { ActionShape } from "~/components/chrome/action.vue";

const { shape = "island" } = defineProps<{ shape?: ActionShape }>();

const look = useTheme();
const isDark = computed(() => look.theme.value === "dark");
</script>

<template>
  <ChromeAction
    data-region="theme-toggle"
    :icon="isDark ? 'sun' : 'moon'"
    :shape="shape"
    :tip="isDark ? 'Light theme' : 'Dark theme'"
    @click="look.toggle"
  />
</template>
