<script lang="ts" setup>
import { Tooltip } from "@cela/design";
const {
  icon,
  image,
  isNameProposed = false,
  name,
  token,
  tokenClash,
} = defineProps<{
  icon?: string;
  image?: string;
  isNameProposed?: boolean;
  name: string;
  token: string;
  tokenClash?: string;
}>();
const emit = defineEmits<{
  face: [face: { icon?: string; image?: string }];
  name: [name: string];
  token: [token: string];
}>();

const chrome = useChrome();
const tile = useTemplateRef<HTMLButtonElement>("tile");
const isOver = ref(false);
const picker = ref<HTMLElement>();
const flow = $projectFlow();
const canPick = ShellPicks.canPick();
const stale = computed(() => flow.staleTip("images"));

const letter = computed(() => name.slice(0, 1).toUpperCase());
const kind = computed({
  get: (): "emoji" | "image" => (image ? "image" : "emoji"),
  set: (next) => (next === "emoji" ? void openEmoji() : void chooseImage()),
});
const fileName = computed(() => image?.split("/").at(-1));

const openEmoji = (): void => {
  picker.value = tile.value ?? undefined;
};

const chooseImage = async (): Promise<void> => {
  if (!canPick) return chrome.toast(stale.value, "destructive");
  const picked = await ShellPicks.image();
  if (picked) emit("face", { image: picked });
};

const pickEmoji = (emoji: string): void => {
  picker.value = undefined;
  emit("face", { icon: emoji });
};

const drop = (event: DragEvent): void => {
  isOver.value = false;
  const [file] = event.dataTransfer?.files ?? [];
  if (!file) return;
  const image = ShellPicks.pathOf(file);
  if (image) emit("face", { image });
  else chrome.toast(stale.value, "destructive");
};
</script>

<template>
  <div class="form">
    <div class="side">
      <Tooltip :label="canPick ? 'Drop an image or an SVG here, or pick an emoji' : `Pick an emoji. ${stale}`">
        <button
          ref="tile"
          class="tile plain-button focusable"
          type="button"
          aria-label="The project's face"
          :data-filled="!!(image || icon)"
          :data-over="isOver"
          @click="openEmoji"
          @dragleave="isOver = false"
          @dragover.prevent="isOver = true"
          @drop.prevent.stop="drop"
        >
          <ProjectFace :icon="icon" :image="image" :letter="letter" size="lg" />
          <span v-if="isOver" class="hint">Drop to use it</span>
        </button>
      </Tooltip>
      <UiSegmented
        v-model="kind"
        :options="[
          { label: 'Emoji', value: 'emoji' },
          { label: 'Image or SVG', value: 'image', hint: canPick ? 'An image or an SVG from disk' : stale },
        ]"
      />
      <span v-if="fileName" class="file">{{ fileName }}</span>
    </div>
    <div class="fields">
      <label class="field">
        <span class="eye mono-meta">Name</span>
        <UiTextInput :model-value="name" @update:model-value="(value) => emit('name', value ?? '')">
          <template v-if="isNameProposed" #leading><span class="proposed">from the first folder</span></template>
        </UiTextInput>
      </label>
      <label class="field">
        <span class="eye mono-meta">Token</span>
        <UiTextInput
          :invalid="!!tokenClash"
          :model-value="token"
          @update:model-value="(value) => emit('token', value ?? '')"
        >
          <template #leading><span class="bracket">[</span></template>
        </UiTextInput>
        <UiFieldMessage v-if="tokenClash"
          >[{{ token }}] is taken by the project {{ tokenClash }}, so pick another.</UiFieldMessage
        >
        <span v-else class="note">The prefix of every conversation title.</span>
      </label>
      <p class="live">The tree on the left shows it as you type, at the size you will see every day.</p>
    </div>
    <LazyChannelEmojiPicker v-if="picker" :anchor="picker" @close="picker = undefined" @pick="pickEmoji" />
  </div>
</template>

<style scoped>
.form {
  @apply relative flex items-start gap-7;
}

.side {
  @apply flex flex-none flex-col items-center gap-2.5;
}

.tile {
  @apply rounded-3xl relative flex size-26 items-center justify-center overflow-hidden border-2 border-dashed border-line-strong bg-surface-raised transition-[scale,border-color] duration-instant ease-out;
}

.tile[data-filled="true"] {
  @apply border border-solid border-line;
}

.tile[data-over="true"] {
  @apply scale-104 border-2 border-solid border-line-strong bg-surface-raised;
}

.hint {
  @apply absolute inset-x-0 bottom-2 text-center ink-text-caption font-medium text-ink;
}

.file {
  @apply ink-text-meta text-ink-secondary;
}

.fields {
  @apply flex min-w-0 flex-1 flex-col gap-3.5;
}

.field {
  @apply flex flex-col gap-1.5;
}

.eye {
  @apply text-ink-tertiary;
}

.proposed {
  @apply order-last flex-none ink-text-caption font-medium text-ink-tertiary;
}

.bracket {
  @apply ink-text-meta text-ink-tertiary;
}

.note {
  @apply ink-text-caption text-ink-secondary;
}

.live {
  @apply m-0 ink-text-caption text-ink-secondary;
}

@media (max-width: 1099px) {
  .form {
    @apply flex-col;
  }
}
</style>
