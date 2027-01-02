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
    if (ticket.project) return { kind: ticket.page, project: ticket.project };
    if (task.slug) return { kind: "channel", slug: task.slug, ...filled({ thread: channel.thread }) };
    return sidecar.sessionKey ? { kind: "conversation", key: sidecar.sessionKey } : undefined;
  });

  const isAt = (place: Place): boolean => !cover.isOpen && Nav.sameAs(here.value, place);

  const EXISTS: { [K in Kind]: (place: PlaceOf<K>) => boolean } = {
    conversation: ({ key }) => sidecar.sessions.some((one) => one.key === key),
    channel: ({ slug }) =>
      !ticket.isTicket(slug) && Tasks.withDomains(sidecar.catalogue).some((one) => one.slug === slug),
    board: ({ project }) => task.projects.some((one) => one.key === project),
    coming: ({ project }) => task.projects.some((one) => one.key === project),
    code: ({ project }) => task.projects.some((one) => one.key === project),
    ticket: ({ slug }) => ticket.isTicket(slug),
  };

  const existsAs = <K extends Kind>(kind: K, place: PlaceOf<K>): boolean => EXISTS[kind](place);

  const exists = (place: Place): boolean => existsAs(place.kind, place);

  /** Puts a conversation in front without leaving the page that stands beside it. */
  const bring = (key: string): void => {
    if (key === router.currentRoute.value.params.key) return;
    sidecar.sessionKey = key;
    void navigateTo(`/c/${key}`, { replace: true });
  };

  const GO: { [K in Kind]: (place: PlaceOf<K>) => void } = {
    conversation: ({ key }) => {
      task.close();
      ticket.close();
      $frontProject().follow(key);
      bring(key);
    },
    channel: ({ slug, thread, post }) => channel.land({ slug, ...filled({ post, thread }) }),
    board: ({ project }) => ticket.openPage(project, "board"),
    coming: ({ project }) => ticket.openPage(project, "coming"),
    code: ({ project }) => ticket.openPage(project, "code"),
    ticket: ({ slug }) => ticket.open(slug),
  };

  const goTo = <K extends Kind>(kind: K, place: PlaceOf<K>): void => GO[kind](place);

  const go = (place: Place): void => {
    const chief = $chief();
    const run = (): void => {
      $settings().close();
      goTo(place.kind, place);
    };
    void chief.cross({ isInto: place.kind === "conversation" && chief.isIts(place.key), run });
  };

  const nameOf = (project: string): string => task.projects.find((one) => one.key === project)?.name ?? project;

  const LABEL: { [K in Kind]: (place: PlaceOf<K>) => string } = {
    conversation: ({ key }) => {
      const session = sidecar.sessionOf(key);
      return session ? Seated.nameOf(session) : key;
    },
    channel: ({ slug }) => `#${slug}`,
    board: ({ project }) => `the board of ${nameOf(project)}`,
    coming: ({ project }) => `what is coming up in ${nameOf(project)}`,
    code: ({ project }) => `the code of ${nameOf(project)}`,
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
    conversation: ({ key }) => sidecar.sessionOf(key)?.seat.project,
    channel: ({ slug }) => sidecar.metaOf(slug)?.task?.project,
    board: ({ project }) => project,
    coming: ({ project }) => project,
    code: ({ project }) => project,
    ticket: ({ slug }) => sidecar.metaOf(slug)?.task?.project,
  };

  const projectAs = <K extends Kind>(kind: K, place: PlaceOf<K>): string | undefined => PROJECT[kind](place);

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

  const land = async (home?: string): Promise<void> => {
    if (hasLanded.value) return;
    bound ??= saved.nav.place;
    const key = bound?.kind === "conversation" && exists(bound) ? bound.key : home;
    if (key) await navigateTo(`/c/${key}`, { replace: true });
    hasLanded.value = true;
    if (bound && exists(bound)) go(bound);
  };

  const arrive = (place: Place): void => {
    if (isAtHome.value && !hasLanded.value) bound = place;
    else go(place);
  };

  return { arrive, back, bring, go, hasLanded, here, isAt, isAtHome, labelOf, land, move, recent };
});
