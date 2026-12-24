<script lang="ts" setup>
import { whenever } from "@vueuse/core";

const sc = useSidecar();
const nav = $nav();
const chief = $chief();
const flow = $projectFlow();
const router = useRouter();
const isHome = computed(() => nav.hasLanded && router.currentRoute.value.path === "/");

loadSidecar();

// Chief of Staff's chat is the window's home. It is this page until its first message gives it a conversation of its own.
whenever(
  () => sc.ready.value && !sc.failure.value && flow.isRead,
  () => nav.land(chief.key),
  { immediate: true, once: true },
);
watch(
  () => isHome.value && chief.key,
  (key) => {
    if (key) void navigateTo(`/c/${key}`, { replace: true });
  },
  { immediate: true },
);
</script>

<template>
  <NuxtLayout>
    <main v-if="isHome && !chief.key" class="main" :aria-label="ROLE_NAME.EA" data-region="conversation-main">
      <ChiefHome />
    </main>
  </NuxtLayout>
</template>

<style scoped>
.main {
  @apply absolute inset-0 overflow-hidden;
}
</style>
