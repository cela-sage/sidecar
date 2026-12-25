<script lang="ts" setup>
import { Button, Chip, CutText, IconButton, Tooltip } from "@cela/design";
import { clamp } from "es-toolkit";
import { useShortcuts } from "~/composables/chrome/shortcut";

const git = $git();
const commit = $gitCommit();
const shown = useFaceShown();
const subjectField = useTemplateRef<HTMLInputElement>("subjectField");
const bodyField = useTemplateRef<HTMLTextAreaElement>("bodyField");
const recentAt = ref(0);

const recent = computed(() => git.repo?.recent ?? []);
const isLive = (): boolean => shown.value && git.chip === "work";

const whenOf = (at: number): string => When.age(at);

const fill = (field: HTMLInputElement | HTMLTextAreaElement, text: string): void => {
  field.focus();
  field.select();
  document.execCommand("insertText", false, text);
};

const draft = async (): Promise<void> => {
  const got = await commit.draft();
  if (!got || !subjectField.value || !bodyField.value) return;
  fill(bodyField.value, got.body);
  fill(subjectField.value, got.subject);
};

const pickRecent = (subject: string): void => {
  commit.subject = subject;
  commit.isRecentOpen = false;
};

const moveRecent = (by: number): void => {
  recentAt.value = clamp(recentAt.value + by, 0, recent.value.length - 1);
};

const onSubjectKey = (event: KeyboardEvent): void => {
  if (commit.isRecentOpen) {
    const moves: Record<string, () => void> = {
      ArrowDown: () => moveRecent(1),
      ArrowUp: () => moveRecent(-1),
      Enter: () => pickRecent(recent.value[recentAt.value]?.subject ?? ""),
      Escape: () => (commit.isRecentOpen = false),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    move();
    return;
  }
  if (event.key !== "ArrowUp" || commit.subject) return;
  event.preventDefault();
  recentAt.value = 0;
  commit.isRecentOpen = true;
};

const faceRoot = useFaceRoot();

useShortcuts(
  {
    "Alt+Mod+A": () => void commit.toggleAmend(),
    Escape: { inInput: true, run: () => commit.stopDraft(), when: () => commit.isDrafting },
    "Mod+Enter": { inInput: true, run: () => void commit.commit(false) },
    "Mod+I": { inInput: true, run: () => void draft() },
    "Mod+Shift+Enter": { inInput: true, run: () => void commit.commit(true) },
    M: () => subjectField.value?.focus(),
  },
  { activeOn: "Focus", target: faceRoot, when: isLive },
);
</script>

<template>
  <footer class="box" data-region="review-git-commit">
    <div v-if="commit.isRecentOpen" class="recent" role="listbox" aria-label="Recent messages">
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
        <CutText class="text" :text="one.subject" />
        <span class="when mono-meta">{{ whenOf(one.at) }}</span>
      </div>
    </div>

    <div class="cap">
      <span class="cap-k">{{ commit.target.k }}</span>
      <CutText class="cap-v" :text="commit.target.v" />
    </div>

    <div class="field">
      <div class="subject-row">
        <input
          ref="subjectField"
          v-model="commit.subject"
          class="subject"
          :class="{ 'ink-breathe': commit.isDrafting }"
          :placeholder="commit.isDrafting ? 'Reading the staged diff' : 'Subject'"
          aria-label="Commit subject"
          @keydown="onSubjectKey"
        />
        <Tooltip v-if="commit.isDrafting" label="Stop the draft · esc">
          <IconButton icon="stop" label="Stop the draft" size="sm" @click="commit.stopDraft()" />
        </Tooltip>
        <Tooltip v-else label="Draft from the staged diff · ⌘I">
          <IconButton icon="pencil" label="Draft from the staged diff" size="sm" @click="draft" />
        </Tooltip>
        <Tooltip label="Recent messages · ↑ in an empty subject">
          <IconButton
            icon="history"
            label="Recent messages"
            :pressed="commit.isRecentOpen"
            size="sm"
            @click="commit.isRecentOpen = !commit.isRecentOpen"
          />
        </Tooltip>
      </div>
      <textarea
        ref="bodyField"
        v-model="commit.body"
        class="body"
        placeholder="Body, optional"
        aria-label="Commit body"
        rows="3"
      />
    </div>

    <p v-if="commit.hasDraft" class="note">
      A draft from the staged diff, in this repo's commit shape. Edit it, then commit.
    </p>

    <div class="actions">
      <Tooltip v-if="!commit.isPushArmed && !commit.isDrafting" :label="commit.amendTip">
        <Chip :pressed="commit.isAmend" @click="commit.toggleAmend()"> Amend </Chip>
      </Tooltip>
      <span class="spacer" />
      <Tooltip
        v-if="commit.secondButton"
        :label="(commit.secondButton.tip || undefined) ?? ''"
        :open="commit.secondButton.tip || undefined ? undefined : false"
      >
        <Button
          :disabled="commit.secondButton.isOff"
          size="sm"
          :variant="commit.secondButton.isPrimary ? 'primary' : 'secondary'"
          @click="commit.secondButton.run()"
        >
          {{ commit.secondButton.label }}
        </Button>
      </Tooltip>
      <Tooltip
        v-if="!commit.isPushArmed"
        :label="(commit.button.tip || undefined) ?? ''"
        :open="commit.button.tip || undefined ? undefined : false"
      >
        <Button :disabled="commit.button.isOff" size="sm" variant="primary" @click="commit.commit(false)">
          {{ commit.button.label }}
        </Button>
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
  @apply border-line-strong outline-2 outline-offset-2 outline-focus-ring;
}

.subject-row {
  @apply flex h-7 items-center gap-0.5 border-b border-b-line py-0 pr-0.75 pl-2.25;
}

.subject {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body-strong text-ink outline-none;
}

.subject::placeholder,
.body::placeholder {
  @apply font-normal text-ink-secondary;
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
</style>
