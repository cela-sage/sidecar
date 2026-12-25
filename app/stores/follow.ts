import { Json } from "~~/lib/json";
import { FollowTarget } from "~~/shared/types/review";

export interface FollowPlace {
  /** The face to show there, such as Files. */
  face?: string;
  key?: string;
  /** An artifact to open there, which always shows in Artifacts. */
  slug?: string;
}

// A clicked notification points before the window it opens is listening, and what was pointed at longer ago is old news.
const NEWS_MS = 30_000;

export const $follow = defineStore(() => {
  const chrome = useChrome();
  const router = useRouter();
  const opening = ref<string>();
  let heardAt = 0;

  const isHere = (key: string): boolean => key === router.currentRoute.value.params.key;

  const show = (place: FollowPlace): void => {
    const face = FACES.find((one) => one === (place.slug ? "artifacts" : place.face));
    if (face) chrome.view.set(face);
    opening.value = place.slug;
    if (place.key) $nav().go({ kind: "conversation", key: place.key });
  };

  // A stream that reconnects says its last target again, so one is acted on once.
  const heard = (next: FollowTarget): void => {
    const isNews = next.at !== heardAt && Date.now() - next.at < NEWS_MS;
    heardAt = next.at;
    if (!isNews) return;
    if (next.place) return $nav().arrive(next.place);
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

  return { listen, opening, show };
});
