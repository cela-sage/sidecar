import type { ComputedRef } from "vue";
import type { ArtifactDetail, ArtifactFormat, ArtifactMeta, ReviewThread } from "~~/shared/types/artifact";
import { FileKind } from "~~/shared/utils/file";
import type { MaybeComputed } from "~/composables/conversation/list";

export interface ShownArtifact {
  format: MaybeComputed<ArtifactFormat>;
  held: MaybeComputed<ArtifactDetail>;
  media: MaybeComputed<NonNullable<ReturnType<typeof FileKind.of>>>;
  meta: MaybeComputed<ArtifactMeta>;
  path: MaybeComputed<string>;
  threads: ComputedRef<ReviewThread[]>;
}

/** The last page stays in `sidecar.artifact` until the next one lands, and none of it belongs to this slug. */
export const useShownArtifact = (slug: () => string): ShownArtifact => {
  const sidecar = $sidecar();
  const held = computed(() => (sidecar.artifact?.slug === slug() ? sidecar.artifact : undefined));
  const meta = computed(() => held.value ?? sidecar.metaOf(slug()));
  const path = computed(() => meta.value?.path);
  const format = computed(() => meta.value?.format);
  const media = computed(() => (format.value === "media" && path.value ? FileKind.of(path.value) : undefined));
  const threads = computed(() => (held.value?.threads ?? []).filter((thread) => !thread.ask));
  return { format, held, media, meta, path, threads };
};
