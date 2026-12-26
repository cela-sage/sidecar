import { useIntervalFn } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { SidecarEvent } from "~~/shared/types/events";
import type { SessionAgent } from "~~/shared/types/conversation/status";
import { errorText } from "~~/lib/text";

/** `?:` cannot express absence inside a generic, so every absent-by-default ref goes through here. */
export type Maybe<T> = Ref<T | undefined>;
export type MaybeComputed<T> = ComputedRef<T | undefined>;

const REFRESH_MS = 5000;
const DOWN_MS = 1000;

/** Called once by the page. Loads everything, then keeps the live half fresh. */
export const loadSidecar = (): void => {
  const sidecar = $sidecar();
  const { run: readLive } = useAction(api.conversation.live);
  const { run: readAll } = useAction(api.conversation.list);
  const { run: readCatalogue } = useAction(api.artifact.list);
  const { run: readArtifact } = useAction(api.artifact.read);

  let running: Promise<void> | undefined;
  let again = false;
  let isFirst = true;
  const moved = new Set<string>();

  // The full list grows with every conversation ever had, so the poll asks only for what can still change.
  // A chat's links are recorded with no event, so the catalogue would never hold them otherwise.
  const pullLive = async (): Promise<void> => {
    const fresh = await readLive(sidecar.sessionKey);
    const listed = new Set(sidecar.session?.artifacts);
    if (fresh.find((s) => s.key === sidecar.sessionKey)?.artifacts.some((slug) => !listed.has(slug)))
      sidecar.catalogue = await readCatalogue();
    sidecar.sessions = mergeLive({ current: sidecar.sessions, next: fresh, moved });
  };

  const pullOnce = async (): Promise<void> => {
    try {
      const [catalogue, list] = await Promise.all([readCatalogue(), readAll()]);
      sidecar.catalogue = catalogue;
      sidecar.sessions = settleSessions({ current: sidecar.sessions, next: list, moved });
      sidecar.failure = undefined;
    } catch (error) {
      sidecar.failure = errorText(error);
    } finally {
      sidecar.ready = true;
    }
  };

  // After a failure the catalogue may never have loaded, so recovery pulls everything again.
  const pull = async (): Promise<void> => {
    if (isFirst || sidecar.failure) {
      isFirst = false;
      return pullOnce();
    }
    try {
      await pullLive();
    } catch (error) {
      sidecar.failure = errorText(error);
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
    sidecar.catalogue = await readCatalogue().catch(() => sidecar.catalogue);
  };

  // A specialist spawned since the last poll is not listed yet, and the next poll brings it in with its state.
  const onAgent = ({ data }: SidecarEvent<"agent.changed">): void => {
    const settled = (agent: SessionAgent): SessionAgent =>
      agent.id === data.id ? { ...agent, state: data.state } : agent;
    sidecar.sessions = sidecar.sessions.map((s) => (s.key === data.key ? { ...s, agents: s.agents?.map(settled) } : s));
  };

  // A whole domain changes at once, and the poll brings only its agents that are awake.
  const onLook = async (): Promise<void> => {
    await poll();
    const list = await readAll().catch(() => undefined);
    if (list) sidecar.sessions = settleSessions({ current: sidecar.sessions, next: list, moved });
  };

  // An agent started in a terminal is on no list yet, so the first word of it asks for one.
  const onConversation = ({ data }: SidecarEvent<"conversation.changed">): void => {
    if (data.presence === "online" && !sidecar.sessionOf(data.key)) void poll();
  };

  events.on("artifact.created", onCreated);
  events.on("conversation.changed", onConversation);
  events.on("look.changed", onLook);
  events.on("agent.changed", onAgent);
  const route = useRoute();
  events.on("session.moved", ({ data: { from, to } }) => {
    moved.add(from);
    moved.delete(to);
    const sessions = sidecar.sessions;
    sidecar.sessions = sessions.some((s) => s.key === to)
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
    () => (sidecar.failure ? DOWN_MS : REFRESH_MS),
  );

  // Any page in the catalogue may be held, since Files opens one this conversation never stamped.
  const holdKnown = (): void => {
    const held = sidecar.slug;
    const slugs = sidecar.session?.artifacts ?? [];
    const isKnown = !!held && (slugs.includes(held) || sidecar.catalogue.some((meta) => meta.slug === held));
    if (!isKnown) sidecar.slug = slugs[0];
  };
  watch([() => sidecar.sessionKey, () => sidecar.sessions, () => sidecar.catalogue], holdKnown, {
    immediate: true,
  });

  // Two picks in one tick fetch twice, and only the one still held may land. A page that failed before is tried
  // again, so its old error does not stand over the new read.
  const loadArtifact = async (slug: string | undefined): Promise<void> => {
    if (!slug) {
      sidecar.artifact = undefined;
      return;
    }
    if (sidecar.missing === slug) sidecar.missing = undefined;
    const got = await readArtifact(slug).catch(() => undefined);
    if (sidecar.slug !== slug) return;
    sidecar.artifact = got;
    sidecar.missing = got ? undefined : slug;
  };
  watch(() => sidecar.slug, loadArtifact, { immediate: true });
};
