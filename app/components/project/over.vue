<script lang="ts" setup>
import { useEventListener } from "@vueuse/core";

const flow = $projectFlow();
const task = $task();
const np = $newProject();
const chrome = useChrome();
const dropping = ref(0);
const canPick = ShellPicks.canPick();

const isEmpty = computed(() => flow.isRead && !task.projects.length && !np.hasDraft && flow.place.view === "closed");
const isShown = computed(() => flow.isOpen || isEmpty.value);
const placeNew = computed(() => (flow.place.view === "new" ? flow.place : undefined));
const placeEdit = computed(() => (flow.place.view === "edit" ? flow.place : undefined));
const placeRules = computed(() => (flow.place.view === "rules" ? flow.place : undefined));
const placeOnboard = computed(() => (flow.place.view === "onboard" ? flow.place : undefined));
const acceptsFolders = computed(() => isEmpty.value || placeNew.value?.step === "folders");

const choose = async (): Promise<void> => {
  await np.pick();
  if (np.hasDraft) flow.openNew();
};

const foldersIn = (event: DragEvent): string[] => {
  const items = [...(event.dataTransfer?.items ?? [])].filter((one) => one.webkitGetAsEntry()?.isDirectory);
  return items.flatMap((one) => {
    const file = one.getAsFile();
    return (file && ShellPicks.pathOf(file)) || [];
  });
};

useEventListener(window, "dragover", (event: DragEvent) => {
  if (!acceptsFolders.value || !event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  if (canPick) dropping.value = event.dataTransfer.items.length;
});

useEventListener(window, "dragleave", (event: DragEvent) => {
  if (!event.relatedTarget) dropping.value = 0;
});

useEventListener(window, "drop", async (event: DragEvent) => {
  if (!acceptsFolders.value) return;
  event.preventDefault();
  dropping.value = 0;
  if (!canPick) return chrome.toast(flow.staleTip("folders"), "destructive");
  const paths = foldersIn(event);
  if (!paths.length) return;
  await np.addFolders(paths);
  flow.openNew();
});

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  const isMod = event.metaKey || event.ctrlKey;
  if (event.key === "Escape" && flow.isOpen && !event.defaultPrevented) return flow.close();
  if (isMod && event.key.toLowerCase() === "o" && acceptsFolders.value && canPick) {
    event.preventDefault();
    void choose();
  }
  if (isMod && event.key === "Enter" && placeNew.value?.step === "create" && !np.creation) void np.create();
});

onMounted(async () => {
  await task.reloadProjects();
  flow.isRead = true;
});
</script>

<template>
  <div v-if="isShown" class="over">
    <ProjectEmpty v-if="isEmpty" :dropping="dropping" @choose="choose" />
    <ProjectFlow v-else-if="placeNew" :step="placeNew.step" />
    <ProjectEdit v-else-if="placeEdit" :project="placeEdit.project" :tab="placeEdit.tab" />
    <ProjectRules v-else-if="placeRules" :address="placeRules.address" />
    <ProjectOnboard v-else-if="placeOnboard" :project="placeOnboard.project" />
  </div>
</template>

<style scoped>
.over {
  @apply absolute inset-0 z-24 flex flex-col bg-surface;
}
</style>
