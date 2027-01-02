<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { WebPage } from "~~/lib/web/page/protocol";
import { isLocalPath, parseTarget } from "~~/lib/web/target";

type Shown =
  | { kind: "file" }
  | { kind: "globe" }
  | { kind: "loading" }
  | { kind: "search" }
  | { kind: "plain"; src: string }
  | { kind: "site"; src: string };

const { address, page } = defineProps<{
  address: string;
  page?: WebPage;
}>();

const TYPING = 180;
const GRACE = 120;

const shown = ref<Shown>({ kind: "globe" });
let asked = 0;
let typing: ReturnType<typeof setTimeout> | undefined;

const load = (src: string): Promise<HTMLImageElement | undefined> => {
  return new Promise((done) => {
    const image = new Image();
    image.onload = () => done(image.naturalWidth > 0 ? image : undefined);
    image.onerror = () => done(undefined);
    image.src = src;
  });
};

const isSameSite = (url: string, target: URL): boolean => {
  try {
    return new URL(url).origin === target.origin;
  } catch {
    return false;
  }
};

const settle = async (): Promise<void> => {
  const ask = ++asked;
  const typed = address.trim();
  if (isLocalPath(typed)) return void (shown.value = { kind: "file" });
  const target = parseTarget(typed);
  if (!target) {
    shown.value = typed ? { kind: "search" } : { kind: "globe" };
    return;
  }
  const own = page?.icon && isSameSite(page.url, target) ? [page.icon] : [];
  const slow = setTimeout(() => ask === asked && (shown.value = { kind: "loading" }), GRACE);
  try {
    for (const src of [...own, `/api/web/icon?origin=${encodeURIComponent(target.origin)}`]) {
      const image = await load(src);
      if (ask !== asked) return;
      if (image) return void (shown.value = { kind: Logo.isPlain(image) ? "plain" : "site", src });
    }
    shown.value = { kind: "globe" };
  } finally {
    clearTimeout(slow);
  }
};

watch(
  () => [address, page?.icon, page?.url],
  () => {
    clearTimeout(typing);
    typing = setTimeout(settle, TYPING);
  },
);
void settle();
onBeforeUnmount(() => clearTimeout(typing));
</script>

<template>
  <img v-if="shown.kind === 'site'" alt="" class="favicon" data-favicon="site" :src="shown.src" />
  <span
    v-else-if="shown.kind === 'plain'"
    class="favicon plain"
    data-favicon="site"
    :style="{ '--logo': `url('${shown.src}')` }"
  />
  <Icon v-else-if="shown.kind === 'file'" class="favicon" data-favicon="file" name="file" :size="14" />
  <Icon v-else-if="shown.kind === 'search'" class="favicon" data-favicon="search" name="search" :size="14" />
  <span v-else-if="shown.kind === 'loading'" class="dot ink-breathe" data-favicon="loading" />
  <Icon v-else class="favicon" data-favicon="globe" name="globe" :size="14" />
</template>

<style scoped>
.favicon {
  @apply size-3.5 flex-none rounded-sm object-contain;
}

.plain {
  @apply rounded-none bg-ink mask-(--logo) mask-contain mask-center mask-no-repeat;
}

.dot {
  @apply size-1.5 rounded-full bg-ink-tertiary;
}
</style>
