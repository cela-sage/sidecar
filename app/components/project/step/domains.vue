<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { DraftDomain } from "~/utils/project-drafts";

const np = $newProject();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void }>("menu");
const target = ref<DraftDomain>();
const renamingId = ref<string>();
const renamed = ref("");
const draggingId = ref<string>();
const overId = ref<string>();
const isAdding = ref(false);
const addedName = ref("");

const phase = computed(() => np.phase);
const others = computed(() => np.draft.domains.filter((one) => one.id !== target.value?.id));
const isReady = computed(() => phase.value === "ready");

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

const picking = ref<{ anchor: HTMLElement; id: string }>();

const openPicker = (event: MouseEvent, domain: DraftDomain): void => {
  if (event.currentTarget instanceof HTMLElement) picking.value = { anchor: event.currentTarget, id: domain.id };
};

const pickEmoji = (emoji: string): void => {
  if (picking.value) np.setDomainEmoji(picking.value.id, emoji);
  picking.value = undefined;
};

onMounted(() => {
  if (!np.draft.proposalId && !np.draft.domains.length && !np.draft.isMine) void np.read();
});
</script>

<template>
  <div class="stage">
    <ProjectReading v-if="!isReady" :phase="np.phase" :proposal="np.proposal" />

    <div v-if="np.isReadingStale && isReady" class="stale" role="status">
      <span class="stale-text">
        {{ np.added.length ? "You added a folder after the proposal, so it does not count it yet." : "You changed the folders after the proposal, so it does not count that yet." }}
      </span>
      <Button size="sm" @click="np.readAgain()">Read again</Button>
    </div>

    <div v-if="phase === 'failed'" class="fail" role="alert">
      <div class="fail-head">
        <Icon class="alert" name="circleAlert" label="Waits on you" :size="14" />
        <span class="fail-copy">
          <span class="fail-title">The proposal did not finish</span>
          <span class="fail-text">{{ np.proposal?.failure }}. The reading is kept, so a retry only runs the proposal.</span>
        </span>
      </div>
      <div class="fail-acts">
        <Button size="sm" @click="np.retry()">Retry</Button>
        <Button size="sm" @click="np.writeOwn()">Write the domains yourself</Button>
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
          <Tooltip v-if="isReady" label="Drag onto another domain to merge them">
            <Icon class="grip" name="grip" :size="12" />
          </Tooltip>
          <Tooltip label="Change its emoji">
            <button
              class="emoji plain-button focusable"
              type="button"
              :aria-label="`The emoji of ${domain.name}`"
             
              :disabled="!isReady"
              @click="openPicker($event, domain)"
            >
              {{ domain.emoji }}
            </button>
          </Tooltip>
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
          <Tooltip label="A Domain Lead starts here when you press Create">
            <span class="lead-tile" aria-hidden="true" />
          </Tooltip>
          <Tooltip v-if="isReady" label="Rename, merge or remove">
            <IconButton icon="moreVertical" label="More" size="sm" @click="openMenu($event, domain)" />
          </Tooltip>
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
          <Icon name="plus" :size="12" />Add a domain
        </button>
      </template>
    </div>

    <div v-if="np.lastMerge" class="toast" role="status">
      {{ np.lastMerge.text }}
      <button class="undo plain-button focusable" type="button" @click="np.undoMerge()">Undo</button>
    </div>

    <LazyChannelEmojiPicker v-if="picking" :anchor="picking.anchor" @close="picking = undefined" @pick="pickEmoji" />

    <ContextMenu ref="menu" label="Domain" width="w-48">
      <template #default="{ close }">
        <MenuRow @click="startRename(close)">Rename</MenuRow>
        <MenuRow v-for="other in others" :key="other.id" @click="mergeInto(close, other)">Merge with {{ other.name }}</MenuRow>
        <MenuRow danger @click="remove(close)">Remove</MenuRow>
      </template>
    </ContextMenu>
  </div>
</template>

<style scoped>
.stage {
  @apply relative flex flex-col gap-3;
}

.spin {
  @apply size-2.75 flex-none text-ink;
}

.stale {
  @apply flex min-h-11 items-center gap-2.5 rounded-lg border border-line bg-surface-raised py-1.75 pr-2 pl-3.5;
}

.stale-text {
  @apply min-w-0 flex-1 ink-text-caption text-ink text-pretty;
}

.fail {
  @apply flex flex-col gap-3 rounded-lg border border-line p-4;
}

.fail-head {
  @apply flex items-start gap-2.5;
}

.alert {
  @apply mt-0.5 flex-none text-danger;
}

.fail-copy {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.fail-title {
  @apply ink-text-body font-medium;
}

.fail-text {
  @apply ink-text-caption text-ink-secondary text-pretty;
}

.fail-acts {
  @apply flex items-center gap-2 pl-6;
}

.domains {
  @apply relative flex flex-col gap-2;
}

.domain {
  @apply relative flex min-h-19.5 items-center gap-2.5 rounded-lg border border-line bg-surface py-2.5 pr-2 pl-3.5 transition-[opacity,border-color] duration-quick ease-out;
}

.domain[data-dragging="true"] {
  @apply opacity-40;
}

.domain[data-target="true"] {
  @apply border-line-strong ring-1 ring-outline-2 outline-offset-2 outline-outline-2 outline-offset-2 outline-focus-ring;
}

.grip {
  @apply flex-none cursor-grab text-ink-tertiary;
}

.emoji {
  @apply inline-flex size-8 flex-none items-center justify-center rounded-lg border border-line bg-surface-raised ink-text-body-lg leading-none;
}

.domain-body {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.domain-head {
  @apply flex min-w-0 items-center gap-2;
}

.domain-name {
  @apply flex-none ink-text-body-lg font-medium;
}

.rename,
.add-field {
  @apply h-7 rounded-lg border border-line-strong bg-transparent px-2 ink-text-body-lg font-medium text-ink outline-none;
}

.add-field {
  @apply h-10 px-3.5 ink-text-body font-medium;
}

.merge-tag {
  @apply flex-none rounded-full bg-surface-raised px-1.75 py-0.5 ink-text-meta font-medium tracking-wider text-ink;
}

.domain-note {
  @apply truncate ink-text-caption text-ink-secondary;
}

.domain-from {
  @apply flex min-w-0 items-center gap-1 overflow-hidden;
}

.chip {
  @apply flex-none rounded-sm bg-surface-raised px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.lead-tile {
  @apply size-7 flex-none rounded-md border-2 border-dashed border-line-strong;
}

.shim {
  @apply flex min-h-19.5 items-center gap-2.5 rounded-lg border border-dashed border-line-strong px-3.5 ink-text-caption;
}

.one-note {
  @apply m-0 mt-0.5 ink-text-caption text-ink-secondary text-pretty;
}

.add {
  @apply flex h-10 items-center gap-2 rounded-lg border border-dashed border-line-strong bg-transparent px-3.5 text-left ink-text-caption font-medium text-ink-secondary hover:bg-surface-raised hover:text-ink;
}

.toast {
  @apply fixed bottom-20 left-1/2 z-30 inline-flex h-10 -translate-x-1/2 items-center gap-2.5 rounded-full bg-invert py-0 pr-1.5 pl-4 ink-text-caption font-medium whitespace-nowrap text-canvas shadow-float;
}

.undo {
  @apply h-7 rounded-full border-0 bg-canvas/16 px-3 ink-text-caption font-medium text-canvas;
}

.settle-enter-active {
  transition: opacity var(--duration-quick) var(--ease-out), translate var(--duration-quick) var(--ease-out);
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
