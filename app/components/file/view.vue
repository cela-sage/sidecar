<script lang="ts" setup>
import { Chip, Disclosure, Tooltip } from "@cela/design";
import type { TreeSource } from "~/composables/file/tree";
import type { FileGroup, SessionFile, TreeEntry } from "~~/shared/types/file";

const sidecar = $sidecar();
const files = useFiles(() => sidecar.sessionKey);
const picks = $picks();
const talker = useTalker(() => sidecar.sessionKey);
const showIgnored = ref(false);

const touched = computed(() => new Map((files.value?.files ?? []).map((file) => [file.path, file])));
// The dot is solid for whatever the most recent turn that touched a file read or edited.
const latest = computed(() => {
  let at = 0;
  for (const one of files.value?.files ?? []) at = Math.max(at, one.lastTurn);
  return at;
});

const folder = useFolderTree({
  key: () => sidecar.sessionKey ?? "",
  root: () => sidecar.session?.folder ?? "",
  showIgnored,
});
// Every page the catalogue holds opens as an artifact, stamped on this conversation or not.
const pages = computed(() => new Map(sidecar.catalogue.map((meta) => [meta.path, meta.slug])));
const pageOf = computed(() => (picks.file ? pages.value.get(picks.file) : undefined));

const pathsIn = (group: FileGroup): string[] =>
  (files.value?.files ?? []).filter((file) => file.group === group).map((file) => file.path);
const GROUPS: { id: FileGroup; label: (name: string) => string; source: TreeSource }[] = [
  { id: "produced", label: (name) => `${name} made`, source: usePathsTree(() => pathsIn("produced")) },
  { id: "interacted", label: (name) => `${name} read or changed`, source: usePathsTree(() => pathsIn("interacted")) },
];
const groups = computed(() => GROUPS.filter((one) => one.source.root.value));

// The whole folder waits closed under what they touched, and stands open when they touched nothing.
const asked = ref<boolean>();
const isWholeOpen = computed({
  get: () => asked.value ?? (!!files.value && !groups.value.length),
  set: (open: boolean) => (asked.value = open),
});
// The folder is read the first time it opens, and stays while its rows fold away.
const hasRead = ref(false);
watch(isWholeOpen, (open) => (hasRead.value ||= open), { immediate: true });
watch(
  () => sidecar.sessionKey,
  () => {
    asked.value = undefined;
    hasRead.value = isWholeOpen.value;
  },
);

// Nothing tells of a file git ignores, so while those are shown each turn lists the open folders again.
watch(latest, () => showIgnored.value && folder.refresh());

const markOf = (entry: TreeEntry): SessionFile | undefined => {
  return entry.kind === "file" ? touched.value.get(entry.path) : undefined;
};
</script>

<template>
  <FaceSplit data-region="files" icon="folder" label="Files" :picked="!!picks.file" region="files-table">
    <ArtifactSheet :conversation="sidecar.sessionKey" :path="picks.file" :slug="pageOf">
      <FileEditor
        v-if="picks.file && sidecar.sessionKey"
        :conversation="sidecar.sessionKey"
        :path="picks.file"
        :turn="touched.get(picks.file)?.lastTurn"
      />
      <p v-else class="state-pane">Pick a file to open it here</p>
    </ArtifactSheet>

    <template #list>
      <div v-if="sidecar.session" :key="sidecar.sessionKey" class="scroll">
        <Disclosure v-for="group in groups" :key="group.id" :label="group.label(talker.name)">
          <FileTree is-open-by-default :selected="picks.file" :source="group.source" @select="picks.file = $event">
            <template #trailing="{ entry }">
              <Tooltip
                v-if="markOf(entry)"
                :label="`Last ${markOf(entry)?.lastAction} in turn ${markOf(entry)?.lastTurn}`"
              >
                <span class="dot" :data-latest="markOf(entry)?.lastTurn === latest" />
              </Tooltip>
            </template>
          </FileTree>
        </Disclosure>
        <Disclosure
          v-if="files"
          v-model:open="isWholeOpen"
          :label="`Everything in ${basename(sidecar.session.folder)}`"
        >
          <template v-if="isWholeOpen" #end>
            <Tooltip label="Files git ignores">
              <Chip :pressed="showIgnored" @click="showIgnored = !showIgnored">Ignored</Chip>
            </Tooltip>
          </template>
          <FileTree v-if="hasRead" :selected="picks.file" :source="folder" @select="picks.file = $event" />
        </Disclosure>
      </div>
    </template>
  </FaceSplit>
</template>

<style scoped>
.scroll {
  @apply flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pt-2 pb-(--float-clear);
}

.dot {
  @apply size-1.75 flex-none rounded-full border-2 border-ink-secondary;
}

.dot[data-latest="true"] {
  @apply bg-ink-secondary;
}
</style>
