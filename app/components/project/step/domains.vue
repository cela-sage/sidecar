<script lang="ts" setup>
import { Check, CircleAlert, EllipsisVertical, GripVertical, Plus } from "@lucide/vue";
import type { DraftDomain } from "~/utils/project-drafts";

const np = $newProject();
const flow = $projectFlow();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void }>("menu");
const target = ref<DraftDomain>();
const renamingId = ref<string>();
const renamed = ref("");
const draggingId = ref<string>();
const overId = ref<string>();
const isAdding = ref(false);
const addedName = ref("");

const phase = computed(() => np.phase);
const reads = computed(() => np.proposal?.reads ?? []);
const readCount = computed(() => reads.value.filter((one) => one.state === "read").length);
const others = computed(() => np.draft.domains.filter((one) => one.id !== target.value?.id));
const isReady = computed(() => phase.value === "ready");

const secondsOf = (ms = 0): number => Math.max(1, Math.round(ms / 1000));
const readLine = computed(() => {
  const files = reads.value.reduce((total, one) => total + one.files, 0);
  return `${plural(reads.value.length, "folder")}, ${plural(files, "file")}, ${secondsOf(np.proposal?.readMs)} seconds`;
});

const phases = computed(() => {
  const read = phase.value === "reading" ? `Reading ${readCount.value} of ${reads.value.length} folders` : `Read ${plural(reads.value.length, "folder")}`;
  const propose = np.proposal?.isRetry && phase.value === "proposing" ? "Proposing, second try" : "Proposing";
  const states = {
    reading: ["run", "wait"],
    proposing: ["done", "run"],
    failed: ["done", "wait"],
    ready: ["done", "done"],
  }[phase.value];
  return [
    { label: read, state: states[0] },
    { label: propose, state: states[1] },
    { label: "Yours to change", state: phase.value === "ready" ? "run" : "wait" },
  ];
});

const progress = computed(() => {
  if (phase.value === "proposing") return 0.86;
  if (phase.value === "failed") return 0.74;
  return reads.value.length ? (readCount.value / reads.value.length) * 0.7 : 0.05;
});

const openMenu = (event: MouseEvent, domain: DraftDomain): void => {
  target.value = domain;
  menu.value?.openAt(event.clientX, event.clientY);
};

const startRename = (close: () => void): void => {
  close();
  renamingId.value = target.value?.id;
  renamed.value = target.value?.name ?? "";
};

const finishRename = (): void => {
  if (renamingId.value && renamed.value.trim()) np.rename(renamingId.value, renamed.value.trim());
  renamingId.value = undefined;
};

const mergeInto = (close: () => void, into: DraftDomain): void => {
  close();
  if (target.value) np.merge(target.value.id, into.id);
};

const remove = (close: () => void): void => {
  close();
  if (target.value) np.removeDomain(target.value.id);
};

const lift = (event: DragEvent, id: string): void => {
  draggingId.value = id;
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
};

const hover = (event: DragEvent, id: string): void => {
  if (!draggingId.value || draggingId.value === id) return;
  event.preventDefault();
  overId.value = id;
};

const land = (id: string): void => {
  if (draggingId.value) np.merge(draggingId.value, id);
  draggingId.value = undefined;
  overId.value = undefined;
};

const addDomain = (): void => {
  if (addedName.value.trim()) np.addDomain(addedName.value.trim());
  addedName.value = "";
  isAdding.value = false;
};

const vFocus = { mounted: (el: HTMLInputElement) => el.focus() };

onMounted(() => {
  if (!np.draft.proposalId && !np.draft.domains.length && !np.draft.isMine) void np.read();
});
</script>

<template>
  <div class="stage">
    <template v-if="!isReady || reads.length">
      <div v-if="!isReady" class="reading">
        <div class="phases">
          <template v-for="(one, at) in phases" :key="one.label">
            <span v-if="at" class="dash" aria-hidden="true" />
            <span class="phase" :data-state="one.state">
              <svg v-if="one.state === 'run'" class="spin spinner" viewBox="0 0 12 12" aria-hidden="true">
                <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="14 28" />
              </svg>
              <UiIcon v-else-if="one.state === 'done'" :icon="Check" size="xs" />
              {{ one.label }}
            </span>
          </template>
        </div>
        <span class="track" aria-hidden="true"><span class="bar" :style="{ transform: `scaleX(${progress})` }" /></span>

        <div v-if="phase === 'reading'" class="list" role="list">
          <div v-for="read in reads" :key="read.path" class="read" role="listitem">
            <span class="dot" aria-hidden="true">
              <UiIcon v-if="read.state === 'read'" :icon="Check" size="xs" />
              <svg v-else-if="read.state === 'reading'" class="spin spinner" viewBox="0 0 12 12">
                <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="14 28" />
              </svg>
              <span v-else class="circle" />
            </span>
            <span class="read-name" :data-on="read.state !== 'waiting'">{{ read.name }}</span>
            <span class="read-text" :class="{ shimmer: read.state === 'reading' }">
              {{ read.state === "read" ? read.digest : read.state === "reading" ? `reading ${read.file ?? read.name}` : read.state === "failed" ? "Could not read this one" : "next" }}
            </span>
            <span v-if="read.state === 'read'" class="read-count">{{ plural(read.files, "file") }}</span>
          </div>
        </div>
        <button v-else-if="reads.length" class="fold plain-button" type="button" aria-expanded="false">{{ readLine }}</button>
      </div>
    </template>

    <div v-if="np.isReadingStale && isReady" class="stale" role="status">
      <span class="stale-text">
        {{ np.added.length ? "You added a folder after the proposal, so it does not count it yet." : "You changed the folders after the proposal, so it does not count that yet." }}
      </span>
      <UiButton size="xs" variant="outline" @click="np.readAgain()">Read again</UiButton>
    </div>

    <div v-if="phase === 'failed'" class="fail" role="alert">
      <div class="fail-head">
        <UiIcon class="alert" :icon="CircleAlert" label="Waits on you" size="sm" />
        <span class="fail-copy">
          <span class="fail-title">The proposal did not finish</span>
          <span class="fail-text">{{ np.proposal?.failure }}. The reading is kept, so a retry only runs the proposal.</span>
        </span>
      </div>
      <div class="fail-acts">
        <UiButton size="xs" @click="np.retry()">Retry</UiButton>
        <UiButton size="xs" variant="outline" @click="np.writeOwn()">Write the domains yourself</UiButton>
      </div>
    </div>

    <div v-if="np.draft.domains.length || isReady" class="domains">
      <TransitionGroup name="settle">
        <div
          v-for="domain in np.draft.domains"
          :key="domain.id"
          class="domain"
          :data-dragging="draggingId === domain.id"
          :data-target="overId === domain.id"
          :draggable="isReady && renamingId !== domain.id"
          @dragend="draggingId = overId = undefined"
          @dragleave="overId === domain.id && (overId = undefined)"
          @dragover="hover($event, domain.id)"
          @dragstart="lift($event, domain.id)"
          @drop.prevent="land(domain.id)"
        >
          <UiIcon v-if="isReady" class="grip" data-tip="Drag onto another domain to merge them" :icon="GripVertical" size="xs" />
          <span class="domain-body">
            <span class="domain-head">
              <input
                v-if="renamingId === domain.id"
                v-model="renamed"
                v-focus
                class="rename"
                aria-label="Domain name"
                @blur="finishRename"
                @keydown.enter="finishRename"
                @keydown.esc.stop="renamingId = undefined"
              />
              <span v-else class="domain-name">{{ domain.name }}</span>
              <span v-if="overId === domain.id" class="merge-tag">Merge into {{ domain.name }}</span>
            </span>
            <span class="domain-note">{{ domain.note }}</span>
            <span class="domain-from">
              <span v-for="folder in domain.folders" :key="folder" class="chip">{{ folder }}</span>
            </span>
          </span>
          <span class="lead-tile" aria-hidden="true" data-tip="A Domain Lead starts here when you press Create" />
          <UiIconButton v-if="isReady" data-tip="Rename, merge or remove" :icon="EllipsisVertical" label="More" size="sm" @click="openMenu($event, domain)" />
        </div>
      </TransitionGroup>
      <div v-if="phase === 'proposing'" class="shim" role="status">
        <svg class="spin spinner" viewBox="0 0 12 12" aria-hidden="true">
          <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="14 28" />
        </svg>
        <span class="shimmer">{{ np.proposal?.isRetry ? "Trying again, the reading is kept" : "Opus is weighing what is left" }}</span>
      </div>
      <p v-if="isReady && np.draft.domains.length === 1" class="one-note">
        One domain, so the tree shows no domain level and its Domain Lead sits on the project's row. Add a second one and the
        level comes back.
      </p>
      <template v-if="isReady">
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
          <UiIcon :icon="Plus" size="xs" />Add a domain
        </button>
      </template>
    </div>

    <div v-if="np.lastMerge" class="toast" role="status">
      {{ np.lastMerge.text }}
      <button class="undo plain-button focusable" type="button" @click="np.undoMerge()">Undo</button>
    </div>

    <UiContextMenu ref="menu" label="Domain" width="w-48">
      <template #default="{ close }">
        <UiMenuItem @click="startRename(close)">Rename</UiMenuItem>
        <UiMenuItem v-for="other in others" :key="other.id" @click="mergeInto(close, other)">Merge with {{ other.name }}</UiMenuItem>
        <UiMenuItem tone="destructive" @click="remove(close)">Remove</UiMenuItem>
      </template>
    </UiContextMenu>
  </div>
</template>

<style scoped>
.stage {
  @apply relative flex flex-col gap-3;
}

.reading {
  @apply flex flex-col gap-3;
}

.phases {
  @apply flex items-center gap-2 typo-mono-micro font-medium tracking-wider text-muted;
}

.dash {
  @apply h-px w-4.5 flex-none bg-border-strong;
}

.phase {
  @apply inline-flex flex-none items-center gap-1.5 text-fg;
}

.phase[data-state="wait"] {
  @apply text-subtle;
}

.spin {
  @apply size-2.75 flex-none text-primary;
}

.track {
  @apply relative block h-0.5 rounded-full bg-border;
}

.bar {
  @apply absolute inset-y-0 left-0 w-full origin-left rounded-full bg-primary transition-transform duration-(--duration-base) ease-out;
}

.list {
  @apply flex flex-col overflow-hidden rounded-box border border-border;
}

.read {
  @apply flex min-h-9 items-center gap-2.5 border-t border-border pr-3.5 pl-3 first:border-t-0;
}

.dot {
  @apply inline-flex size-3 flex-none items-center justify-center text-subtle;
}

.circle {
  @apply size-1.75 rounded-full border border-border-strong;
}

.read-name {
  @apply w-23 flex-none truncate typo-caption font-semibold text-muted;
}

.read-name[data-on="true"] {
  @apply text-fg;
}

.read-text {
  @apply min-w-0 flex-1 truncate typo-caption text-muted;
}

.read-count {
  @apply flex-none typo-mono-micro text-subtle;
}

.fold {
  @apply self-start border-0 bg-transparent p-0 typo-caption font-semibold text-muted;
}

.stale {
  @apply flex min-h-11 items-center gap-2.5 rounded-lg border border-border bg-sunken py-1.75 pr-2 pl-3.5;
}

.stale-text {
  @apply min-w-0 flex-1 typo-caption text-fg text-pretty;
}

.fail {
  @apply flex flex-col gap-3 rounded-box border border-border p-4;
}

.fail-head {
  @apply flex items-start gap-2.5;
}

.alert {
  @apply mt-0.5 flex-none text-error;
}

.fail-copy {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.fail-title {
  @apply typo-body font-bold;
}

.fail-text {
  @apply typo-caption text-muted text-pretty;
}

.fail-acts {
  @apply flex items-center gap-2 pl-6;
}

.domains {
  @apply relative flex flex-col gap-2;
}

.domain {
  @apply relative flex min-h-19.5 items-center gap-2.5 rounded-box border border-border bg-raised py-2.5 pr-2 pl-3.5 transition-[opacity,border-color] duration-(--duration-fast) ease-out;
}

.domain[data-dragging="true"] {
  @apply opacity-40;
}

.domain[data-target="true"] {
  @apply border-primary ring-1 ring-primary;
}

.grip {
  @apply flex-none cursor-grab text-subtle;
}

.domain-body {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.domain-head {
  @apply flex min-w-0 items-center gap-2;
}

.domain-name {
  @apply flex-none typo-body-lg font-bold;
}

.rename,
.add-field {
  @apply h-7 rounded-lg border border-primary bg-transparent px-2 typo-body-lg font-bold text-fg outline-none;
}

.add-field {
  @apply h-10 px-3.5 typo-body font-semibold;
}

.merge-tag {
  @apply flex-none rounded-full bg-primary-soft px-1.75 py-0.5 typo-mono-nano font-semibold tracking-wider text-primary-deep;
}

.domain-note {
  @apply truncate typo-caption text-muted;
}

.domain-from {
  @apply flex min-w-0 items-center gap-1 overflow-hidden;
}

.chip {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-nano font-semibold tracking-wide text-muted;
}

.lead-tile {
  @apply size-7 flex-none rounded-md border-2 border-dashed border-border-strong;
}

.shim {
  @apply flex min-h-19.5 items-center gap-2.5 rounded-box border border-dashed border-border-strong px-3.5 typo-caption;
}

.one-note {
  @apply m-0 mt-0.5 typo-caption text-muted text-pretty;
}

.add {
  @apply flex h-10 items-center gap-2 rounded-box border border-dashed border-border-strong bg-transparent px-3.5 text-left typo-caption font-semibold text-muted hover:bg-sunken hover:text-fg;
}

.toast {
  @apply fixed bottom-20 left-1/2 z-30 inline-flex h-10 -translate-x-1/2 items-center gap-2.5 rounded-full bg-fg py-0 pr-1.5 pl-4 typo-caption font-medium whitespace-nowrap text-canvas shadow-lg;
}

.undo {
  @apply h-7 rounded-full border-0 bg-canvas/16 px-3 typo-caption font-semibold text-canvas;
}

.settle-enter-active {
  transition: opacity var(--duration-fast) var(--ease-out), translate var(--duration-fast) var(--ease-out);
}

.settle-enter-from {
  opacity: 0;
  translate: 0 6px;
}

@media (prefers-reduced-motion: reduce) {
  .settle-enter-from {
    translate: 0 0;
  }
}
</style>
