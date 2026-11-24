<script lang="ts" setup>
import { useShortcuts } from "@cela/design";
import { History, Pencil } from "@lucide/vue";

const git = $git();
const shown = useFaceShown();
const subjectField = useTemplateRef<HTMLInputElement>("subjectField");
const bodyField = useTemplateRef<HTMLTextAreaElement>("bodyField");
const recentAt = ref(0);

const recent = computed(() => git.repo?.recent ?? []);
const isLive = (): boolean => shown.value && git.tab === "git" && git.chip === "work";

const whenOf = (at: number): string => relativeAge(new Date(at).toISOString());

const fill = (field: HTMLInputElement | HTMLTextAreaElement, text: string): void => {
  field.focus();
  field.select();
  document.execCommand("insertText", false, text);
};

const draft = async (): Promise<void> => {
  const got = await git.draft();
  if (!got || !subjectField.value || !bodyField.value) return;
  fill(bodyField.value, got.body);
  fill(subjectField.value, got.subject);
};

const pickRecent = (subject: string): void => {
  git.subject = subject;
  git.isRecentOpen = false;
};

const onSubjectKey = (event: KeyboardEvent): void => {
  if (git.isRecentOpen) {
    const moves: Record<string, () => void> = {
      ArrowDown: () => (recentAt.value = Math.min(recentAt.value + 1, recent.value.length - 1)),
      ArrowUp: () => (recentAt.value = Math.max(recentAt.value - 1, 0)),
      Enter: () => pickRecent(recent.value[recentAt.value]?.subject ?? ""),
      Escape: () => (git.isRecentOpen = false),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    move();
    return;
  }
  if (event.key !== "ArrowUp" || git.subject) return;
  event.preventDefault();
  recentAt.value = 0;
  git.isRecentOpen = true;
};

const faceRoot = useFaceRoot();

useShortcuts(
  faceRoot,
  {
    "Alt+Mod+A": () => void git.toggleAmend(),
    Escape: { inInput: true, run: () => git.stopDraft(), when: () => git.isDrafting },
    "Mod+Enter": { inInput: true, run: () => void git.commit(false) },
    "Mod+I": { inInput: true, run: () => void draft() },
    "Mod+Shift+Enter": { inInput: true, run: () => void git.commit(true) },
    M: () => subjectField.value?.focus(),
  },
  { activeOn: "Focus", when: isLive },
);
</script>

<template>
  <footer class="box" data-region="review-git-commit">
    <div v-if="git.isRecentOpen" class="recent" role="listbox" aria-label="Recent messages">
      <div class="recent-title">Recent messages in this repo</div>
      <div
        v-for="(one, index) in recent"
        :key="one.sha"
        class="recent-row"
        role="option"
        :aria-selected="index === recentAt"
        :data-on="index === recentAt"
        @click="pickRecent(one.subject)"
      >
        <span class="sha mono-meta">{{ one.sha }}</span>
        <span class="text" :title="one.subject">{{ one.subject }}</span>
        <span class="when mono-meta">{{ whenOf(one.at) }}</span>
      </div>
    </div>

    <div class="cap">
      <span class="cap-k">{{ git.capLine.k }}</span>
      <span class="cap-v" :title="git.capLine.v">{{ git.capLine.v }}</span>
    </div>

    <div class="field">
      <div class="subject-row">
        <input
          ref="subjectField"
          v-model="git.subject"
          class="subject"
          :class="{ shimmer: git.isDrafting }"
          :placeholder="git.isDrafting ? 'Reading the staged diff' : 'Subject'"
          aria-label="Commit subject"
          @keydown="onSubjectKey"
        />
        <button
          v-if="git.isDrafting"
          class="tool plain-button focusable"
          type="button"
          aria-label="Stop the draft"
          data-tip="Stop the draft · esc"
          @click="git.stopDraft()"
        >
          <span class="stop" />
        </button>
        <button
          v-else
          class="tool plain-button focusable"
          type="button"
          aria-label="Draft from the staged diff"
          data-tip="Draft from the staged diff · ⌘I"
          @click="draft"
        >
          <UiIcon :icon="Pencil" size="xs" />
        </button>
        <button
          class="tool plain-button focusable"
          type="button"
          aria-label="Recent messages"
          data-tip="Recent messages · ↑ in an empty subject"
          :data-on="git.isRecentOpen"
          @click="git.isRecentOpen = !git.isRecentOpen"
        >
          <UiIcon :icon="History" size="xs" />
        </button>
      </div>
      <textarea
        ref="bodyField"
        v-model="git.body"
        class="body"
        placeholder="Body, optional"
        aria-label="Commit body"
        rows="3"
      />
    </div>

    <p v-if="git.hasDraft" class="note">
      A draft from the staged diff, in this repo's commit shape. Edit it, then commit.
    </p>

    <div class="actions">
      <UiChip
        v-if="!git.isPushArmed && !git.isDrafting"
        :data-tip="git.amendTip"
        :selected="git.isAmend"
        size="xs"
        @click="git.toggleAmend()"
      >
        Amend
      </UiChip>
      <span class="spacer" />
      <button
        v-if="git.secondButton"
        v-press
        class="action focusable"
        type="button"
        :data-tone="git.secondButton.isPrimary ? 'primary' : undefined"
        :data-tip="git.secondButton.tip || undefined"
        :disabled="git.secondButton.isOff"
        @click="git.secondButton.run()"
      >
        {{ git.secondButton.label }}
      </button>
      <button
        v-if="!git.isPushArmed"
        v-press
        class="action focusable"
        type="button"
        data-tone="primary"
        :data-tip="git.commitButton.tip || undefined"
        :disabled="git.commitButton.isOff"
        @click="git.commit(false)"
      >
        {{ git.commitButton.label }}
      </button>
    </div>
  </footer>
</template>

<style scoped>
.box {
  @apply relative flex flex-none flex-col gap-1.5 border-t border-t-border px-3 pt-2 pb-[calc(8px_+_var(--float-clear))];
}

.recent {
  @apply absolute right-3 bottom-[calc(100%_-_26px)] z-20 flex w-105 flex-col rounded-box border border-border-strong bg-raised p-1 shadow-md;
}

.recent-title {
  @apply px-2 pt-1 pb-1.5 typo-mono-micro text-subtle;
}

.recent-row {
  @apply flex min-h-6.5 cursor-pointer items-center gap-2 rounded-md px-2;
}

.recent-row[data-on="true"] {
  @apply bg-primary-soft;
}

.sha {
  @apply flex-none text-muted normal-case;
}

.text {
  @apply min-w-0 flex-1 truncate typo-body;
}

.when {
  @apply flex-none text-subtle normal-case;
}

.cap {
  @apply flex min-w-0 items-baseline gap-1.5 font-mono typo-caption;
}

.cap-k {
  @apply flex-none text-subtle;
}

.cap-v {
  @apply min-w-0 truncate text-fg;
}

.field {
  @apply flex flex-col rounded-lg border border-border-strong bg-raised;
}

.field:focus-within {
  @apply border-primary ring-2 ring-primary-soft;
}

.subject-row {
  @apply flex h-7 items-center gap-0.5 border-b border-b-border py-0 pr-0.75 pl-2.25;
}

.subject {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 typo-body font-semibold text-fg outline-none;
}

.subject::placeholder,
.body::placeholder {
  @apply font-normal text-muted;
}

.tool {
  @apply grid size-5.5 flex-none cursor-pointer place-items-center rounded-md text-muted;
}

.tool:hover,
.tool[data-on="true"] {
  @apply bg-sunken text-fg;
}

.stop {
  @apply block size-2 rounded-xs bg-fg;
}

.body {
  @apply max-h-24 min-h-14 resize-none border-0 bg-transparent px-2.25 py-1.5 typo-caption text-pretty text-fg outline-none;
}

.note {
  @apply m-0 typo-caption text-pretty text-muted;
}

.actions {
  @apply flex items-center gap-1.5;
}

.spacer {
  @apply flex-1;
}

.action {
  @apply flex-none cursor-pointer rounded-full border border-border-strong bg-raised px-2.75 py-1 typo-caption-strong whitespace-nowrap text-fg;
}

.action:hover:not(:disabled) {
  @apply border-fg;
}

.action[data-tone="primary"] {
  @apply border-primary bg-primary text-primary-content;
}

.action:disabled {
  @apply cursor-not-allowed opacity-50;
}
</style>
