import type { CommentOffer } from "~/composables/useChrome";
import type { FrameAnchor, FrameHit, FrameMark, ViewBox } from "~/types/frame";
import {
  type AgentMessage,
  CHANNEL,
  type Envelope,
  type FindKey,
  type SidecarMessage,
  type WebHit,
  type WebKey,
  type WebSelection,
} from "~~/lib/web/page/protocol";
import type { WebArrival } from "~~/shared/types/web";

export interface WebAgentEvents {
  anchors: (anchors: FrameAnchor[]) => void;
  marks: (marks: FrameMark[]) => void;
  page: (how: WebArrival) => void;
}

export interface WebAgentOptions {
  deliver: (envelope: Envelope<SidecarMessage>) => void;
  events: WebAgentEvents;
  owner: () => { canAsk: boolean; slug: string };
  rect: () => DOMRect | undefined;
  scale: () => number;
}

export interface WebAgent {
  receive: (message: Envelope<AgentMessage>) => void;
}

export const useWebAgent = ({ deliver, events, owner, rect, scale }: WebAgentOptions): WebAgent => {
  const chrome = useChrome();
  const web = $web();
  const find = $find();
  const artifact = $artifact();
  const look = useTheme();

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

  const hitOf = (hit: WebHit): FrameHit | undefined => {
    const box = rect();
    if (!box) return undefined;
    const by = scale();
    return {
      ...hit,
      clip: clipOf(box),
      height: hit.height * by,
      page: web.page && Web.addressOf(web.page.url),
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

  // The down page says so while it parses, which lands before the agent is ready and before the load.
  const greet = (): void => {
    if (web.state === "starting") web.state = "live";
    post({ type: "hello" });
    post({ type: "arm", armed: chrome.comment.armed.value });
    post({ type: "theme", theme: look.theme.value });
    post({ type: "wide", wide: chrome.comment.wide.value });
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
    else if (key === "reload") web.reload();
    else if (key === "remove") web.removeAimed();
    else if (key === "undo") web.undoRemove();
    else if (key === "full") artifact.toggleFull();
    else if (key === "back") web.step(-1);
    else if (key === "forward") web.step(1);
    else if (key === "address") web.askAddress();
  };

  // A layout sent before the site heard the clear still carries the old pick, so it only moves a pick still held.
  const onLayout = (message: Extract<AgentMessage, { type: "layout" }>): void => {
    events.marks(message.marks);
    events.anchors(message.anchors);
    const picked = chrome.comment.pick.value && message.picked && hitOf(message.picked);
    if (picked) chrome.comment.select(picked);
    if (chrome.comment.spot.value) return;
    const hot = message.hot && hitOf(message.hot);
    if (hot) chrome.comment.light(ringOf(hot));
    else if (!picked) chrome.comment.light(undefined);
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
    pick: ({ hit }) => {
      if (chrome.comment.spot.value) return;
      const found = hitOf(hit);
      if (found) chrome.comment.compose(found, owner());
    },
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
  watch(chrome.comment.pick, (hit) => {
    if (!hit) post({ type: "clear" });
  });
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
