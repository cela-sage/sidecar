import type { CommentHover, CommentOffer } from "~/composables/useChrome";
import type { FrameAnchor, FrameHit, FrameMark, ViewBox } from "~/types/frame";
import type { PageElement, PickBox } from "~~/shared/types/pick";
import {
  type AgentMessage,
  CHANNEL,
  type Envelope,
  type FindKey,
  type SidecarMessage,
  type WebHit,
  type WebKey,
  type WebOutline,
  type WebSelection,
} from "~~/lib/web/page/protocol";
import type { WebArrival } from "~~/shared/types/web";

export interface WebAgentEvents {
  anchors: (anchors: FrameAnchor[]) => void;
  marks: (marks: FrameMark[]) => void;
  page: (how: WebArrival) => void;
}

export interface WebAgentOptions {
  capture: (box: PickBox) => Promise<Blob | undefined>;
  deliver: (envelope: Envelope<SidecarMessage>) => void;
  events: WebAgentEvents;
  owner: () => { canAsk: boolean; slug: string };
  rect: () => DOMRect | undefined;
  scale: () => number;
}

export interface WebAgent {
  receive: (message: Envelope<AgentMessage>) => void;
}

export const useWebAgent = ({ capture, deliver, events, owner, rect, scale }: WebAgentOptions): WebAgent => {
  const chrome = useChrome();
  const web = $web();
  const find = $find();
  const artifact = $artifact();
  const prompt = $prompt();
  const comment = $comment();
  const look = useTheme();
  const shown = useFaceShown();
  const source = `web:${crypto.randomUUID()}`;

  const SEEK: Record<FindKey, () => boolean> = {
    find: () => find.open(),
    "find-next": () => find.step(1),
    "find-previous": () => find.step(-1),
  };

  const post = (message: SidecarMessage): void => {
    deliver({ ...message, channel: CHANNEL } satisfies Envelope<SidecarMessage>);
  };

  // The page scrolls itself, so the frame's own box is all of it that can be on screen; grown, nothing floats over it.
  const clipOf = (box: DOMRect): ViewBox => {
    return {
      bottom: Math.min(box.bottom, window.innerHeight),
      left: box.left,
      right: box.right,
      top: artifact.isFull ? box.top : Math.max(box.top, chrome.frame.insets.value.top),
    };
  };

  const address = (): string | undefined => web.page && Web.addressOf(web.page.url);

  const hitOf = (hit: WebHit): FrameHit | undefined => {
    const box = rect();
    if (!box) return undefined;
    const by = scale();
    return {
      ...hit,
      clip: clipOf(box),
      height: hit.height * by,
      page: address(),
      viewLeft: box.left + hit.left * by,
      viewTop: box.top + hit.top * by,
      width: hit.width * by,
    };
  };

  let offered: CommentOffer | undefined;

  const onSelect = (selection?: WebSelection): void => {
    const box = rect();
    const hit = selection && hitOf(selection.hit);
    const clip = box && clipOf(box);
    const by = scale();
    const end = selection &&
      box && {
        bottom: box.top + selection.end.bottom * by,
        left: box.left + selection.end.left * by,
        right: box.left + selection.end.right * by,
        top: box.top + selection.end.top * by,
      };
    chrome.comment.withdraw(offered);
    offered = undefined;
    if (!selection || !hit || !end || !clip || end.bottom < clip.top || end.top > clip.bottom) return;
    offered = { end, spot: spotOf({ hit, owner: owner(), quote: selection.quote }) };
    chrome.comment.offer(offered);
  };

  const outlined = computed(() =>
    prompt.picks.filter((pick) => pick.page === address()).map(({ id, selector }) => ({ id, selector })),
  );

  // The down page says so while it parses, which lands before the agent is ready and before the load.
  const greet = (): void => {
    if (web.state === "starting") web.state = "live";
    post({ type: "hello" });
    post({ type: "arm", armed: chrome.comment.armed.value });
    post({ type: "theme", theme: look.theme.value });
    post({ type: "wide", wide: chrome.comment.wide.value });
    post({ type: "outline", picks: outlined.value });
  };

  const ringOfOutline = ({ height, id, left, name, top, width }: WebOutline): CommentHover | undefined => {
    const hit = hitOf({ height, key: id, label: name, left, name, path: "", text: "", top, width });
    return hit && { ...ringOf(hit), label: name };
  };

  // The webview's own pixels, so the sidecar's ring over it never lands in the picture.
  const pictureOf = async (element: PageElement): Promise<string | undefined> => {
    const blob = await capture(element.box);
    if (!blob) return undefined;
    const saved = await Attachments.upload(new File([blob], `pick-${element.tag}.png`, { type: "image/png" }));
    Attachments.release([saved]);
    return saved.path;
  };

  const onPick = (element: PageElement, hit: WebHit): void => {
    const page = address();
    const { slug } = owner();
    const id = crypto.randomUUID();
    const anchor = slug
      ? { block: element.text, label: hit.label, page, quote: element.text, selector: element.selector, slug }
      : undefined;
    chrome.comment.compose({ ...element, anchor, id, page });
    prompt.picture(
      id,
      pictureOf(element).catch((error: unknown) => {
        console.error("[web] the pick's picture did not upload", error);
        return undefined;
      }),
    );
  };

  const onKey = (key: WebKey): void => {
    if (key === "find" || key === "find-next" || key === "find-previous") SEEK[key]();
    else if (key === "comment") {
      if (chrome.comment.openOffer()) return;
      if (chrome.comment.armed.value) chrome.comment.disarm();
      else chrome.comment.arm();
    } else if (key === "escape" && !chrome.dismiss()) artifact.isFull = false;
    else if (key === "hold") chrome.comment.arm(true);
    else if (key === "wide" || key === "narrow") chrome.comment.widen(key === "wide");
    else if (key === "release") chrome.comment.release();
    else if (key === "search") $search().open();
    else if (key === "prompt") $quickPrompt().open();
    else if (key === "reload") web.reload();
    else if (key === "remove") web.removeAimed();
    else if (key === "undo") web.undoRemove();
    else if (key === "full") artifact.toggleFull();
    else if (key === "back") web.step(-1);
    else if (key === "forward") web.step(1);
    else if (key === "address") web.askAddress();
  };

  let isLit = false;

  const onLayout = (message: Extract<AgentMessage, { type: "layout" }>): void => {
    events.marks(message.marks);
    events.anchors(message.anchors);
    comment.outline(source, shown.value ? message.outlines.flatMap((one) => ringOfOutline(one) ?? []) : []);
    const hot = shown.value && message.hot && hitOf(message.hot);
    if (hot) chrome.comment.light({ ...ringOf(hot), label: message.hot?.name ?? hot.label });
    else if (isLit) chrome.comment.light(undefined);
    isLit = !!hot;
  };

  const HANDLERS: { [K in AgentMessage["type"]]: (message: Extract<AgentMessage, { type: K }>) => void } = {
    busy: ({ busy }) => {
      web.isBusy = busy;
    },
    down: () => {
      web.state = "down";
      web.isBusy = false;
    },
    key: ({ key }) => onKey(key),
    layout: onLayout,
    link: ({ url }) => {
      artifact.link = url || undefined;
    },
    page: ({ how, page }) => {
      web.page = { icon: page.icon, title: page.title, url: page.url };
      events.page(how);
    },
    pick: ({ element, hit }) => onPick(element, hit),
    ready: greet,
    select: ({ selection }) => onSelect(selection),
  };

  const dispatch = <K extends AgentMessage["type"]>(type: K, message: Extract<AgentMessage, { type: K }>): void => {
    HANDLERS[type](message);
  };

  const receive = (message: Envelope<AgentMessage>): void => dispatch(message.type, message);

  watch(chrome.comment.armed, (armed) => post({ type: "arm", armed }));
  watch(look.theme, (theme) => post({ type: "theme", theme }));
  watch(chrome.comment.wide, (wide) => post({ type: "wide", wide }));
  watch(outlined, (picks) => post({ type: "outline", picks }));
  watch(shown, (on) => {
    if (on) post({ type: "outline", picks: outlined.value });
    else comment.outline(source, []);
  });
  onScopeDispose(() => comment.outline(source, []));
  watch(
    () => web.stepping,
    (asked) => {
      if (!asked) return;
      web.stepping = undefined;
      post({ type: "step", by: asked.by, to: asked.to });
    },
  );

  return { receive };
};
