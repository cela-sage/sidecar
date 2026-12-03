<script lang="ts" setup>
import { Button, IconButton, Tooltip } from "@cela/design";

const FACES: { face: Face; label: string }[] = [
  { face: "files", label: "Files" },
  { face: "review", label: "Review" },
  { face: "history", label: "History" },
];

const sc = useSidecar();
const chrome = useChrome();
const presence = $presence();
const claude = $claude();
const desk = $desk();
const ticket = $ticket();
const task = $task();
const follow = $follow();
const look = useTheme();
const shown = computed(() => claude.state.output.slice(-8));
const popover = useTemplateRef<{ close: () => void }>("popover");
const online = ref<number>();
const isAsking = ref(false);

const opened = async (): Promise<void> => {
  isAsking.value = false;
  online.value = await presence.agentsOnline();
};

const pick = (run: () => void): void => {
  popover.value?.close();
  run();
};

const openFace = (face: Face): void => {
  const key = sc.sessionKey.value;
  if (!key) return;
  if (chrome.view.current.value === face) return chrome.view.close();
  ticket.close();
  task.close();
  follow.show({ face, key });
};

const stop = (): void => {
  popover.value?.close();
  void presence.stopAll();
};
</script>

<template>
  <Popover ref="popover" :estimated-height="520" placement="top" width="w-72">
    <template #trigger>
      <Tooltip label="More" side="top">
        <IconButton aria-haspopup="menu" data-region="org-more" icon="more" label="More" size="sm" @click="opened" />
      </Tooltip>
    </template>
    <div v-if="isAsking" class="confirm" role="alertdialog" aria-label="Stop all agents?">
      <span class="title">Stop {{ plural(online ?? 0, "agent") }}?</span>
      <span class="about">{{ Quit.REACH }}</span>
      <span class="actions">
        <Button size="sm" variant="ghost" @click="popover?.close()">Cancel</Button>
        <Button size="sm" variant="danger" @click="stop">Stop all</Button>
      </span>
    </div>
    <div v-else class="menu" role="menu" aria-label="More">
      <button
        class="ink-menu__item"
        data-region="org-new-task"
        role="menuitem"
        type="button"
        @click="pick(() => (desk.isNaming = true))"
      >
        New workstream<kbd class="ink-kbd">N</kbd>
      </button>
      <button
        class="ink-menu__item"
        data-region="theme-toggle"
        role="menuitem"
        type="button"
        @click="pick(look.toggle)"
      >
        {{ look.theme.value === "dark" ? "Light theme" : "Dark theme" }}
      </button>
      <hr class="ink-menu__sep" />
      <button
        v-for="one in FACES"
        :key="one.face"
        class="ink-menu__item"
        role="menuitemcheckbox"
        type="button"
        :aria-checked="chrome.view.current.value === one.face"
        :disabled="!sc.sessionKey.value"
        @click="pick(() => openFace(one.face))"
      >
        {{ one.label }}
      </button>
      <hr class="ink-menu__sep" />
      <ChromeDetailRows />
      <hr class="ink-menu__sep" />
      <Tooltip v-if="claude.pending" :label="`${claude.state.installed?.version} to ${claude.pending}`" side="top">
        <button
          class="ink-menu__item"
          role="menuitem"
          type="button"
          :disabled="claude.state.isUpdating"
          @click="claude.update()"
        >
          {{ claude.state.isUpdating ? "Updating Claude Code" : "Update Claude Code" }}
        </button>
      </Tooltip>
      <button v-else class="ink-menu__item" role="menuitem" type="button" @click="claude.check()">
        Check for a Claude Code update
      </button>
      <p v-if="claude.state.installed" class="version">
        Claude Code {{ claude.state.installed.version }}
        <template v-if="claude.installedOn">, installed {{ claude.installedOn }}</template>
      </p>
      <pre v-if="shown.length" class="output" aria-live="polite">{{ shown.join("\n") }}</pre>
      <hr class="ink-menu__sep" />
      <Tooltip label="No agent is online" side="top" :open="online === 0 ? undefined : false">
        <button
          class="ink-menu__item ink-menu__item--danger"
          role="menuitem"
          type="button"
          :disabled="!online"
          @click="isAsking = true"
        >
          Stop all agents
        </button>
      </Tooltip>
    </div>
  </Popover>
</template>

<style scoped>
.menu {
  @apply flex flex-col p-1;
}

.menu :deep(.ink-tip) {
  @apply flex;
}

.ink-menu__item .ink-kbd {
  @apply ml-auto;
}

.version {
  @apply px-2 pb-1 ink-text-caption text-ink-tertiary;
}

.output {
  @apply mx-1 max-h-40 overflow-auto rounded-sm bg-surface px-2 py-1.5 ink-text-meta whitespace-pre-wrap text-ink-secondary;
}

.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.title {
  @apply ink-text-body-strong;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}
</style>
