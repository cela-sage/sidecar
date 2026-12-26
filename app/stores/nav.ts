import type { Place } from "~~/shared/types/place";
import type { Project } from "~~/shared/types/workstream/state";
import { Seated } from "~~/shared/utils/seated";
import type { NavHistory } from "~/utils/nav";

type Kind = Place["kind"];
type PlaceOf<K extends Kind> = Extract<Place, { kind: K }>;

// The bar's store is reached as a conversation opens, because starting it with nav loops back into the org tree half built.
export const $nav = defineStore(() => {
  const sidecar = $sidecar();
  const task = $task();
  const channel = $channel();
  const ticket = $ticket();
  const cover = $cover();
  const router = useRouter();
  const history = ref<NavHistory>(Nav.empty);
  const saved = $saved();
  const toasts = $toasts();
  const hasLanded = ref(false);
  let bound: Place | undefined;
  const isAtHome = computed(() => router.currentRoute.value.path === "/c");

  const here = computed((): Place | undefined => {
    if (ticket.slug) return { kind: "ticket", slug: ticket.slug };
    if (ticket.project) return { kind: "board", project: ticket.project };
    if (task.slug) return { kind: "channel", slug: task.slug, ...filled({ thread: channel.thread }) };
    return sidecar.sessionKey ? { kind: "conversation", key: sidecar.sessionKey } : undefined;
  });

  const isAt = (place: Place): boolean => !cover.isOpen && Nav.sameAs(here.value, place);

  const EXISTS: { [K in Kind]: (place: PlaceOf<K>) => boolean } = {
    conversation: ({ key }) => sidecar.sessions.some((one) => one.key === key),
    channel: ({ slug }) =>
      !ticket.isTicket(slug) && Tasks.withDomains(sidecar.catalogue).some((one) => one.slug === slug),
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
      sidecar.sessionKey = key;
      void navigateTo(`/c/${key}`, { replace: true });
    },
    channel: ({ slug, thread }) => channel.land({ slug, ...filled({ thread }) }),
    board: ({ project }) => ticket.openBoard(project),
    ticket: ({ slug }) => ticket.open(slug),
  };

  const goTo = <K extends Kind>(kind: K, place: PlaceOf<K>): void => GO[kind](place);

  const go = (place: Place): void => {
    $settings().close();
    goTo(place.kind, place);
  };

  const LABEL: { [K in Kind]: (place: PlaceOf<K>) => string } = {
    conversation: ({ key }) => {
      const session = sidecar.sessionOf(key);
      return session ? Seated.nameOf(session) : key;
    },
    channel: ({ slug }) => `#${slug}`,
    board: ({ project }) => `the board of ${task.projects.find((one) => one.key === project)?.name ?? project}`,
    ticket: ({ slug }) => sidecar.metaOf(slug)?.title ?? slug,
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

  const PROJECT: { [K in Kind]: (place: PlaceOf<K>) => string | undefined } = {
    conversation: ({ key }) => sidecar.sessionOf(key)?.seat?.project,
    channel: ({ slug }) => sidecar.metaOf(slug)?.task?.project,
    board: ({ project }) => project,
    ticket: ({ slug }) => sidecar.metaOf(slug)?.task?.project,
  };

  const projectAs = <K extends Kind>(kind: K, place: PlaceOf<K>): string | undefined => PROJECT[kind](place);

  // Its agents and channels can be listed a moment longer than the project itself.
  const leave = ({ key, name }: Project): void => {
    if (!$leaving().isOf(key)) toasts.show(`${name} is gone. Your files stay where they are.`, "success");
    const before = recent.value.find((place) => projectAs(place.kind, place) !== key);
    if (before) go(before);
    else $project().lead.open();
  };

  watch(
    () => task.projects,
    (now, was) => {
      const front = [saved.nav.project, here.value && projectAs(here.value.kind, here.value)];
      const gone = was.find(({ key }) => front.includes(key) && !now.some((one) => one.key === key));
      if (gone) leave(gone);
    },
  );

  // The chat a window opens over on its way to a place is not one the user went to.
  const isOnItsWay = (): boolean => !!bound && !hasLanded.value;

  watch(
    [here, hasLanded],
    ([place]) => {
      if (!place || isOnItsWay()) return;
      history.value = Nav.visit(history.value, place);
      saved.nav.place = place;
    },
    { immediate: true },
  );

  /** Goes to what was in front when the last window closed, once. Home comes first, since a new chat beneath a ticket closes it. */
  const land = async (home?: string): Promise<void> => {
    if (hasLanded.value) return;
    bound ??= saved.nav.place;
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
