<script lang="ts">
import { Icon, type IconName, Tag } from "@cela/design";
import type { FileContent, FileStat } from "~~/shared/types/file";
import { TicketSource } from "~~/shared/utils/ticket/source";

const sizes = new Map<string, number | false>();
</script>

<script lang="ts" setup>
const { path } = defineProps<{ path: string }>();

const EXCERPT_LINES = 10;
const ICONS: Partial<Record<string, IconName>> = { audio: "fileAudio", image: "fileImage", video: "fileVideo" };

const conversation = inject(ProseKeys.conversation, undefined);
const sc = useSidecar();
const links = useLinks();
const fileMenu = $fileMenu();
const isFile = ref(false);
const size = ref(0);
const excerpt = ref("");
const hasRead = ref(false);
const isPeeking = ref(false);

const cwd = computed(() => sc.sessions.value.find((one) => one.key === conversation)?.cwd);
const absolute = computed(() => FileRefs.absolute({ path, cwd: cwd.value }));
const kind = computed(() => FileKind.of(path));
const icon = computed((): IconName => (kind.value && ICONS[kind.value]) || "fileText");
const name = computed(() => basename(path));
const folder = computed(() =>
  absolute.value ? homePath(absolute.value.slice(0, absolute.value.lastIndexOf("/"))) : "",
);
const src = computed(() =>
  conversation && absolute.value ? Preview.srcOf({ conversation, path: absolute.value }) : undefined,
);
const isText = computed(() => !kind.value || kind.value === "markdown");

const routeOf = (route: string): string => `/api/sessions/${encodeURIComponent(conversation ?? "")}/files/${route}`;

const statOf = async (found: string): Promise<number | false> => {
  const stat = await $fetch<FileStat>(routeOf("stat"), { query: { path: found } }).catch(() => undefined);
  return stat && "size" in stat ? (stat.size ?? 0) : false;
};

watch(
  absolute,
  async (found) => {
    if (!conversation || !found) return;
    const key = `${conversation}\n${found}`;
    if (!sizes.has(key)) sizes.set(key, await statOf(found));
    const got = sizes.get(key);
    isFile.value = typeof got === "number";
    size.value = typeof got === "number" ? got : 0;
  },
  { immediate: true },
);

const read = async (): Promise<void> => {
  if (!absolute.value || !isText.value || hasRead.value) return;
  hasRead.value = true;
  const got = await $fetch<FileContent>(routeOf("content"), { query: { path: absolute.value } }).catch(() => undefined);
  const text = got && "text" in got ? got.text : "";
  const words = kind.value === "markdown" ? TicketSource.split(text).body.trimStart() : text;
  excerpt.value = words.split("\n").slice(0, EXCERPT_LINES).join("\n");
};

watch(isPeeking, (now) => {
  if (now) void read();
});

const open = (): void => {
  isPeeking.value = false;
  if (absolute.value) void links.open(absolute.value);
};

const menuFor = (event: MouseEvent): void => {
  isPeeking.value = false;
  if (absolute.value) fileMenu.openFor(event, absolute.value);
};
</script>

<template>
  <Popover v-if="isFile" v-model:open="isPeeking" align="start" hover placement="top" width="w-80">
    <template #trigger>
      <Tag kind="file" @click="open" @contextmenu.prevent="menuFor">{{ name }}</Tag>
    </template>
    <img v-if="kind === 'image'" alt="" class="shot" :src="src" />
    <pre v-else-if="excerpt" class="excerpt">{{ excerpt }}</pre>
    <span class="head">
      <Icon class="icon" :name="icon" :size="12" />
      <span class="words">
        <span class="title">{{ name }}</span>
        <span class="where mono-meta">{{ folder }}</span>
      </span>
      <span class="meta mono-meta">{{ sizeLabel(size) }}</span>
    </span>
  </Popover>
  <span v-else><slot /></span>
</template>

<style scoped>
.icon {
  @apply flex-none text-ink-secondary;
}

.shot {
  @apply max-h-48 w-full border-b border-b-line bg-canvas object-contain;
}

.excerpt {
  @apply m-0 max-h-40 overflow-hidden border-b border-b-line bg-surface-raised px-3 py-2 ink-text-meta font-mono whitespace-pre text-ink-secondary;
}

.head {
  @apply flex min-w-0 items-center gap-2.5 px-3 py-2.5;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.title {
  @apply truncate ink-text-caption font-medium text-ink;
}

.where {
  @apply truncate text-ink-secondary normal-case;
}

.meta {
  @apply flex-none text-ink-secondary;
}
</style>
