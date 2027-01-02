<script lang="ts" setup>
import type { ChatMedia } from "~/components/conversation/media.vue";

const {
  conversation: own,
  isAttached = false,
  paths,
} = defineProps<{ conversation?: string; isAttached?: boolean; paths: string }>();

const emit = defineEmits<{ hold: [isHolding: boolean] }>();

const PACKS_FROM = 3;

const sidecar = $sidecar();
const provided = inject(ProseKeys.files, undefined);
const conversation = computed(() => own ?? provided);
const folder = computed(() => sidecar.sessionOf(conversation.value)?.folder);
const { run: readStat } = useAction(api.file.stat);
const sizes = ref<Map<string, number>>();

const named = computed(() =>
  paths.split("\n").flatMap((path) => {
    const kind = FileKind.of(path);
    if (kind !== "image" && kind !== "video" && kind !== "audio") return [];
    const saved = UploadedFiles.srcOf(path);
    if (saved) return [{ path, kind, absolute: path, src: saved, isSaved: true }];
    const absolute = path.startsWith("/") ? path : folder.value && `${folder.value}/${path.replace(/^\.\//, "")}`;
    if (!conversation.value || !absolute || path.startsWith("~")) return [];
    return [
      {
        path,
        kind,
        absolute,
        src: Preview.srcOf({ conversation: conversation.value, path: absolute }),
        isSaved: false,
      },
    ];
  }),
);

const items = computed(() =>
  named.value.flatMap((one): ChatMedia[] => {
    const size = sizes.value?.get(one.absolute);
    const media = { path: one.path, kind: one.kind, src: one.src, ...filled({ size }) };
    return size || one.isSaved ? [media] : [];
  }),
);
const pictures = computed(() => items.value.filter((one) => one.kind !== "audio"));
const sounds = computed(() => items.value.filter((one) => one.kind === "audio"));
const gone = computed(() =>
  isAttached && sizes.value ? named.value.filter((one) => !one.isSaved && !sizes.value?.has(one.absolute)) : [],
);
const isPacked = computed(() => items.value.length >= PACKS_FROM);
const isHolding = computed(() => !!items.value.length || !!gone.value.length);
watch(isHolding, (is) => emit("hold", is), { immediate: true });

watch(
  named,
  async (list) => {
    const at = conversation.value;
    if (!at) return;
    const stats = await Promise.all(
      list.map((one) => (one.isSaved ? undefined : readStat(at, one.absolute).catch(() => undefined))),
    );
    sizes.value = new Map(stats.flatMap((one) => (one?.size ? [[one.path, one.size] as const] : [])));
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="isHolding" class="media-set">
    <MarkdownMediaGrid v-if="isPacked && pictures.length > 1" :pictures="pictures" />
    <div v-else-if="pictures.length" class="pictures">
      <ConversationMedia v-for="one in pictures" :key="one.path" :media="one" />
    </div>
    <MarkdownMediaSounds v-if="isPacked && sounds.length" :sounds="sounds" />
    <template v-else>
      <ConversationMedia v-for="one in sounds" :key="one.path" :media="one" />
    </template>
    <p v-for="one in gone" :key="one.path" class="gone">{{ FileKind.nameOf(one.path) }} was moved or deleted</p>
  </div>
</template>

<style scoped>
.media-set {
  @apply flex flex-col gap-2.5;
}

.pictures {
  @apply flex flex-col items-start gap-2.5;
}

.gone {
  @apply m-0 ink-text-small wrap-anywhere text-ink-secondary;
}
</style>
