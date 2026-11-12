<script lang="ts" setup>
import type { FileStat } from "~~/shared/types/files";
import type { ChatMedia } from "~/components/conversation/media.vue";

const { conversation: own, paths } = defineProps<{ conversation?: string; paths: string }>();

const sc = useSidecar();
const provided = inject(ProseKeys.files, undefined);
const conversation = computed(() => own ?? provided);
const cwd = computed(() => sc.sessions.value.find((one) => one.key === conversation.value)?.cwd);
const sizes = ref(new Map<string, number>());

// A saved upload is served by the uploads route and has no size, so no conversation has to vouch for it.
const named = computed(() =>
  paths.split("\n").flatMap((path) => {
    const kind = FileKind.of(path);
    if (kind !== "image" && kind !== "video" && kind !== "audio") return [];
    const saved = UploadedFiles.srcOf(path);
    if (saved) return [{ path, kind, absolute: path, src: saved, isSaved: true }];
    const absolute = path.startsWith("/") ? path : cwd.value && `${cwd.value}/${path.replace(/^\.\//, "")}`;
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
    const size = sizes.value.get(one.absolute);
    const media = { path: one.path, kind: one.kind, src: one.src, ...(size ? { size } : {}) };
    return size || one.isSaved ? [media] : [];
  }),
);
const pictures = computed(() => items.value.filter((one) => one.kind !== "audio"));
const sounds = computed(() => items.value.filter((one) => one.kind === "audio"));

watch(
  named,
  async (list) => {
    if (!conversation.value) return;
    const at = `/api/sessions/${encodeURIComponent(conversation.value)}/files/stat`;
    const stats = await Promise.all(
      list.map((one) =>
        one.isSaved ? undefined : $fetch<FileStat>(at, { query: { path: one.absolute } }).catch(() => undefined),
      ),
    );
    sizes.value = new Map(stats.flatMap((one) => (one?.size ? [[one.path, one.size] as const] : [])));
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="items.length" class="media-set">
    <div v-if="pictures.length" class="pictures">
      <ConversationMedia v-for="one in pictures" :key="one.path" :media="one" />
    </div>
    <ConversationMedia v-for="one in sounds" :key="one.path" :media="one" />
  </div>
</template>

<style scoped>
.media-set {
  @apply flex flex-col gap-2.5;
}

.pictures {
  @apply flex flex-col items-start gap-2.5;
}
</style>
