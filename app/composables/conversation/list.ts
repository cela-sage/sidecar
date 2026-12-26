import { useIntervalFn } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { SidecarEvent } from "~~/shared/types/events";
import type { SessionAgent } from "~~/shared/types/conversation/status";
import { errorText } from "~~/lib/text";

/** `?:` cannot express absence inside a generic, so every absent-by-default ref goes through here. */
export type Maybe<T> = Ref<T | undefined>;
export type MaybeComputed<T> = ComputedRef<T | undefined>;

const DOWN_MS = 1000;

/** Called once by the page. Loads everything, then reads each row and the catalogue again when the server says they moved. */
export const loadSidecar = (): void => {
  const sidecar = $sidecar();
  const { run: readSome } = useAction(api.conversation.some);
  const { run: readAll } = useAction(api.conversation.list);
  const { run: readCatalogue } = useAction(api.artifact.list);
  const { run: readArtifact } = useAction(api.artifact.read);

  let running: Promise<void> | undefined;
  let isAllDue = true;
  const due = new Set<string>();
  const left = new Set<string>();

  const pullAll = async (): Promise<void> => {
    isAllDue = false;
    due.clear();
    const [catalogue, list] = await Promise.all([readCatalogue(), readAll()]);
    sidecar.catalogue = catalogue;
    sidecar.sessions = settleSessions({ current: sidecar.sessions, next: list, left });
  };

  // A chat's new link is in its row and in the catalogue, and the catalogue goes first so the row never names a page it lacks.
  const pullDue = async (): Promise<void> => {
    const asked = [...due];
    due.clear();
    const next = await readSome(asked);
    const listed = new Set(sidecar.session?.artifacts);
    if (next.find((one) => one.key === sidecar.sessionKey)?.artifacts.some((slug) => !listed.has(slug)))
      sidecar.catalogue = await readCatalogue();
    sidecar.sessions = mergeAsked({ asked, current: sidecar.sessions, next, left });
  };

  // After a failure an answer is missing and nothing says which, so the next pull reads everything.
  const pull = async (): Promise<void> => {
    try {
      if (isAllDue) await pullAll();
      else await pullDue();
      sidecar.failure = undefined;
    } catch (error) {
      isAllDue = true;
      sidecar.failure = errorText(error);
    } finally {
      sidecar.ready = true;
    }
  };

  // One pull at a time, and what falls due during it is read right after, so an older answer never lands over a newer one.
  const start = (): void => {
    running ??= (async () => {
      do await pull();
      while (!sidecar.failure && (isAllDue || due.size));
    })().finally(() => {
      running = undefined;
    });
  };

  const readRows = (keys: string[]): void => {
    for (const key of keys) due.add(key);
    start();
  };

  // For what touches every row at once, such as the look of a domain, and for what nobody heard while the stream was away.
  const readEverything = (): void => {
    isAllDue = true;
    start();
  };

  const events = useEvents();

  const onCatalogue = async (): Promise<void> => {
    sidecar.catalogue = await readCatalogue().catch(() => sidecar.catalogue);
  };

  // A specialist spawned a moment ago is not listed yet, and its lead's row brings it in with its state.
  const onAgent = ({ data }: SidecarEvent<"agent.changed">): void => {
    const settled = (agent: SessionAgent): SessionAgent =>
      agent.id === data.id ? { ...agent, state: data.state } : agent;
    sidecar.sessions = sidecar.sessions.map((s) => (s.key === data.key ? { ...s, agents: s.agents?.map(settled) } : s));
  };

  const onRemoved = ({ data: { key } }: SidecarEvent<"session.removed">): void => {
    left.add(key);
    sidecar.sessions = sidecar.sessions.filter((one) => one.key !== key);
  };

  // Its transcript outlives a removal, so a conversation can be resumed in a terminal after one.
  const onPresence = ({ data }: SidecarEvent<"conversation.changed">): void => {
    if (data.presence === "online") left.delete(data.key);
  };

  events.on("artifact.created", onCatalogue);
  events.on("catalogue.changed", onCatalogue);
  events.on("session.changed", ({ data }) => readRows(data.keys));
  events.on("look.changed", readEverything);
  events.on("agent.changed", onAgent);
  events.on("session.removed", onRemoved);
  events.on("conversation.changed", onPresence);
  const route = useRoute();
  events.on("session.moved", ({ data: { from, to } }) => {
    left.add(from);
    left.delete(to);
    const sessions = sidecar.sessions;
    sidecar.sessions = sessions.some((s) => s.key === to)
      ? sessions.filter((s) => s.key !== from)
      : sessions.map((s) => (s.key === from ? { ...s, key: to } : s));
    if (route.path.startsWith(`/c/${from}`))
      void navigateTo(route.fullPath.replace(`/c/${from}`, `/c/${to}`), { replace: true });
    readRows([to]);
  });
  events.onReady(readEverything);
  events.onLost(readEverything);

  onMounted(start);
  const { pause, resume } = useIntervalFn(start, DOWN_MS, { immediate: false });
  watch(
    () => sidecar.failure,
    (failure) => (failure ? resume() : pause()),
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
