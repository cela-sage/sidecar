import { useIntervalFn } from "@vueuse/core";
import type { ComputedRef, Ref, WritableComputedRef } from "vue";
import type { ArtifactDetail, ArtifactMeta } from "~~/shared/types/artifact";
import type { LiveSession, SessionAgent } from "~~/shared/types/session";
import { errorText } from "~~/lib/text";

/** `?:` cannot express absence inside a generic, so every absent-by-default ref goes through here. */
export type Maybe<T> = Ref<T | undefined>;
export type MaybeComputed<T> = ComputedRef<T | undefined>;

const maybeState = <T>(key: string): Maybe<T> => {
  return useState<T | undefined>(key);
};

export interface Sidecar {
  artifact: Maybe<ArtifactDetail>;
  catalogue: Ref<ArtifactMeta[]>;
  failure: Maybe<string>;
  /** The slug whose read failed, so a reader tells a missing page from one still on its way. */
  missing: Maybe<string>;
  ready: Ref<boolean>;
  sessionKey: Maybe<string>;
  sessions: Ref<LiveSession[]>;
  slug: Maybe<string>;
}

const REFRESH_MS = 5000;
const DOWN_MS = 1000;

export const useSidecar = (): Sidecar => {
  return {
    artifact: maybeState<ArtifactDetail>("sc:artifact"),
    catalogue: useState<ArtifactMeta[]>("sc:catalogue", () => []),
    failure: maybeState<string>("sc:failure"),
    missing: maybeState<string>("sc:missing"),
    ready: useState<boolean>("sc:ready", () => false),
    sessionKey: maybeState<string>("sc:session-key"),
    sessions: useState<LiveSession[]>("sc:sessions", () => []),
    slug: maybeState<string>("sc:slug"),
  };
};

export const useConversationPick = (name: string): WritableComputedRef<string | undefined> => {
  const sc = useSidecar();
  const picks = useState<Partial<Record<string, string>>>(name, () => ({}));
  return computed({
    get: () => (sc.sessionKey.value ? picks.value[sc.sessionKey.value] : undefined),
    set: (pick) => {
      if (sc.sessionKey.value) picks.value = { ...picks.value, [sc.sessionKey.value]: pick };
    },
  });
};

/** Called once by the page. Loads everything, then keeps the live half fresh. */
export const loadSidecar = (): void => {
  const sc = useSidecar();

  const pick = (): void => {
    const sessions = sc.sessions.value;
    if (sc.sessionKey.value && sessions.some((s) => s.key === sc.sessionKey.value)) return;
    const first =
      sessions.find((s) => s.presence === "online") ?? sessions.find((s) => s.artifacts.length) ?? sessions[0];
    sc.sessionKey.value = first?.key;
  };

  const pullSessions = async (): Promise<void> => {
    sc.sessions.value = await $fetch<LiveSession[]>("/api/sessions");
    pick();
  };

  // The full list grows with every conversation ever had, so the poll asks only for what can still change.
  const pullLive = async (): Promise<void> => {
    const fresh = await $fetch<LiveSession[]>("/api/sessions", {
      query: { scope: "live", key: sc.sessionKey.value },
    });
    const byKey = new Map(fresh.map((s) => [s.key, s]));
    const known = new Set(sc.sessions.value.map((s) => s.key));
    const listed = new Set(sc.sessions.value.find((s) => s.key === sc.sessionKey.value)?.artifacts);
    // A chat's links are recorded with no event, so the catalogue would never hold them otherwise.
    if (byKey.get(sc.sessionKey.value ?? "")?.artifacts.some((slug) => !listed.has(slug)))
      sc.catalogue.value = await $fetch<ArtifactMeta[]>("/api/artifacts");
    // Left out of a live answer means its process has ended.
    const kept = sc.sessions.value.map(
      (s): LiveSession =>
        byKey.get(s.key) ?? (s.presence === "online" ? { ...s, presence: "offline", status: undefined } : s),
    );
    sc.sessions.value = [...fresh.filter((s) => !known.has(s.key)), ...kept].sort(sessionOrder);
    pick();
  };

  const pullOnce = async (): Promise<void> => {
    try {
      sc.catalogue.value = await $fetch<ArtifactMeta[]>("/api/artifacts");
      await pullSessions();
      sc.failure.value = undefined;
    } catch (error) {
      sc.failure.value = errorText(error);
    } finally {
      sc.ready.value = true;
    }
  };

  // After a failure the catalogue may never have loaded, so recovery pulls everything again.
  const poll = async (): Promise<void> => {
    if (sc.failure.value) return pullOnce();
    try {
      await pullLive();
    } catch (error) {
      sc.failure.value = errorText(error);
    }
  };

  const events = useEvents();
  // The catalogue is read once, so a page made after that would never list without this.
  events.on("artifact.created", () => {
    void $fetch<ArtifactMeta[]>("/api/artifacts")
      .then((catalogue) => (sc.catalogue.value = catalogue))
      .catch(() => {});
  });
  // A specialist spawned since the last poll is not listed yet, and the next poll brings it in with its state.
  events.on("agent.changed", ({ data }) => {
    const settled = (agent: SessionAgent): SessionAgent =>
      agent.id === data.id ? { ...agent, state: data.state } : agent;
    sc.sessions.value = sc.sessions.value.map((s) =>
      s.key === data.key ? { ...s, agents: s.agents?.map(settled) } : s,
    );
  });
  const route = useRoute();
  events.on("session.moved", ({ data: { from, to } }) => {
    const sessions = sc.sessions.value;
    sc.sessions.value = sessions.some((s) => s.key === to)
      ? sessions.filter((s) => s.key !== from)
      : sessions.map((s) => (s.key === from ? { ...s, key: to } : s));
    if (route.path.startsWith(`/c/${from}`))
      void navigateTo(route.fullPath.replace(`/c/${from}`, `/c/${to}`), { replace: true });
    void poll();
  });
  // A restart can be over before the next poll, so a dropped stream checks at once.
  events.onLost(() => void poll());

  onMounted(() => void pullOnce());
  // A sidecar to running conversations is wrong the moment it stops looking, and down it asks often, so the cover lifts at once.
  useIntervalFn(
    () => void poll(),
    () => (sc.failure.value ? DOWN_MS : REFRESH_MS),
  );

  // Any page in the catalogue may be held, since Files opens one this conversation never stamped.
  watch(
    [() => sc.sessionKey.value, () => sc.sessions.value, () => sc.catalogue.value],
    () => {
      const held = sc.slug.value;
      const slugs = sc.sessions.value.find((s) => s.key === sc.sessionKey.value)?.artifacts ?? [];
      const isKnown = !!held && (slugs.includes(held) || sc.catalogue.value.some((meta) => meta.slug === held));
      if (!isKnown) sc.slug.value = slugs[0];
    },
    { immediate: true },
  );

  watch(
    () => sc.slug.value,
    async (slug) => {
      if (!slug) {
        sc.artifact.value = undefined;
        return;
      }
      const got = await $fetch<ArtifactDetail>(`/api/artifacts/${slug}`).catch(() => undefined);
      // Two picks in one tick fetch twice, and only the one still held may land.
      if (sc.slug.value !== slug) return;
      sc.artifact.value = got;
      sc.missing.value = got ? undefined : slug;
    },
    { immediate: true },
  );
};
