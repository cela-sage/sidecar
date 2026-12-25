import { orderBy } from "es-toolkit";
import type { ComputedRef } from "vue";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { Maybe, MaybeComputed } from "~/composables/conversation/list";

export interface Made {
  /** What the open conversation made, the page opened last first. */
  entries: ComputedRef<ArtifactMeta[]>;
  /** The page opened last until one is picked, and any page the catalogue holds, since Claude Code can point at one this conversation never made. */
  picked: MaybeComputed<ArtifactMeta>;
  selected: Maybe<string>;
}

export const useMade = (): Made => {
  const sc = useSidecar();
  const artifact = $artifact();
  const selected = useConversationPick("ar:picks");

  // Never opened falls back to `updated`, so a fresh page lands on top instead of under older opened ones.
  const lastTouched = ({ slug, updated }: ArtifactMeta): number =>
    artifact.openedAt[slug] ?? (updated ? Date.parse(updated) || 0 : 0);

  const session = computed(() => sc.sessions.value.find((one) => one.key === sc.sessionKey.value));
  const entries = computed(() =>
    orderBy(Artifacts.listedBy({ catalogue: sc.catalogue.value, session: session.value }), [lastTouched], ["desc"]),
  );
  const picked = computed(() => {
    const slug = selected.value ?? entries.value[0]?.slug;
    return sc.catalogue.value.find((meta) => meta.slug === slug);
  });

  return { entries, picked, selected };
};
