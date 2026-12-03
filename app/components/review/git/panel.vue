<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { GitPanel, GitStep } from "~~/shared/types/git";

const { panel } = defineProps<{ panel: GitPanel }>();

const git = $git();
const prompt = $prompt();

const undoLabel = computed(() => ("undoLabel" in panel ? panel.undoLabel : undefined));
const undoTip = computed((): string => ("undoTip" in panel && typeof panel.undoTip === "string" ? panel.undoTip : ""));

const closeTip = computed(() => {
  if (git.isArmed || git.isPushArmed || git.rollArm || git.held) return "Cancel · esc";
  return git.isRunning ? "" : "Close · esc";
});

const send = (step: GitStep): void =>
  prompt.attach({ label: `${step.label} refused`, text: `${step.command}\n${step.refusal ?? ""}` });
</script>

<template>
  <section class="panel" data-region="review-git-panel" :aria-label="panel.title">
    <div class="top">
      <Icon v-if="panel.isBad" class="bad" name="circleAlert" :size="14" />
      <span class="title" :data-bad="!!panel.isBad">{{ panel.title }}</span>
      <span class="meta">{{ panel.meta }}</span>
      <span class="spacer" />
      <Tooltip v-if="undoLabel" :label="undoTip" :open="undoTip ? undefined : false">
        <button class="undo focusable" type="button" @click="git.undoLast()">
          {{ undoLabel }}
        </button>
      </Tooltip>
      <Tooltip v-if="closeTip" :label="closeTip">
        <IconButton :label="closeTip" icon="x" size="sm" @click="git.closePanel()" />
      </Tooltip>
    </div>
    <p v-if="panel.intro" class="intro">{{ panel.intro }}</p>
    <div v-if="panel.stand" class="stand">
      <span class="faces">
        <Tooltip v-for="person in panel.stand.people" :key="person.key" :label="person.tip">
          <span>
            <OrgAgentIcon
              v-if="typeof person.icon === 'number'"
              :icon="person.icon"
              :name="person.name"
              :presence="person.isOnline ? 'online' : 'offline'"
              :role="person.role"
              :size="20"
            />
          </span>
        </Tooltip>
      </span>
      <span class="stand-text">{{ panel.stand.text }}</span>
    </div>
    <ol class="steps">
      <li v-for="step in panel.steps" :key="step.command" class="step" :data-mark="step.mark">
        <span class="mark" aria-hidden="true">
          <Icon v-if="step.mark === 'done'" name="check" :size="14" />
          <Icon v-else-if="step.mark === 'bad'" class="bad" name="circleAlert" :size="14" />
          <span v-else class="dot" :data-mark="step.mark" />
        </span>
        <div class="what">
          <span class="label">{{ step.label }}</span>
          <span class="sub">{{ step.sub }}</span>
        </div>
        <div class="how">
          <code class="command">{{ step.command }}</code>
          <pre v-if="step.answer" class="answer" :data-live="!!step.isLive">{{ step.answer }}</pre>
          <div v-if="step.mark === 'bad'" class="refusal">
            <pre class="refused">{{ step.refusal }}</pre>
            <Tooltip label="Adds these lines to the prompt">
              <Button class="send" size="sm" @click="send(step)">
                <Icon name="arrowUp" :size="12" />Send to Claude
              </Button>
            </Tooltip>
          </div>
        </div>
      </li>
    </ol>
    <p v-if="panel.note" class="note">{{ panel.note }}</p>
  </section>
</template>

<style scoped>
.panel {
  @apply flex max-h-1/2 flex-none flex-col gap-2.5 overflow-auto border-t border-t-line bg-surface px-3.5 pt-3 pb-3.5;
}

.top {
  @apply flex min-w-0 items-center gap-2;
}

.title {
  @apply flex-none ink-text-body-strong font-medium;
}

.title[data-bad="true"],
.bad {
  @apply flex-none text-danger;
}

.meta {
  @apply min-w-0 truncate ink-text-caption font-mono text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

.undo {
  @apply flex-none cursor-pointer rounded-full border border-line-strong bg-surface px-2.5 py-0.75 ink-text-caption font-medium text-ink;
}

.intro {
  @apply m-0 ink-text-body text-pretty text-ink;
}

.stand {
  @apply flex items-center gap-2.5 rounded-lg bg-surface-raised px-2.5 py-2;
}

.faces {
  @apply inline-flex flex-none items-center gap-1.5;
}

.stand-text {
  @apply min-w-0 flex-1 ink-text-body text-pretty text-ink;
}

.steps {
  @apply m-0 flex list-none flex-col gap-2 p-0;
}

.step {
  @apply grid items-start gap-x-2;
  grid-template-columns: 16px 168px minmax(0, 1fr);
}

.mark {
  @apply inline-flex h-4.5 w-4 items-center justify-center;
}

.dot {
  @apply block size-2.5 rounded-full border border-line-strong;
}

.dot[data-mark="skip"] {
  @apply border-dashed border-line;
}

.dot[data-mark="run"] {
  @apply animate-spin border-2 border-t-line-strong;
}

.what {
  @apply flex min-w-0 flex-col gap-px;
}

.label {
  @apply ink-text-body font-medium text-ink;
}

.step[data-mark="bad"] .label {
  @apply text-danger;
}

.step[data-mark="skip"] .label,
.step[data-mark="skip"] .command {
  @apply text-ink-secondary;
}

.sub {
  @apply ink-text-caption text-ink-secondary;
}

.how {
  @apply flex min-w-0 flex-col gap-1;
}

.command {
  @apply ink-text-caption font-mono wrap-break-word whitespace-pre-wrap text-ink;
}

.answer {
  @apply m-0 ink-text-caption font-mono wrap-break-word whitespace-pre-wrap text-ink-secondary;
}

.answer[data-live="true"] {
  @apply breathe text-ink-secondary;
}

.refusal {
  @apply relative min-h-6 rounded-lg bg-surface-raised py-1.5 pr-30 pl-2;
}

.refused {
  @apply m-0 ink-text-caption font-mono wrap-break-word whitespace-pre-wrap text-ink;
}

.send {
  @apply absolute top-1.25 right-1.5;
}

.note {
  @apply m-0 ink-text-caption text-ink-secondary;
}
</style>
