import { until, useTimeoutFn } from "@vueuse/core";
import { Json } from "~~/lib/json";
import type { Place } from "~~/shared/types/place";
import { FollowTarget } from "~~/shared/types/review";

export interface FollowPlace {
  face?: string;
  key?: string;
  slug?: string;
}

export type ChatPlace = Extract<Place, { kind: "conversation" }>;

const NEWS_MS = 30_000;

export const $follow = defineStore(() => {
  const stage = $face();
  const router = useRouter();
  const opening = ref<string>();
  const landing = ref<ChatPlace>();
  const landed = (): void => {
    landing.value = undefined;
  };
  const forget = useTimeoutFn(landed, NEWS_MS, { immediate: false });
  let heardAt = 0;

  const isHere = (key: string): boolean => key === router.currentRoute.value.params.key;

  const show = (place: FollowPlace): void => {
    const face = FACES.find((one) => one === (place.slug ? "artifacts" : place.face));
    if (face) stage.set(face);
    opening.value = place.slug;
    const isBeside = $ticket().hasChat && !!place.key && isHere(place.key);
    if (place.key && !isBeside) $nav().go({ kind: "conversation", key: place.key });
  };

  // A message that is nowhere in its chat is given up after a while, or it would pull the reader there later.
  const landAt = (place?: ChatPlace): void => {
    landing.value = place;
    forget.start();
  };

  const isSettled = (): Promise<boolean> => until(() => !$nav().isAtHome || $nav().hasLanded).toBe(true);

  const bringChief = async (place: ChatPlace): Promise<void> => {
    const chief = $chief();
    await isSettled();
    chief.call();
    if (place.at) chief.recall();
    landAt(place);
  };

  const arrive = (place: Place): void => {
    if (place.kind === "conversation" && $chief().isIts(place.key)) return void bringChief(place);
    landAt(place.kind === "conversation" ? place : undefined);
    $nav().arrive(place);
  };

  const keepWords = async (place: Place, text: string): Promise<void> => {
    await isSettled();
    if (place.kind === "conversation") $composer().draft.keepWords(place.key, text);
    if (place.kind === "channel") await $channel().keepWords({ ...place, text });
  };

  // A stream that reconnects says its last target again, so one is acted on once.
  const heard = (next: FollowTarget): void => {
    const isNews = next.at !== heardAt && Date.now() - next.at < NEWS_MS;
    heardAt = next.at;
    if (!isNews) return;
    if (next.place) {
      arrive(next.place);
      if (next.text) void keepWords(next.place, next.text);
      return;
    }
    if (next.key && isHere(next.key)) show({ key: next.key });
  };

  const listen = (): void => {
    const close = Stream.keep({
      pathOf: () => "/api/follow/stream",
      onOpen: (source) =>
        source.addEventListener("follow", (event: MessageEvent<string>) => {
          const next = Json.parse(FollowTarget, event.data);
          if (next) heard(next);
          else console.error("The follow event carried a target that does not parse", event.data);
        }),
    });
    onScopeDispose(close);
  };

  return { arrive, landAt, landed, landing, listen, opening, show };
});
