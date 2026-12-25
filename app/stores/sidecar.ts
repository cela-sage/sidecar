import type { ArtifactDetail, ArtifactMeta } from "~~/shared/types/artifact";
import type { LiveSession } from "~~/shared/types/conversation/status";

/**
 * Every conversation and page Sidecar holds, and which of them is open. Both lists are only ever replaced whole, so neither is
 * tracked field by field, and `missing` is the page whose read failed, which a reader tells from one still on its way.
 */
export const $sidecar = defineStore(() => {
  const artifact = ref<ArtifactDetail>();
  const failure = ref<string>();
  const missing = ref<string>();
  const ready = ref(false);
  const sessionKey = ref<string>();
  const slug = ref<string>();
  const catalogue = shallowRef<ArtifactMeta[]>([]);
  const sessions = shallowRef<LiveSession[]>([]);

  const bySlug = computed(() => new Map(catalogue.value.map((one) => [one.slug, one])));
  const byKey = computed(() => new Map(sessions.value.map((one) => [one.key, one])));
  const metaOf = (at: string | undefined): ArtifactMeta | undefined => (at ? bySlug.value.get(at) : undefined);
  const sessionOf = (key: string | undefined): LiveSession | undefined => (key ? byKey.value.get(key) : undefined);
  const session = computed(() => sessionOf(sessionKey.value));

  /** Puts a page in front of a conversation's others at once, because the next poll says so only seconds later. */
  const addArtifact = (key: string | undefined, added: string): void => {
    sessions.value = sessions.value.map((one) =>
      one.key === key && !one.artifacts.includes(added) ? { ...one, artifacts: [added, ...one.artifacts] } : one,
    );
  };

  return {
    addArtifact,
    artifact,
    catalogue,
    failure,
    metaOf,
    missing,
    ready,
    session,
    sessionKey,
    sessionOf,
    sessions,
    slug,
  };
});
