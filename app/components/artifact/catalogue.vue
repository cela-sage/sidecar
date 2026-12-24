<script lang="ts" setup>
import type { ArtifactMeta } from "~~/shared/types/artifact";

const sc = useSidecar();
const chrome = useChrome();
const follow = $follow();
const artifact = $artifact();
const web = $web();
const { entries, picked, selected } = useMade();

const shown = useFaceShown();

// Comment mode was armed against the page this face holds, which stays mounted out of sight.
watch(shown, (on) => {
  if (!on) chrome.comment.disarm();
});

watch(
  entries,
  () => {
    if (!selected.value) selected.value = entries.value[0]?.slug;
  },
  { immediate: true },
);

watch(selected, (slug) => {
  if (slug) artifact.markOpened(slug);
});

// The page open in the pane was removed, wherever that happened, so the pane moves to the next one.
watch(picked, (now, before) => {
  if (before && !now && before.slug === selected.value) selected.value = entries.value[0]?.slug;
});

// A link or Claude asked for the artifact already open, maybe on another page, which its record now names.
const showAgain = async (slug: string): Promise<void> => {
  const meta = sc.catalogue.value.find((one) => one.slug === slug);
  if (meta?.kind !== "web") return;
  const got = await $fetch<ArtifactMeta>(`/api/artifacts/${slug}`).catch(() => undefined);
  const at = web.page?.url;
  if (got?.url && selected.value === slug && (!at || Web.addressOf(got.url) !== Web.addressOf(at)))
    web.visit(new URL(got.url));
};

// A page made after the catalogue loaded is not in it yet, so the catalogue is read again before giving up.
watch(
  () => follow.opening,
  async (slug) => {
    if (!slug) return;
    const isKnown = (): boolean => sc.catalogue.value.some((meta) => meta.slug === slug);
    if (!isKnown()) sc.catalogue.value = await $fetch<ArtifactMeta[]>("/api/artifacts").catch(() => sc.catalogue.value);
    if (follow.opening !== slug) return;
    follow.opening = undefined;
    if (slug === selected.value) void showAgain(slug);
    if (isKnown()) selected.value = slug;
  },
  { immediate: true },
);
</script>

<template>
  <section class="artifacts" data-region="artifacts">
    <ArtifactSheet :conversation="sc.sessionKey.value" :kind="picked?.kind" :path="picked?.path" :slug="picked?.slug">
      <p v-if="sc.ready.value" class="empty">Nothing made yet</p>
    </ArtifactSheet>
  </section>
</template>

<style scoped>
.artifacts {
  @apply relative flex h-full min-h-0 flex-col;
}

.artifacts > :first-child {
  @apply flex-1;
}

.empty {
  @apply m-0 flex flex-1 items-center justify-center p-4 ink-text-small text-ink-secondary;
}
</style>
