import { Json } from "~~/lib/json";
import { FollowTarget } from "~~/shared/types/review";

export type FollowPlace = Pick<FollowTarget, "face" | "key" | "slug">;

// A page that never reports finishing still lifts the veil, rather than leaving Sidecar covered.
const SWITCH_CAP_MS = 2000;
// `sidecar open` points before the window it launches is listening, and what was pointed at longer ago is old news.
const NEWS_MS = 30_000;
const RETRY_MS = 2000;

const wait = (ms: number): Promise<void> => {
  return new Promise((done) => window.setTimeout(done, ms));
};

export const $follow = defineStore(() => {
  const chrome = useChrome();
  const router = useRouter();
  const nuxtApp = useNuxtApp();
  const opening = ref<string>();
  const isSwitching = ref(false);
  let heardAt = 0;
  let switches = 0;

  const isHere = (key: string): boolean => key === router.currentRoute.value.params.key;

  const show = (place: FollowPlace): void => {
    const face = FACES.find((one) => one === (place.slug ? "artifacts" : place.face));
    if (face) chrome.view.set(face);
    opening.value = place.slug;
    if (place.key) $nav().go({ kind: "conversation", key: place.key });
  };

  const switchTo = async (change: () => void): Promise<void> => {
    const mine = ++switches;
    isSwitching.value = true;
    await wait(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--duration-quick")));
    if (mine !== switches) return;
    const rendered = new Promise<void>((done) => nuxtApp.hooks.hookOnce("page:finish", () => done()));
    change();
    await Promise.race([rendered, wait(SWITCH_CAP_MS)]);
    if (mine === switches) isSwitching.value = false;
  };

  // A stream that reconnects says its last target again, so one is acted on once.
  const heard = (next: FollowTarget): void => {
    const isNews = next.at !== heardAt && Date.now() - next.at < NEWS_MS;
    heardAt = next.at;
    if (isNews && next.place) return $nav().arrive(next.place);
    if (!next.key || !isNews) return;
    if (isHere(next.key)) show(next);
    else if (next.source === "claude") void switchTo(() => show(next));
  };

  const listen = (): void => {
    let source: EventSource | undefined;
    let retry = 0;
    // A restarting server can answer with its loading page, which closes an EventSource for good.
    const connect = (): void => {
      source = Stream.open("/api/follow/stream");
      source.addEventListener("follow", (event: MessageEvent<string>) => {
        const next = Json.parse(FollowTarget, event.data);
        if (next) heard(next);
        else console.error("The follow event carried a target that does not parse", event.data);
      });
      source.addEventListener("error", () => {
        if (source?.readyState === EventSource.CLOSED) retry = window.setTimeout(connect, RETRY_MS);
      });
    };
    connect();
    onScopeDispose(() => {
      window.clearTimeout(retry);
      source?.close();
    });
  };

  return { isSwitching, listen, opening, show };
});
