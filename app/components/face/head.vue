<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";

const sidecar = $sidecar();
const chrome = useChrome();
const stage = $face();
const artifact = $artifact();
const web = $web();
const made = useMade();
const talker = useTalker(() => sidecar.sessionKey);
const { go, here } = useFacePlaces();
const picked = useConversationPick("fl:picks");

const file = computed(() => (here.value === "files" ? picked.value : undefined));
const page = computed(() => (here.value ? undefined : made.picked.value));
const name = computed(() => {
  if (page.value) return Artifacts.nameOf(page.value);
  if (file.value) return basename(file.value);
  return here.value ? FACE_PLACES[here.value].label : `What ${talker.value.name} made`;
});
const icon = computed(() => (here.value ? FACE_PLACES[here.value].icon : "layers"));
const canGrow = computed(() => artifact.canGrow && !!(page.value ?? file.value));

onScopeDispose(() => (stage.actions = undefined));
</script>

<template>
  <PaneBar v-model:actions="stage.actions" :can-grow="canGrow" data-region="face-head" @close="chrome.view.close()">
    <Tooltip v-if="file && !stage.isDocked" label="All files">
      <IconButton icon="chevronLeft" label="All files" @click="go('files')" />
    </Tooltip>
    <PaneName :name="name">
      <template #icon>
        <ArtifactKindIcon v-if="page" :meta="page" :page="web.page" />
        <Icon v-else :name="icon" :size="16" />
      </template>
      <template #menu="{ close }"><FaceMenu @close="close" /></template>
    </PaneName>
  </PaneBar>
</template>
