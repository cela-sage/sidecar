<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { FolderScan } from "~~/shared/types/project-proposal";
import type { Project } from "~~/shared/types/task";
import type { EditTab } from "~/stores/project-flow";

const TABS: { id: EditTab; label: string }[] = [
  { id: "folders", label: "Folders" },
  { id: "face", label: "Face" },
  { id: "domains", label: "Domains" },
  { id: "rules", label: "Rules" },
];

const { project: key, tab } = defineProps<{ project: string; tab: EditTab }>();

const flow = $projectFlow();
const task = $task();
const sc = useSidecar();
const chrome = useChrome();
const scans = ref<FolderScan[]>([]);
const isSaved = ref(false);
const isAdding = ref(false);
const addedName = ref("");
const canPick = ShellPicks.canPick();

const project = computed(() => task.projects.find((one) => one.key === key));
const heading = computed(() => `${project.value?.name ?? key}'s folders`);
const domains = computed(() =>
  Tasks.withDomains(sc.catalogue.value).filter((one) => one.task.project === key && Workstreams.isDomain(one.task)),
);
const tokenClash = computed(
  () =>
    task.projects.find(
      (one) => one.key !== key && one.token.toLowerCase() === project.value?.token.trim().toLowerCase(),
    )?.name,
);

const rescan = async (): Promise<void> => {
  const paths = project.value?.folders ?? [];
  scans.value = await $fetch<FolderScan[]>("/api/projects/scan", { body: { paths, project: key }, method: "POST" });
};

const apply = async (next: Project): Promise<void> => {
  try {
    await flow.saveProject(next);
    isSaved.value = true;
  } catch (error: unknown) {
    chrome.toast(failReason(error) ?? "The project was not saved", "destructive");
  }
};

const setFolders = async (folders: string[]): Promise<void> => {
  if (project.value) await apply({ ...project.value, folders });
  await rescan();
};

const addFolders = async (): Promise<void> => {
  const picked = await ShellPicks.folders();
  if (picked.length && project.value) await setFolders([...project.value.folders, ...picked]);
};

const removeFolder = (path: string): void => {
  if (project.value && project.value.folders.length > 1)
    void setFolders(project.value.folders.filter((one) => one !== path));
};

const locate = async (scan: FolderScan): Promise<void> => {
  const [picked] = await ShellPicks.folders();
  if (picked && project.value) await setFolders(project.value.folders.map((one) => (one === scan.path ? picked : one)));
};

const editFace = (face: { icon?: string; image?: string }): void => {
  if (!project.value) return;
  const { icon: _icon, image: _image, ...rest } = project.value;
  void apply({ ...rest, ...face });
};

const editName = (name: string): void => {
  if (project.value && name.trim()) void apply({ ...project.value, name });
};

const editToken = (token: string): void => {
  if (project.value && token.trim()) void apply({ ...project.value, token });
};

const addDomain = async (): Promise<void> => {
  const name = addedName.value.trim();
  addedName.value = "";
  isAdding.value = false;
  if (!name) return;
  await $fetch("/api/domains", { body: { name, project: key }, method: "POST" }).catch((error: unknown) =>
    chrome.toast(failReason(error) ?? "The domain was not opened", "destructive"),
  );
  await task.readTasks();
};

const vFocus = { mounted: (el: HTMLInputElement) => el.focus() };

onMounted(rescan);
watch(() => project.value?.folders.join(), rescan);
</script>

<template>
  <ProjectFrame :title="`Edit ${project?.name ?? key}`" @close="flow.close()">
    <template #steps>
      <nav class="tabs" aria-label="Sections">
        <button
          v-for="one in TABS"
          :key="one.id"
          class="tab plain-button"
          type="button"
          :aria-current="one.id === tab ? 'step' : undefined"
          :data-on="one.id === tab"
          @click="flow.openEdit(key, one.id)"
        >
          {{ one.label }}
        </button>
      </nav>
    </template>

    <ProjectRulesBody v-if="tab === 'rules'" :address="{ project: key }" />
    <div v-else class="scroll">
      <div class="column">
        <template v-if="tab === 'folders'">
          <div class="said">
            <h2 class="h2">{{ heading }}</h2>
            <p class="sub">Changes save as you make them, and every agent reads the new list at its next start.</p>
          </div>
          <div class="list" role="list">
            <ProjectFolderRow
              v-for="scan in scans"
              :key="scan.path"
              :scan="scan"
              @leave="removeFolder(scan.path)"
              @locate="locate(scan)"
              @open-project="(other) => flow.openEdit(other)"
            />
            <ProjectPickGate is-labelled>
              <button class="add plain-button focusable" type="button" :disabled="!canPick" @click="addFolders">
                <Icon name="plus" :size="12" />{{ canPick ? "Add a folder" : ShellPicks.staleFor("folders") }}
              </button>
            </ProjectPickGate>
          </div>
        </template>

        <ProjectFaceForm
          v-else-if="tab === 'face' && project"
          :icon="project.icon"
          :image="project.image"
          :name="project.name"
          :tint="
            Tasks.tintOf(
              project.key,
              task.projects.map((one) => one.key),
            )
          "
          :token="project.token"
          :token-clash="tokenClash"
          @face="editFace"
          @name="editName"
          @token="editToken"
        />

        <template v-else>
          <div class="said">
            <h2 class="h2">Domains</h2>
            <p class="sub">Each has its channel and its Domain Lead. Teams inside one are decided with that lead.</p>
          </div>
          <div class="list" role="list">
            <div v-for="domain in domains" :key="domain.slug" class="domain" role="listitem">
              <span class="domain-what">
                <span class="domain-name">{{ domain.title }}</span>
                <span v-if="domain.description" class="domain-note">{{ domain.description }}</span>
              </span>
              <Button size="sm" @click="flow.openRules({ project: key, domain: domain.task.domain })">Rules</Button>
            </div>
            <input
              v-if="isAdding"
              v-model="addedName"
              v-focus
              class="add-field"
              aria-label="New domain name"
              placeholder="Name the domain"
              @blur="addDomain"
              @keydown.enter="addDomain"
              @keydown.esc.stop="isAdding = false"
            />
            <button v-else class="add plain-button focusable" type="button" @click="isAdding = true">
              <Icon name="plus" :size="12" />Add a domain
            </button>
          </div>
        </template>
      </div>
    </div>

    <template #foot>
      <span v-if="isSaved" class="saved">Saved</span>
      <span class="grow" />
      <Button @click="flow.close()">Done</Button>
    </template>
  </ProjectFrame>
</template>

<style scoped>
.tabs {
  @apply inline-flex flex-none items-center gap-0.5;
}

.tab {
  @apply inline-flex h-7 items-center rounded-lg border-0 bg-transparent px-2 ink-text-caption font-medium whitespace-nowrap text-ink-secondary hover:bg-surface-raised;
}

.tab[data-on="true"] {
  @apply font-medium text-ink;
}

.scroll {
  @apply flex min-h-0 flex-1 justify-center overflow-y-auto px-6 pt-8 pb-4;
}

.column {
  @apply flex h-fit w-160 max-w-full flex-col gap-4.5;
}

.said {
  @apply flex flex-col gap-1.5;
}

.h2 {
  @apply m-0 ink-text-heading font-medium tracking-tight;
}

.sub {
  @apply m-0 ink-text-body text-pretty text-ink-secondary;
}

.list {
  @apply flex flex-col overflow-hidden rounded-lg border border-line;
}

.add {
  @apply flex h-11 w-full items-center gap-2.5 border-0 border-t border-line bg-transparent px-5 text-left ink-text-caption font-medium text-ink-secondary first:border-t-0 enabled:hover:bg-surface-raised enabled:hover:text-ink;
}

.add-field {
  @apply h-11 border-0 border-t border-line bg-transparent px-5 ink-text-body text-ink outline-none first:border-t-0;
}

.domain {
  @apply flex min-h-12 items-center gap-2.5 border-t border-line px-3.5 py-2 first:border-t-0;
}

.domain-what {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.domain-name {
  @apply ink-text-body font-medium;
}

.domain-note {
  @apply truncate ink-text-caption text-ink-secondary;
}

.saved {
  @apply ink-text-caption text-ink-secondary;
}

.grow {
  @apply flex-1;
}
</style>
