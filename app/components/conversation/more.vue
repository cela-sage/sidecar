<script lang="ts" setup>
import {
  Button,
  ErrorLine,
  Icon,
  IconButton,
  MenuBack,
  MenuItem,
  MenuLabel,
  MenuList,
  MenuSeparator,
  Tooltip,
} from "@cela/design";
import { useConversationActions, type ConversationAction } from "~/composables/conversation/actions";
import { useContextFill } from "~/composables/conversation/context";
import type { LiveSession } from "~~/shared/types/session";
import type { RunningRow } from "~~/shared/types/turn";

const { session } = defineProps<{ session: LiveSession }>();

type View = "context" | "rename" | "root";

const LABEL = "Branch, cost, context and more";
const OFFLINE = "Offline, so its context can't be read";

const chrome = useChrome();
const dock = $dock();
const turn = $turn();
const usage = $usage();
const presence = $presence();
const busy = $busy();
const forms = $commandForms();
const fill = useContextFill();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const isOpen = ref(false);
const view = ref<View>("root");
const stopping = ref<string>();
const stopFailed = ref<Partial<Record<string, string>>>({});

const target = computed(() => ({ key: session.key, title: session.name ?? "" }));
const actions = useConversationActions(
  () => target.value,
  () => (view.value = "rename"),
);
// The conversation is already open, and its head holds Resume.
const groups = computed(() =>
  actions.groups.value
    .map((group) => group.filter((one) => one.id !== "open" && one.id !== "resume"))
    .filter((group) => group.length),
);
const repo = computed(() => session.cwd.split("/").findLast(Boolean));
const isBusy = computed(() => !presence.isOffline && !!busy.keys[session.key]?.doing);
const percent = computed(() => `${fill.value?.percent ?? 0}%`);

watch(isOpen, (open) => {
  if (!open) view.value = "root";
});

const close = (): void => popover.value?.close();

const act = (action: ConversationAction): void => {
  if (action.id !== "rename") close();
  void action.run();
};

const rename = (title: string): void => {
  close();
  actions.rename(title);
};

const openRequest = (): void => {
  if (turn.state.request) window.open(turn.state.request.url, "_blank", "noopener");
};

const openRun = async ({ id }: RunningRow): Promise<void> => {
  close();
  const failed = await dock.openAgentShell(session.key, id).catch(() => "Its output did not open in Run.");
  if (failed) chrome.toast(failed, "destructive");
};

// The menu stays open while a row stops, so a refusal stays under that row until Stop is pressed again.
const stop = async ({ id }: RunningRow): Promise<void> => {
  stopFailed.value = { ...stopFailed.value, [id]: undefined };
  stopping.value = id;
  const deny = await turn.stop(id);
  stopping.value = undefined;
  if (deny) stopFailed.value = { ...stopFailed.value, [id]: withNextStep(deny, "Press Stop again in a moment.") };
};

watchEffect(() => {
  if (!popover.value || forms.contextAsked !== session.key) return;
  forms.contextAsked = undefined;
  view.value = presence.isOffline ? "root" : "context";
  popover.value.open();
});
</script>

<template>
  <Popover ref="popover" v-model:open="isOpen" align="end" placement="bottom" width="w-80">
    <template #trigger>
      <Tooltip :label="LABEL">
        <IconButton icon="more" :label="LABEL" size="sm" />
      </Tooltip>
    </template>
    <MenuList v-if="view === 'rename'" label="Rename the conversation">
      <OrgDraft
        action="Rename"
        :initial="target.title"
        label="Rename the conversation"
        placeholder="The conversation's new title"
        tip="Rename, keeping its key · {enter}"
        @cancel="view = 'root'"
        @name="rename"
      />
    </MenuList>
    <MenuList v-else-if="view === 'context'" class="menu" label="Context">
      <MenuBack @back="view = 'root'" />
      <ConversationContextPanel :is-busy="isBusy" @done="close" />
    </MenuList>
    <MenuList v-else class="menu" :label="LABEL">
      <div v-if="repo || turn.state.usd" class="facts">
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
      <template v-if="usage.front">
        <MenuSeparator />
        <Tooltip :label="OFFLINE" :open="presence.isOffline ? undefined : false" side="right">
          <MenuItem :disabled="presence.isOffline" opens @click="view = 'context'">
            Context
            <template v-if="!presence.isOffline" #end
              ><span class="value">{{ percent }}</span></template
            >
          </MenuItem>
        </Tooltip>
      </template>
      <template v-if="turn.running.length">
        <MenuSeparator />
        <MenuLabel>In the background</MenuLabel>
        <div v-for="row in turn.running" :key="row.id" class="run">
          <button v-if="row.kind === 'shell'" class="words plain-button focusable" type="button" @click="openRun(row)">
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
          <ErrorLine v-if="stopFailed[row.id]" class="stop-failed" :text="stopFailed[row.id] ?? ''" />
        </div>
      </template>
      <template v-for="group in groups" :key="group[0]?.id">
        <MenuSeparator />
        <MenuItem
          v-for="action in group"
          :key="action.id"
          :danger="action.danger"
          :disabled="action.disabled"
          @click="act(action)"
        >
          {{ action.label }}
        </MenuItem>
      </template>
    </MenuList>
  </Popover>
</template>

<style scoped>
.menu {
  @apply max-h-[min(640px,80vh)] overflow-y-auto;
}

.facts {
  @apply flex flex-col gap-1 px-2 py-1.5;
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
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}

.value {
  @apply flex-none font-medium;
}

.detail {
  @apply min-w-0 truncate ink-text-meta text-ink-tertiary tabular-nums;
}

.run {
  @apply flex min-h-10 flex-wrap items-center gap-x-2.5 rounded-sm px-2 py-1;
}

.stop-failed {
  @apply basis-full;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-px border-0 bg-transparent p-0 text-left;
}

.name {
  @apply truncate ink-text-small-strong text-ink;
}

.name[data-kind="shell"] {
  @apply ink-text-meta-strong;
}
</style>
