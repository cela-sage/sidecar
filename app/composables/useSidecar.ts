import { useIntervalFn } from "@vueuse/core";
import type { ComputedRef, Ref, WritableComputedRef } from "vue";
import type { ArtifactDetail, ArtifactMeta } from "~~/shared/types/artifact";
import type { SidecarEvent } from "~~/shared/types/events";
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

  let running: Promise<void> | undefined;
  let again = false;
  let isFirst = true;
  const moved = new Set<string>();

  const pullSessions = async (): Promise<void> => {
    const list = await $fetch<LiveSession[]>("/api/sessions");
    sc.sessions.value = settleSessions({ current: sc.sessions.value, next: list, moved });
    pick();
  };

  // The full list grows with every conversation ever had, so the poll asks only for what can still change.
  // A chat's links are recorded with no event, so the catalogue would never hold them otherwise.
  const pullLive = async (): Promise<void> => {
    const fresh = await $fetch<LiveSession[]>("/api/sessions", {
      query: { scope: "live", key: sc.sessionKey.value },
    });
    const listed = new Set(sc.sessions.value.find((s) => s.key === sc.sessionKey.value)?.artifacts);
    if (fresh.find((s) => s.key === sc.sessionKey.value)?.artifacts.some((slug) => !listed.has(slug)))
      sc.catalogue.value = await $fetch<ArtifactMeta[]>("/api/artifacts");
    sc.sessions.value = mergeLive({ current: sc.sessions.value, next: fresh, moved });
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
  const pull = async (): Promise<void> => {
    if (isFirst || sc.failure.value) {
      isFirst = false;
      return pullOnce();
    }
    try {
      await pullLive();
    } catch (error) {
      sc.failure.value = errorText(error);
    }
  };

  // A call during a pull asks for one more right after, so an event never gets an answer older than itself.
  const poll = (): Promise<void> => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      do {
        again = false;
        await pull();
      } while (again);
    })().finally(() => {
      running = undefined;
    });
    return running;
  };

  const events = useEvents();

  // The catalogue is read once, so a page made after that would never list without this.
  const onCreated = async (): Promise<void> => {
    sc.catalogue.value = await $fetch<ArtifactMeta[]>("/api/artifacts").catch(() => sc.catalogue.value);
  };

  // A specialist spawned since the last poll is not listed yet, and the next poll brings it in with its state.
  const onAgent = ({ data }: SidecarEvent<"agent.changed">): void => {
    const settled = (agent: SessionAgent): SessionAgent =>
      agent.id === data.id ? { ...agent, state: data.state } : agent;
    sc.sessions.value = sc.sessions.value.map((s) =>
      s.key === data.key ? { ...s, agents: s.agents?.map(settled) } : s,
    );
  };

  events.on("artifact.created", onCreated);
  events.on("agent.changed", onAgent);
  const route = useRoute();
  events.on("session.moved", ({ data: { from, to } }) => {
    moved.add(from);
    moved.delete(to);
    const sessions = sc.sessions.value;
    sc.sessions.value = sessions.some((s) => s.key === to)
      ? sessions.filter((s) => s.key !== from)
      : sessions.map((s) => (s.key === from ? { ...s, key: to } : s));
    if (route.path.startsWith(`/c/${from}`))
      void navigateTo(route.fullPath.replace(`/c/${from}`, `/c/${to}`), { replace: true });
    void poll();
  });
  events.onLost(() => void poll());

  onMounted(() => void poll());
  useIntervalFn(
    () => {
      if (!running) void poll();
    },
    () => (sc.failure.value ? DOWN_MS : REFRESH_MS),
  );

  // Any page in the catalogue may be held, since Files opens one this conversation never stamped.
  const holdKnown = (): void => {
    const held = sc.slug.value;
    const slugs = sc.sessions.value.find((s) => s.key === sc.sessionKey.value)?.artifacts ?? [];
    const isKnown = !!held && (slugs.includes(held) || sc.catalogue.value.some((meta) => meta.slug === held));
    if (!isKnown) sc.slug.value = slugs[0];
  };
  watch([() => sc.sessionKey.value, () => sc.sessions.value, () => sc.catalogue.value], holdKnown, {
    immediate: true,
  });

  // Two picks in one tick fetch twice, and only the one still held may land. A page that failed before is tried
  // again, so its old error does not stand over the new read.
  const loadArtifact = async (slug: string | undefined): Promise<void> => {
    if (!slug) {
      sc.artifact.value = undefined;
      return;
    }
    if (sc.missing.value === slug) sc.missing.value = undefined;
    const got = await $fetch<ArtifactDetail>(`/api/artifacts/${slug}`).catch(() => undefined);
    if (sc.slug.value !== slug) return;
    sc.artifact.value = got;
    sc.missing.value = got ? undefined : slug;
  };
  watch(() => sc.slug.value, loadArtifact, { immediate: true });
};
