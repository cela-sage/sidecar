<script lang="ts" setup>
import { Badge, Button, CutText, ErrorLine, Icon, Modal } from "@cela/design";
import type { CodeAsk, CodeFile } from "~~/shared/types/code";
import type { TreeEntry } from "~~/shared/types/file";

const { act, ask, branches, place, tabs } = $code();

const DOES: Record<CodeAsk, { doing: string; word: string }> = {
  delete: { doing: "Deleting", word: "Delete" },
  merge: { doing: "Merging", word: "Merge" },
  push: { doing: "Pushing", word: "Push" },
};

const isOpen = computed({ get: () => ask.isOpen, set: (next) => next || act.isRunning || ask.close() });
const what = computed(() => ask.asking?.what ?? "push");
const branch = computed(() => ask.asking?.branch);
const look = computed(() => ask.asking?.look);
const commits = computed(() => look.value?.commits ?? []);
const agent = computed(() => (branch.value && !branches.isYours(branch.value) ? branch.value.agent : undefined));

const title = computed(() => {
  const { word } = DOES[what.value];
  if (what.value === "delete") return `Delete ${branch.value?.name}`;
  if (what.value === "merge" && look.value?.pull) return `Merge PR ${look.value.pull}`;
  return `${word} ${plural(commits.value.length, "commit")}`;
});

const to = computed(() => {
  const { to: there } = look.value ?? {};
  const cut = there?.indexOf("/") ?? -1;
  return what.value === "push" && there?.slice(cut + 1) === branch.value?.name ? there?.slice(0, cut) : there;
});

const losing = computed(() => {
  if (what.value !== "delete") return undefined;
  const changes = branch.value?.tree?.changes ?? [];
  const [only, ...others] = changes;
  const named = only && !others.length ? basename(only.path) : plural(changes.length, "file");
  const files = only ? [`${named} not committed`] : [];
  const lost = commits.value.length
    ? [`${plural(commits.value.length, "commit")} ${does(commits.value.length, "is")} nowhere else`]
    : [];
  return [...files, ...lost].join(", ") || "Everything on it is kept on another branch";
});

const note = computed(() => {
  const { isRewritten, lost, pull, to: there, unsent } = look.value ?? {};
  if (lost) return `${there} has ${plural(lost, "commit")} you don't have here, so this can't be pushed`;
  if (isRewritten) return `It was rebased, so this replaces what is on ${there}`;
  if (unsent)
    return `${plural(unsent, "commit")} ${does(unsent, "is")} not pushed, so the merge leaves ${unsent === 1 ? "it" : "them"} out`;
  return what.value === "merge" && !pull ? "Here on your Mac. You push it after" : undefined;
});

const root = computed(() => branches.view?.root ?? "/");
const byPath = computed(() => new Map(ask.files.map((one) => [`${root.value}/${one.path}`, one])));
const tree = usePathsTree(() => [...byPath.value.keys()], root);
const fileOf = ({ path }: TreeEntry): CodeFile | undefined => byPath.value.get(path);

const openFile = (path: string): void => {
  const file = byPath.value.get(path);
  const { from, sha } = look.value ?? {};
  if (!file || !from || !sha || act.isRunning) return;
  tabs.open({
    isLoose: true,
    path: file.path,
    version: { kind: "commit", rev: from, to: sha },
    ...filled({ from: file.from }),
  });
  place.open();
  ask.close();
};
</script>

<template>
  <Modal v-model:open="isOpen" :title="title" @confirm="ask.sure()">
    <div class="pane">
      <button autofocus class="row plain-button" type="button" :aria-pressed="!ask.sha" @click="ask.sha = undefined">
        <CodeFace v-if="agent" :agent="agent" />
        <Icon v-else class="icon" name="gitBranch" />
        <CutText class="name" :text="branch?.name ?? ''" />
        <template v-if="to">
          <Icon class="icon" name="arrowRight" :size="14" />
          <span class="to">{{ to }}</span>
        </template>
        <Badge v-if="look?.isNew">New</Badge>
      </button>
      <p v-if="losing" class="losing">{{ losing }}</p>
      <button
        v-for="one in commits"
        :key="one.sha"
        class="row commit plain-button"
        type="button"
        :aria-pressed="ask.sha === one.sha"
        @click="ask.sha = one.sha"
      >
        <CodeSubject class="name" :text="one.subject" />
        <span class="space" />
        <code class="hash">{{ one.short }}</code>
      </button>
    </div>
    <div v-if="commits.length" class="pane">
      <FileTree is-open-by-default :source="tree" @select="openFile">
        <template #trailing="{ entry }"><CodeChurn v-if="fileOf(entry)" :file="fileOf(entry)" /></template>
      </FileTree>
    </div>
    <template #note>
      <ErrorLine v-if="act.failure" :text="act.failure" />
      <p v-else-if="note" class="note">{{ note }}</p>
    </template>
    <template #actions="{ close }">
      <Button :disabled="act.isRunning" variant="ghost" @click="close">Cancel</Button>
      <Button :disabled="ask.isHeld" kbd="⌘↵" :variant="what === 'delete' ? 'danger' : 'primary'" @click="ask.sure()">
        {{ act.doing === what ? DOES[what].doing : DOES[what].word }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.pane {
  @apply scrollbar-none overflow-y-auto p-2;
}

.row {
  @apply flex h-7 w-full items-center gap-2 rounded-lg px-2 text-left ink-text-body text-ink outline-none;
}

.row:is(:hover, [aria-pressed="true"]) {
  @apply bg-surface-raised [--ink-fill:var(--surface)];
}

.row:focus-visible:not([aria-pressed="true"]) {
  @apply bg-surface-raised;
}

.commit {
  @apply pl-8 text-ink-secondary;
}

.commit[aria-pressed="true"] {
  @apply text-ink;
}

.icon {
  @apply flex-none text-ink-tertiary;
}

.name {
  @apply min-w-0 truncate;
}

.to {
  @apply flex-none text-ink-secondary;
}

.space {
  @apply min-w-0 flex-1;
}

.hash {
  @apply flex-none ink-text-meta font-mono text-ink-tertiary;
}

.losing {
  @apply m-0 py-1 pr-2 pl-8 ink-text-small text-ink-tertiary;
}

.note {
  @apply m-0 ink-text-small text-ink-secondary;
}
</style>
