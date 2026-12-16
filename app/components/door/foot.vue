<script lang="ts" setup>
import { ErrorLine, Icon, IconButton, Tooltip } from "@cela/design";
import type { ComposerPieceItem } from "~/components/composer/input.vue";
import type { DoorContext } from "~/types/door";
import type { Typed } from "~/utils/mentions";
import type { OrgConversation } from "~/utils/org";

defineProps<{ candidates: OrgConversation[]; context?: DoorContext; sending?: DoorContext }>();
const keepsContext = defineModel<boolean>("keepsContext", { default: false });
defineEmits<{ escape: []; fill: []; send: [] }>();

const door = $door();
const prompt = $prompt();
const field = useTemplateRef<{ edit: (change: (from: Typed) => Typed) => void; focus: () => void }>("field");

const placeholder = "Hand something over, or ask";

const commands = computed(() => prompt.commandsOf(door.key));

const aboutOf = ({ kind }: DoorContext): string => (kind === "task" ? "this channel" : "this conversation");

const pieces = computed<ComposerPieceItem[]>(() =>
  door.attached
    .filter((one) => one.preview && Attachments.of(door.draft, [one]).length)
    .map((one) => ({ id: one.path, icon: "paperclip", label: one.name, preview: one.preview })),
);

const unpiece = (path: string): void => {
  const file = door.attached.find((one) => one.path === path);
  if (file) door.draft = Attachments.drop(door.draft, file);
};

// A file that did not attach says so under the composer, until the next file is attached.
const failure = ref<string>();

const attachAll = async (files: File[]): Promise<void> => {
  failure.value = undefined;
  for (const file of files) {
    const got = await door.attach(file);
    if (typeof got === "string") failure.value = got;
    else field.value?.edit((from) => Attachments.insert(from, got.name));
  }
};

defineExpose({ focus: (): void => field.value?.focus() });
</script>

<template>
  <footer class="foot">
    <Tooltip v-if="sending" :label="`${sending.title} goes with your message`">
      <span class="context">
        <span class="about">about</span>
        <span class="context-name">{{ aboutOf(sending) }}</span>
        <Tooltip label="Ask without it"
          ><IconButton icon="x" label="Ask without it" size="sm" @click="keepsContext = false"
        /></Tooltip>
      </span>
    </Tooltip>
    <Tooltip v-else-if="context" :label="`${context.title}, from the screen you are on`">
      <button
        class="context plain-button focusable"
        data-region="door-context"
        data-suggested="true"
        type="button"
        @click="keepsContext = true"
      >
        <Icon name="plus" :size="12" />
        <span class="about">about</span>
        <span class="context-name">{{ aboutOf(context) }}</span>
      </button>
    </Tooltip>
    <div class="ink-composer compose">
      <ComposerPlus @files="attachAll" />
      <ComposerInput
        ref="field"
        v-model="door.draft"
        :attached="door.attached"
        :candidates="candidates"
        class="entry"
        :commands="commands"
        fill-on-tab
        label="Hand something over, or ask"
        :pieces="pieces"
        :placeholder="placeholder"
        @escape="$emit('escape')"
        @files="attachAll"
        @fill="$emit('fill')"
        @remove="unpiece"
        @send="$emit('send')"
      />
      <button
        class="ink-composer__send"
        aria-label="Send"
        type="button"
        :disabled="!door.draft.trim()"
        @click="$emit('send')"
      >
        <Icon name="arrowUp" />
      </button>
    </div>
    <ErrorLine v-if="failure" :text="failure" />
  </footer>
</template>

<style scoped>
.foot {
  @apply flex flex-none flex-col gap-1.5 px-3.5 pt-1 pb-3.5;
}

.context {
  @apply inline-flex h-6 max-w-full items-center gap-1.5 self-start rounded-full border-0 bg-surface-raised pr-1 pl-2.5 ink-text-caption;
}

.context[data-suggested="true"] {
  @apply bg-transparent pr-2.5 pl-2 text-ink-secondary transition-colors duration-quick ease-out hover:bg-surface-raised hover:text-ink;
}

.about {
  @apply flex-none text-ink-tertiary;
}

.context-name {
  @apply min-w-0 truncate;
}

.compose {
  @apply min-h-12 items-center;
}

.entry {
  @apply min-w-0 flex-1;
}
</style>
