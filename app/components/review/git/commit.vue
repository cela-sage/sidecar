<script lang="ts" setup>
import { Chip, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";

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
  {
    "Alt+Mod+A": () => void git.toggleAmend(),
    Escape: { inInput: true, run: () => git.stopDraft(), when: () => git.isDrafting },
    "Mod+Enter": { inInput: true, run: () => void git.commit(false) },
    "Mod+I": { inInput: true, run: () => void draft() },
    "Mod+Shift+Enter": { inInput: true, run: () => void git.commit(true) },
    M: () => subjectField.value?.focus(),
  },
  { activeOn: "Focus", target: faceRoot, when: isLive },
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
          :class="{ breathe: git.isDrafting }"
          :placeholder="git.isDrafting ? 'Reading the staged diff' : 'Subject'"
          aria-label="Commit subject"
          @keydown="onSubjectKey"
        />
        <Tooltip v-if="git.isDrafting" label="Stop the draft · esc">
          <button
            class="tool plain-button focusable"
            type="button"
            aria-label="Stop the draft"
            @click="git.stopDraft()"
          >
            <span class="stop" />
          </button>
        </Tooltip>
        <Tooltip v-else label="Draft from the staged diff · ⌘I">
          <button
            class="tool plain-button focusable"
            type="button"
            aria-label="Draft from the staged diff"
            @click="draft"
          >
            <Icon name="pencil" :size="12" />
          </button>
        </Tooltip>
        <Tooltip label="Recent messages · ↑ in an empty subject">
          <button
            class="tool plain-button focusable"
            type="button"
            aria-label="Recent messages"
            :data-on="git.isRecentOpen"
            @click="git.isRecentOpen = !git.isRecentOpen"
          >
            <Icon name="history" :size="12" />
          </button>
        </Tooltip>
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
      <Tooltip v-if="!git.isPushArmed && !git.isDrafting" :label="git.amendTip">
        <Chip :pressed="git.isAmend" @click="git.toggleAmend()"> Amend </Chip>
      </Tooltip>
      <span class="spacer" />
      <Tooltip
        v-if="git.secondButton"
        :label="(git.secondButton.tip || undefined) ?? ''"
        :open="git.secondButton.tip || undefined ? undefined : false"
      >
        <button
          class="action focusable"
          type="button"
          :data-tone="git.secondButton.isPrimary ? 'primary' : undefined"
          :disabled="git.secondButton.isOff"
          @click="git.secondButton.run()"
        >
          {{ git.secondButton.label }}
        </button>
      </Tooltip>
      <Tooltip
        v-if="!git.isPushArmed"
        :label="(git.commitButton.tip || undefined) ?? ''"
        :open="git.commitButton.tip || undefined ? undefined : false"
      >
        <button
          class="action focusable"
          type="button"
          data-tone="primary"
          :disabled="git.commitButton.isOff"
          @click="git.commit(false)"
        >
          {{ git.commitButton.label }}
        </button>
      </Tooltip>
    </div>
  </footer>
</template>

<style scoped>
.box {
  @apply relative flex flex-none flex-col gap-1.5 border-t border-t-line px-3 pt-2 pb-[calc(8px_+_var(--float-clear))];
}

.recent {
  @apply absolute right-3 bottom-[calc(100%_-_26px)] z-20 flex w-105 flex-col rounded-lg border border-line-strong bg-surface p-1;
}

.recent-title {
  @apply px-2 pt-1 pb-1.5 ink-text-meta text-ink-tertiary;
}

.recent-row {
  @apply flex min-h-6.5 cursor-pointer items-center gap-2 rounded-md px-2;
}

.recent-row[data-on="true"] {
  @apply bg-surface-raised;
}

.sha {
  @apply flex-none text-ink-secondary normal-case;
}

.text {
  @apply min-w-0 flex-1 truncate ink-text-body;
}

.when {
  @apply flex-none text-ink-tertiary normal-case;
}

.cap {
  @apply flex min-w-0 items-baseline gap-1.5 ink-text-caption font-mono;
}

.cap-k {
  @apply flex-none text-ink-tertiary;
}

.cap-v {
  @apply min-w-0 truncate text-ink;
}

.field {
  @apply flex flex-col rounded-lg border border-line-strong bg-surface;
}

.field:focus-within {
  @apply ring-outline-2 outline-outline-2 outline-focus-ring-soft border-line-strong ring-2 outline-offset-2;
}

.subject-row {
  @apply flex h-7 items-center gap-0.5 border-b border-b-line py-0 pr-0.75 pl-2.25;
}

.subject {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body font-medium text-ink outline-none;
}

.subject::placeholder,
.body::placeholder {
  @apply font-normal text-ink-secondary;
}

.tool {
  @apply grid size-5.5 flex-none cursor-pointer place-items-center rounded-md text-ink-secondary;
}

.tool:hover,
.tool[data-on="true"] {
  @apply bg-surface-raised text-ink;
}

.stop {
  @apply block size-2 rounded-xs bg-invert;
}

.body {
  @apply max-h-24 min-h-14 resize-none border-0 bg-transparent px-2.25 py-1.5 ink-text-caption text-pretty text-ink outline-none;
}

.note {
  @apply m-0 ink-text-caption text-pretty text-ink-secondary;
}

.actions {
  @apply flex items-center gap-1.5;
}

.spacer {
  @apply flex-1;
}

.action {
  @apply flex-none cursor-pointer rounded-full border border-line-strong bg-surface px-2.75 py-1 ink-text-caption font-medium whitespace-nowrap text-ink;
}

.action:hover:not(:disabled) {
  @apply border-ink;
}

.action[data-tone="primary"] {
  @apply text-ink-content border-line-strong bg-invert;
}

.action:disabled {
  @apply cursor-not-allowed opacity-50;
}
</style>
