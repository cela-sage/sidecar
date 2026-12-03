<script lang="ts" setup>
import { ArrowUp, Paperclip, Plus, X } from "@lucide/vue";
import type { ComposerPieceItem } from "~/components/composer/input.vue";
import type { DoorContext } from "~/stores/door";
import type { Typed } from "~/utils/mentions";
import type { OrgConversation } from "~/utils/org";

defineProps<{ candidates: OrgConversation[]; context?: DoorContext; sending?: DoorContext }>();
const keepsContext = defineModel<boolean>("keepsContext", { default: false });
defineEmits<{ escape: []; fill: []; send: [] }>();

const door = $door();
const prompt = $prompt();
const field = useTemplateRef<{ edit: (change: (from: Typed) => Typed) => void; focus: () => void }>("field");

const placeholder = computed(() =>
  door.thread.length
    ? "Ask the assistant something else, or @ someone…"
    : "Ask the assistant, or @ someone in the tree…",
);

const commands = computed(() => prompt.commandsOf(door.key));

const aboutOf = ({ kind }: DoorContext): string => (kind === "task" ? "this channel" : "this conversation");

const pieces = computed<ComposerPieceItem[]>(() =>
  door.attached
    .filter((one) => one.preview && Attachments.of(door.draft, [one]).length)
    .map((one) => ({ id: one.path, icon: Paperclip, label: one.name, preview: one.preview })),
);

const unpiece = (path: string): void => {
  const file = door.attached.find((one) => one.path === path);
  if (file) door.draft = Attachments.drop(door.draft, file);
};

const attachAll = async (files: File[]): Promise<void> => {
  for (const file of files) {
    const got = await door.attach(file);
    if (got) field.value?.edit((from) => Attachments.insert(from, got.name));
  }
};

defineExpose({ focus: (): void => field.value?.focus() });
</script>

<template>
  <footer class="foot">
    <span
      v-if="sending"
      class="context"
      :data-tip="`${sending.title}. Goes with your message. Remove it to ask without it`"
    >
      <span class="about mono-meta">about</span>
      <span class="context-name">{{ aboutOf(sending) }}</span>
      <button class="remove plain-button focusable" aria-label="Remove" type="button" @click="keepsContext = false">
        <UiIcon :icon="X" size="xs" />
      </button>
    </span>
    <button
      v-else-if="context"
      class="context plain-button focusable"
      data-region="door-context"
      data-suggested="true"
      :data-tip="`${context.title}. Suggested from the screen you are on. Add it to send it with your message`"
      type="button"
      @click="keepsContext = true"
    >
      <UiIcon class="add" :icon="Plus" size="xs" />
      <span class="about mono-meta">about</span>
      <span class="context-name">{{ aboutOf(context) }}</span>
    </button>
    <div class="compose">
      <ComposerInput
        ref="field"
        v-model="door.draft"
        :attached="door.attached"
        :candidates="candidates"
        class="entry"
        :commands="commands"
        fill-on-tab
        label="Ask the assistant"
        :pieces="pieces"
        :placeholder="placeholder"
        @escape="$emit('escape')"
        @files="attachAll"
        @fill="$emit('fill')"
        @remove="unpiece"
        @send="$emit('send')"
      />
      <button
        class="send plain-button focusable"
        aria-label="Send"
        data-tip="Send · {enter}"
        type="button"
        :disabled="!door.draft.trim()"
        @click="$emit('send')"
      >
        <UiIcon :icon="ArrowUp" size="sm" />
      </button>
    </div>
  </footer>
</template>

<style scoped>
.foot {
  @apply flex flex-none flex-col gap-1.5 border-t border-t-line py-2 pr-2 pl-3;
}

.context {
  @apply inline-flex h-6 max-w-full items-center gap-1.5 self-start rounded-full border border-line bg-surface-raised pr-1.5 pl-2.25 ink-text-caption font-medium;
}

.context[data-suggested="true"] {
  @apply border-dashed border-line-strong bg-transparent pr-2.25 pl-1.75 text-ink-secondary transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .context[data-suggested="true"]:hover {
    @apply bg-surface-raised text-ink;
  }
}

.add {
  @apply flex-none;
}

.about {
  @apply flex-none text-ink-tertiary normal-case;
}

.context-name {
  @apply min-w-0 truncate;
}

.remove {
  @apply inline-flex flex-none border-0 bg-transparent p-0 text-ink-secondary;
}

.compose {
  @apply flex items-end gap-2;
}

.entry {
  @apply relative flex-1 py-1.25;
}

.send {
  @apply inline-flex size-7.5 flex-none items-center justify-center rounded-full border-0 bg-ink text-canvas transition-opacity duration-quick ease-out;
}

.send:disabled {
  @apply opacity-35;
}
</style>
