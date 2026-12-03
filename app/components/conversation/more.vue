<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { LiveSession } from "~~/shared/types/session";
import type { RunningRow } from "~~/shared/types/turn";

const { session } = defineProps<{ session: LiveSession }>();

const LABEL = "Files, history, branch, cost and context";
const FACE_NAMES: Record<Face, string> = { artifacts: "Artifacts", files: "Files", history: "History", review: "Review" };

const chrome = useChrome();
const dock = $dock();
const turn = $turn();
const usage = $usage();
const presence = $presence();
const busy = $busy();
const forms = $commandForms();
const conversationMenu = $conversationMenu();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const stopping = ref<string>();

const faces = computed(() => chrome.view.faces.value.filter((face) => face !== "artifacts"));
const repo = computed(() => session.cwd.split("/").findLast(Boolean));
const isBusy = computed(() => !presence.isOffline && !!busy.keys[session.key]?.doing);

const close = (): void => popover.value?.close();

const openFace = (face: Face): void => {
  close();
  chrome.view.toggle(face);
};

const openRequest = (): void => {
  if (turn.state.request) window.open(turn.state.request.url, "_blank", "noopener");
};

const openRun = async ({ id }: RunningRow): Promise<void> => {
  close();
  await dock.openAgentShell(session.key, id).catch(() => chrome.toast("Its output did not open in Run", "destructive"));
};

const stop = async ({ id }: RunningRow): Promise<void> => {
  stopping.value = id;
  const deny = await turn.stop(id);
  stopping.value = undefined;
  if (deny) chrome.toast(deny, "destructive");
};

const openMenu = (event: MouseEvent): void => {
  close();
  conversationMenu.openFor(event, { key: session.key, title: session.name ?? "" });
};

watchEffect(() => {
  if (!popover.value || forms.contextAsked !== session.key) return;
  forms.contextAsked = undefined;
  popover.value.open();
});
</script>

<template>
  <Popover ref="popover" :estimated-height="520" placement="bottom" width="w-80">
    <template #trigger>
      <Tooltip :label="LABEL">
        <IconButton icon="more" :label="LABEL" size="sm" />
      </Tooltip>
    </template>
    <div class="more" role="dialog" :aria-label="LABEL">
      <div v-if="faces.length" class="group">
        <button
          v-for="face in faces"
          :key="face"
          class="ink-menu__item"
          :aria-current="chrome.view.current.value === face"
          type="button"
          @click="openFace(face)"
        >
          <span class="ink-menu__label">{{ FACE_NAMES[face] }}</span>
        </button>
      </div>
      <div class="facts">
        <button v-if="turn.state.request" class="fact plain-button focusable" type="button" @click="openRequest">
          <Icon class="mark" name="gitBranch" :size="14" />
          <span class="value">{{ repo }}</span>
          <span class="detail">{{ turn.state.branch }} · {{ turn.state.request.label }}</span>
        </button>
        <span v-else-if="repo" class="fact">
          <Icon class="mark" name="gitBranch" :size="14" />
          <span class="value">{{ repo }}</span>
          <span v-if="turn.state.branch" class="detail">{{ turn.state.branch }}</span>
        </span>
        <span v-if="turn.state.usd" class="fact">
          <span class="value">Cost so far</span>
          <span class="detail">{{ TurnFigures.money(turn.state.usd) }}</span>
        </span>
      </div>
      <div v-if="turn.running.length" class="group">
        <span class="ink-label heading">In the background</span>
        <div v-for="row in turn.running" :key="row.id" class="run">
          <button
            v-if="row.kind === 'shell'"
            class="words plain-button focusable"
            type="button"
            @click="openRun(row)"
          >
            <span class="name" :data-kind="row.kind">{{ row.name }}</span>
            <span class="detail">{{ TurnFigures.rowMeta(row, turn.now) }}</span>
          </button>
          <span v-else class="words">
            <span class="name" :data-kind="row.kind">{{ row.name }}</span>
            <span class="detail">{{ TurnFigures.rowMeta(row, turn.now) }}</span>
          </span>
          <Tooltip :label="row.canStop ? `Stops this ${row.kind}` : 'Stop its workflow from /workflows'">
            <Button :disabled="!row.canStop || stopping === row.id" size="sm" @click="stop(row)">Stop</Button>
          </Tooltip>
        </div>
      </div>
      <div v-if="usage.front" class="group">
        <ConversationOffline v-if="presence.isOffline" reason="Offline, so its context can't be read" />
        <ConversationContextPanel v-else :is-busy="isBusy" @done="close" />
      </div>
      <div class="group">
        <button class="ink-menu__item" type="button" @click="openMenu">
          <span class="ink-menu__label">Rename, stop and more</span>
        </button>
      </div>
    </div>
  </Popover>
</template>

<style scoped>
.more {
  @apply flex max-h-[min(640px,80vh)] flex-col overflow-y-auto;
}

.group {
  @apply flex flex-col border-t border-line p-1 first:border-t-0;
}

.ink-menu__item[aria-current="true"] {
  @apply bg-line;
}

.facts {
  @apply flex flex-col gap-1 border-t border-line px-3 py-2.5 first:border-t-0 empty:hidden;
}

.fact {
  @apply flex min-w-0 items-center gap-2 border-0 bg-transparent p-0 text-left ink-text-caption text-ink;
}

button.fact:hover .value {
  @apply underline;
}

.mark {
  @apply flex-none text-ink-tertiary;
}

.value {
  @apply flex-none font-medium;
}

.detail {
  @apply min-w-0 truncate ink-text-meta text-ink-tertiary tabular-nums;
}

.heading {
  @apply px-2 pt-2 pb-1 text-ink-tertiary;
}

.run {
  @apply flex min-h-10 items-center gap-2.5 rounded-sm px-2 py-1;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-px border-0 bg-transparent p-0 text-left;
}

.name {
  @apply truncate ink-text-small font-medium text-ink;
}

.name[data-kind="shell"] {
  @apply ink-text-meta font-medium;
}
</style>
