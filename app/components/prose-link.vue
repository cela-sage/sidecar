<script lang="ts">
import { Button, Tooltip } from "@cela/design";
import type { LinkPreview } from "~~/shared/types/web";

const looked = new Map<string, LinkPreview | false>();
</script>

<script lang="ts" setup>
const { href, title } = defineProps<{ href?: string; title?: string }>();

const FILE = /\.(md|mdx|html?|tsx?|jsx?|mjs|cjs|vue|json|ya?ml|toml|sh|zsh|py|txt|css|lock)$/i;
const WEB = /^https?:\/\//i;

const links = useLinks();
const anchor = useTemplateRef<HTMLElement>("anchor");
const card = ref<LinkPreview>();
const hasShot = ref(false);
const isAsked = ref(false);

const host = computed(() => (href && WEB.test(href) && URL.canParse(href) ? new URL(href).hostname : undefined));
const isLocal = computed(() => !!host.value && /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/.test(host.value));

// Linkify reads a bare name such as README.md as a host, so a link that is only its own text and ends like a file is a path.
const bareFile = (): string | undefined => {
  const text = anchor.value?.textContent?.trim() ?? "";
  return href && FILE.test(text) && href.replace(/^https?:\/\//i, "").replace(/\/$/, "") === text ? text : undefined;
};

// The href stays real so Copy link still gives it, and only the click is taken over.
const onClick = (event: MouseEvent): void => {
  if (!href || !links.owns(href)) return;
  event.preventDefault();
  isAsked.value = false;
  void links.open(bareFile() ?? href);
};

const lookUp = async (link: string): Promise<LinkPreview | undefined> => {
  if (looked.has(link)) return looked.get(link) || undefined;
  const got = await $fetch<LinkPreview | undefined>("/api/web/preview", { query: { url: link } }).catch(
    () => undefined,
  );
  looked.set(link, got ?? false);
  return got;
};

// The Popover asks to open on hover, and the card shows only once its preview is back, so a link with none shows nothing.
const isShown = computed(() => isAsked.value && !!card.value);

const show = async (): Promise<void> => {
  const link = href;
  if (!link || !host.value || bareFile()) return;
  const got = await lookUp(link);
  if (link !== href || !isAsked.value) return;
  hasShot.value = false;
  card.value = got ?? (isLocal.value ? { site: host.value, url: link } : undefined);
};

const ask = (now: boolean): void => {
  isAsked.value = now;
  if (now) void show();
};

watch(
  () => href,
  () => (card.value = undefined),
);

const openHere = (): void => {
  isAsked.value = false;
  if (href) void links.open(href);
};
</script>

<template>
  <Popover align="start" hover inline :open="isShown" placement="top" width="w-85" @update:open="ask">
    <template #trigger>
      <a ref="anchor" :href="href" rel="noopener noreferrer" target="_blank" @click="onClick"><slot /></a>
    </template>
    <template v-if="card">
      <img
        v-if="card.image"
        v-show="hasShot"
        alt=""
        class="shot"
        referrerpolicy="no-referrer"
        :src="card.image"
        @load="hasShot = true"
      />
      <div class="row">
        <WebFavicon class="icon" :address="card.url" />
        <span class="words">
          <span class="title">{{ card.title || title || card.site }}</span>
          <span class="host">{{ card.url.replace(/^https?:\/\//, "") }}</span>
        </span>
        <Tooltip v-if="isLocal" label="Opens it as a Web entry in Artifacts">
          <Button size="sm" @click="openHere">Open in Artifacts</Button>
        </Tooltip>
      </div>
    </template>
  </Popover>
</template>

<style scoped>
.shot {
  @apply aspect-[1.91] w-full border-b border-b-line bg-surface-raised object-cover;
}

.row {
  @apply flex min-w-0 items-center gap-2.5 py-2.5 pr-2.5 pl-3;
}

.icon {
  @apply flex-none;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.title {
  @apply truncate ink-text-caption font-medium text-ink;
}

.host {
  @apply truncate ink-text-meta font-mono text-ink-secondary;
}
</style>
