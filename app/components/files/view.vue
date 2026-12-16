<script lang="ts" setup>
import { Chip, Tabs, Tooltip, type Tab } from "@cela/design";
import type { FileGroup, SessionFile } from "~~/shared/types/files";
import type { TreeEntry } from "~~/shared/types/tree";

type Scope = "all" | FileGroup;

const sc = useSidecar();
const artifact = $artifact();
const files = useFiles(() => sc.sessionKey.value);
const selected = useConversationPick("fl:picks");
const scope = useState<Scope>("fl:scope", () => "produced");
const showIgnored = useState("fl:ignored", () => false);

const SCOPE_IDS: Scope[] = ["all", "produced", "interacted"];
const SCOPES: Tab[] = [
  { id: "all", label: "All" },
  { id: "produced", label: "Produced" },
  { id: "interacted", label: "Interacted" },
];

const pickScope = (id?: string): void => {
  const hit = SCOPE_IDS.find((one) => one === id);
  if (hit) scope.value = hit;
};

const EMPTY: Record<Exclude<Scope, "all">, string> = {
  produced: "This conversation hasn't created a file yet.",
  interacted: "This conversation hasn't read or changed a file yet.",
};

const session = computed(() => sc.sessions.value.find((s) => s.key === sc.sessionKey.value));
const touched = computed(() => new Map((files.value?.files ?? []).map((file) => [file.path, file])));
// The dot is solid for whatever the most recent turn that touched a file read or edited.
const latest = computed(() => {
  let at = 0;
  for (const one of files.value?.files ?? []) at = Math.max(at, one.lastTurn);
  return at;
});

const folder = useFolderTree({
  key: () => sc.sessionKey.value ?? "",
  root: () => session.value?.cwd ?? "",
  showIgnored,
});
// Every page the catalogue holds opens as an artifact, stamped on this conversation or not.
const pages = computed(() => new Map(sc.catalogue.value.map((meta) => [meta.path, meta.slug])));

const scoped = usePathsTree(() =>
  (files.value?.files ?? []).filter((file) => file.group === scope.value).map((file) => file.path),
);
const source = computed(() => (scope.value === "all" ? folder : scoped));
const pageOf = computed(() => (selected.value ? pages.value.get(selected.value) : undefined));

// A new turn can create or delete files, so the folders already open are listed again.
watch(latest, () => folder.refresh());

const markOf = (entry: TreeEntry): SessionFile | undefined => {
  return entry.kind === "file" ? touched.value.get(entry.path) : undefined;
};
</script>

<template>
  <FaceSplit
    data-region="files"
    icon="folderTree"
    label="Files"
    :listed="artifact.isFull && artifact.isListed"
    :picked="!!selected"
    region="files-table"
  >
    <ArtifactSheet :conversation="sc.sessionKey.value" :path="selected" :slug="pageOf">
      <template #end>
        <FaceListButton />
      </template>
      <FilesEditor
        v-if="selected && sc.sessionKey.value"
        :conversation="sc.sessionKey.value"
        :path="selected"
        :turn="touched.get(selected)?.lastTurn"
      />
      <p v-else class="centered">Pick a file to open it here.</p>
    </ArtifactSheet>

    <template #list>
      <header class="bar">
        <Tabs label="Which files" :model-value="scope" :tabs="SCOPES" @update:model-value="pickScope" />
      </header>
      <div v-if="session && scope === 'all'" class="root">
        <Tooltip class="where-tip" :label="session.cwd">
          <span class="where mono-meta" tabindex="0">{{ homePath(session.cwd) }}</span>
        </Tooltip>
        <Chip :pressed="showIgnored" @click="showIgnored = !showIgnored">Ignored</Chip>
      </div>
      <div class="scroll">
        <p v-if="!sc.sessionKey.value" class="empty">No conversation is selected.</p>
        <p v-else-if="scope !== 'all' && !files" class="empty">Reading the files…</p>
        <p v-else-if="scope !== 'all' && !scoped.root.value" class="empty">{{ EMPTY[scope] }}</p>
        <FileTree
          v-else
          :key="`${scope}:${sc.sessionKey.value}`"
          :is-open-by-default="scope !== 'all'"
          :selected="selected"
          :source="source"
          @select="selected = $event"
        >
          <template #trailing="{ entry }">
            <Tooltip
              v-if="markOf(entry)"
              :label="`${markOf(entry)?.group === 'produced' ? 'Created' : 'Read or changed'} in this conversation, last ${markOf(entry)?.lastAction} in turn ${markOf(entry)?.lastTurn}`"
            >
              <span class="dot" :data-group="markOf(entry)?.group" :data-latest="markOf(entry)?.lastTurn === latest" />
            </Tooltip>
          </template>
        </FileTree>
      </div>
    </template>
  </FaceSplit>
</template>

<style scoped>
.bar {
  @apply flex flex-none items-center gap-2 border-b border-b-line px-3 py-2;
}

.root {
  @apply flex flex-none items-center gap-2 border-b border-b-line py-1.25 pr-2 pl-3.5;
}

.where-tip {
  @apply min-w-0 flex-1;
}

.where {
  @apply block truncate text-ink-tertiary normal-case;
}

.scroll {
  @apply min-h-0 flex-1 overflow-y-auto px-1.5 pt-1.5 pb-(--float-clear);
}

.dot {
  @apply size-1.75 flex-none rounded-full border-2 border-current;
}

.dot[data-group="produced"] {
  @apply text-success;
}

.dot[data-group="interacted"] {
  @apply text-ink-secondary;
}

.dot[data-latest="true"] {
  @apply bg-current;
}

.empty {
  @apply m-0 p-2 ink-text-small text-ink-secondary;
}

.centered {
  @apply m-0 flex flex-1 items-center justify-center p-4 ink-text-small text-ink-secondary;
}
</style>
