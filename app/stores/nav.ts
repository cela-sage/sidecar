import { StorageSerializers, useLocalStorage } from "@vueuse/core";
import type { Place } from "~~/shared/types/place";
import type { NavHistory } from "~/utils/nav";

type Kind = Place["kind"];
type PlaceOf<K extends Kind> = Extract<Place, { kind: K }>;

// The bar's store is reached as a conversation opens, because starting it with nav loops back into the org tree half built.
export const $nav = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const channel = $channel();
  const ticket = $ticket();
  const cover = $cover();
  const router = useRouter();
  const history = ref<NavHistory>(Nav.empty);
  const last = useLocalStorage<Place | undefined>("sc:place", undefined, { serializer: StorageSerializers.object });
  const hasLanded = ref(false);
  let bound: Place | undefined;
  const isAtHome = computed(() => router.currentRoute.value.path === "/c");

  const here = computed((): Place | undefined => {
    if (ticket.slug) return { kind: "ticket", slug: ticket.slug };
    if (ticket.project) return { kind: "board", project: ticket.project };
    if (task.slug) return { kind: "channel", slug: task.slug, ...(channel.thread ? { thread: channel.thread } : {}) };
    return sc.sessionKey.value ? { kind: "conversation", key: sc.sessionKey.value } : undefined;
  });

  const isAt = (place: Place): boolean => !cover.isOpen && Nav.sameAs(here.value, place);

  const EXISTS: { [K in Kind]: (place: PlaceOf<K>) => boolean } = {
    conversation: ({ key }) => sc.sessions.value.some((one) => one.key === key),
    channel: ({ slug }) =>
      !ticket.isTicket(slug) && Tasks.withDomains(sc.catalogue.value).some((one) => one.slug === slug),
    board: ({ project }) => task.projects.some((one) => one.key === project),
    ticket: ({ slug }) => ticket.isTicket(slug),
  };

  const existsAs = <K extends Kind>(kind: K, place: PlaceOf<K>): boolean => EXISTS[kind](place);

  const exists = (place: Place): boolean => existsAs(place.kind, place);

  const GO: { [K in Kind]: (place: PlaceOf<K>) => void } = {
    conversation: ({ key }) => {
      task.close();
      ticket.close();
      $frontProject().follow(key);
      if (key === router.currentRoute.value.params.key) return;
      sc.sessionKey.value = key;
      void navigateTo(`/c/${key}`, { replace: true });
    },
    channel: ({ slug, thread }) => channel.land({ slug, ...(thread ? { thread } : {}) }),
    board: ({ project }) => ticket.openBoard(project),
    ticket: ({ slug }) => ticket.open(slug),
  };

  const goTo = <K extends Kind>(kind: K, place: PlaceOf<K>): void => GO[kind](place);

  const go = (place: Place): void => goTo(place.kind, place);

  const LABEL: { [K in Kind]: (place: PlaceOf<K>) => string } = {
    conversation: ({ key }) => {
      const session = sc.sessions.value.find((one) => one.key === key);
      return session ? (session.agent?.name ?? nameOf(session)) : key;
    },
    channel: ({ slug }) => `#${slug}`,
    board: ({ project }) => `the board of ${task.projects.find((one) => one.key === project)?.name ?? project}`,
    ticket: ({ slug }) => sc.catalogue.value.find((one) => one.slug === slug)?.title ?? slug,
  };

  const labelAs = <K extends Kind>(kind: K, place: PlaceOf<K>): string => LABEL[kind](place);

  const labelOf = (place: Place): string => labelAs(place.kind, place);

  const recent = computed((): Place[] => {
    const seen: Place[] = here.value ? [here.value] : [];
    for (const place of [...history.value.places].reverse()) {
      if (!seen.some((one) => Nav.sameAs(one, place)) && exists(place)) seen.push(place);
    }
    return seen.slice(here.value ? 1 : 0);
  });

  const back = computed(() => Nav.step({ history: history.value, by: -1, exists }));
  const forward = computed(() => Nav.step({ history: history.value, by: 1, exists }));

  const move = (by: 1 | -1): void => {
    const stop = by < 0 ? back.value : forward.value;
    if (!stop) return;
    history.value = { ...history.value, at: stop.at };
    go(stop.place);
  };

  // The chat a window opens over on its way to a place is not one the user went to.
  const isOnItsWay = (): boolean => !!bound && !hasLanded.value;

  watch(
    [here, hasLanded],
    ([place]) => {
      if (!place || isOnItsWay()) return;
      history.value = Nav.visit(history.value, place);
      last.value = place;
    },
    { immediate: true },
  );

  /** Goes to what was in front when the last window closed, once. Home comes first, since a new chat beneath a ticket closes it. */
  const land = async (home?: string): Promise<void> => {
    if (hasLanded.value) return;
    bound ??= last.value;
    const key = bound?.kind === "conversation" && exists(bound) ? bound.key : home;
    if (key) await navigateTo(`/c/${key}`, { replace: true });
    hasLanded.value = true;
    if (bound && exists(bound)) go(bound);
  };

  /** Goes there, or first thing in a window that is still opening. */
  const arrive = (place: Place): void => {
    if (isAtHome.value && !hasLanded.value) bound = place;
    else go(place);
  };

  return { arrive, back, go, hasLanded, here, isAt, isAtHome, labelOf, land, move, recent };
});
