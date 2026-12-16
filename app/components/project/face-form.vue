<script lang="ts" setup>
import { ErrorLine, Tabs, TextField, Tooltip } from "@cela/design";

const {
  icon,
  image,
  isNameProposed = false,
  name,
  tint,
  token,
  tokenClash,
} = defineProps<{
  icon?: string;
  image?: string;
  isNameProposed?: boolean;
  name: string;
  /** The hue the tree gives a project that exists, so the face reads the same here. */
  tint?: string;
  token: string;
  tokenClash?: string;
}>();
const emit = defineEmits<{
  face: [face: { icon?: string; image?: string }];
  name: [name: string];
  token: [token: string];
}>();

const iconPop = useTemplateRef<{ open: () => void }>("iconPop");
const isOver = ref(false);
const isRefused = ref(false);
const flow = $projectFlow();
const canPick = ShellPicks.canPick();
const stale = computed(() => flow.staleTip("images"));

const kind = computed({
  get: (): string => (image ? "image" : "icon"),
  set: (next: string) => (next === "icon" ? iconPop.value?.open() : void chooseImage()),
});
// An emoji stored before Ink icons draws the name's default, so the pick marks From its name for it.
const picked = computed(() => (icon && NameIcon.names().some((one) => one === icon) ? icon : undefined));
const fileName = computed(() => image?.split("/").at(-1));

const chooseImage = async (): Promise<void> => {
  isRefused.value = !canPick;
  if (!canPick) return;
  const picked = await ShellPicks.image();
  if (picked) emit("face", { image: picked });
};

const pickIcon = (next: string): void => {
  emit("face", { icon: next || undefined });
};

const drop = (event: DragEvent): void => {
  isOver.value = false;
  const [file] = event.dataTransfer?.files ?? [];
  if (!file) return;
  const image = ShellPicks.pathOf(file);
  isRefused.value = !image;
  if (image) emit("face", { image });
};
</script>

<template>
  <div class="form">
    <div class="side">
      <Popover ref="iconPop" align="start" width="w-60">
        <template #trigger>
          <Tooltip :label="canPick ? 'Drop an image or an SVG here, or pick an icon' : `Pick an icon. ${stale}`">
            <button
              class="tile plain-button focusable"
              type="button"
              aria-label="The project's face"
              :data-filled="!!(image || icon)"
              :data-over="isOver"
              @dragleave="isOver = false"
              @dragover.prevent="isOver = true"
              @drop.prevent.stop="drop"
            >
              <ProjectFace :icon="icon" :image="image" :name="name" size="lg" :tint="tint" />
              <span v-if="isOver" class="hint">Drop to use it</span>
            </button>
          </Tooltip>
        </template>
        <template #default="{ close }">
          <ProjectIconPick :icon="picked" @pick="(pickIcon($event), close())" />
        </template>
      </Popover>
      <Tabs
        v-model="kind"
        label="What the face is"
        :tabs="[
          { id: 'icon', label: 'Icon' },
          { id: 'image', label: 'Image or SVG' },
        ]"
      />
      <span v-if="fileName" class="file">{{ fileName }}</span>
      <ErrorLine v-if="isRefused" class="refused" :text="stale" />
    </div>
    <div class="fields">
      <TextField
        :hint="isNameProposed ? 'From the first folder' : undefined"
        label="Name"
        :model-value="name"
        @update:model-value="(value) => emit('name', value ?? '')"
      />
      <TextField
        :error="tokenClash ? `[${token}] is taken by the project ${tokenClash}, so pick another.` : undefined"
        hint="The prefix of every conversation title."
        label="Token"
        mono
        :model-value="token"
        @update:model-value="(value) => emit('token', value ?? '')"
      />
      <p class="live">The tree on the left shows it as you type, at the size you will see every day.</p>
    </div>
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
  @apply relative flex size-26 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line-strong bg-surface-raised transition-[scale,border-color] duration-instant ease-out;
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

.refused {
  @apply w-40;
}

.fields {
  @apply flex min-w-0 flex-1 flex-col gap-3.5;
}

.field {
  @apply flex flex-col gap-1.5;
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
