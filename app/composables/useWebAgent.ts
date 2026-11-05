import type { CommentOffer } from "~/composables/useChrome";
import type { FrameAnchor, FrameHit, FrameMark, ViewBox } from "~/types/frame";
import {
  type AgentMessage,
  CHANNEL,
  type Envelope,
  type FindKey,
  type SidecarMessage,
  TOP_EDGE,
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
  locate: (to: string) => string | undefined;
  owner: () => { canAsk: boolean; slug: string };
  realUrl: (raw: string) => string | undefined;
  rect: () => DOMRect | undefined;
  scale: () => number;
}

export interface WebAgent {
  greet: () => void;
  receive: (message: Envelope<AgentMessage>) => void;
}

export function useWebAgent({ deliver, events, locate, owner, realUrl, rect, scale }: WebAgentOptions): WebAgent {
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

  function post(message: SidecarMessage): void {
    deliver({ ...message, channel: CHANNEL } satisfies Envelope<SidecarMessage>);
  }

  // The page scrolls itself, so the frame's own box is all of it that can be on screen; grown, nothing floats over it.
  function clipOf(box: DOMRect): ViewBox {
    return {
      bottom: Math.min(box.bottom, window.innerHeight),
      left: box.left,
      right: box.right,
      top: artifact.isFull ? box.top : Math.max(box.top, chrome.frame.insets.value.top),
    };
  }

  function hitOf(hit: WebHit): FrameHit | undefined {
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
  }

  let offered: CommentOffer | undefined;

  function onSelect(selection?: WebSelection): void {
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
  }

  // The down page says so while it parses, which lands before the agent is ready and before the load.
  function greet(): void {
    if (web.state === "starting") web.state = "live";
    post({ type: "hello" });
    post({ type: "arm", armed: chrome.comment.armed.value });
    post({ type: "theme", theme: look.theme.value });
    post({ type: "wide", wide: chrome.comment.wide.value });
  }

  function onKey(key: WebKey): void {
    if (key === "find" || key === "find-next" || key === "find-previous") SEEK[key]();
    else if (key === "comment") {
      if (chrome.comment.openOffer()) return;
      if (chrome.comment.armed.value) chrome.comment.disarm();
      else chrome.comment.arm();
    } else if (key === "escape" && !chrome.dismiss()) artifact.isFull = false;
    else if (key === "hold") chrome.comment.arm(true);
    else if (key === "wide" || key === "narrow") chrome.comment.widen(key === "wide");
    else if (key === "release") chrome.comment.release();
    else if (key === "reload") web.reload();
    else if (key === "remove") web.removeAimed();
    else if (key === "undo") web.undoRemove();
    else if (key === "full") artifact.toggleFull();
    else if (key === "back") web.step(-1);
    else if (key === "forward") web.step(1);
    else if (key === "address") web.askAddress();
  }

  function onLayout(message: Extract<AgentMessage, { type: "layout" }>): void {
    events.marks(message.marks);
    events.anchors(message.anchors);
    // A layout sent before the site heard the clear still carries the old pick, so it only moves a pick still held.
    const picked = chrome.comment.pick.value && message.picked && hitOf(message.picked);
    if (picked) chrome.comment.select(picked);
    if (chrome.comment.spot.value) return;
    const hot = message.hot && hitOf(message.hot);
    if (hot) chrome.comment.light(ringOf(hot));
    else if (!picked) chrome.comment.light(undefined);
  }

  function receive(message: Envelope<AgentMessage>): void {
    switch (message.type) {
      case "busy":
        web.isBusy = message.busy;
        return;
      case "down":
        web.state = "down";
        web.isBusy = false;
        return;
      case "key":
        onKey(message.key);
        return;
      case "layout":
        onLayout(message);
        return;
      case "link":
        artifact.link = message.url && realUrl(message.url);
        return;
      case "top":
        artifact.isNearTop = message.near && (rect()?.top ?? TOP_EDGE) < TOP_EDGE;
        return;
      case "page": {
        const address = realUrl(message.page.url);
        if (!address) return;
        web.page = { icon: message.page.icon, title: message.page.title, url: address };
        events.page(message.how);
        return;
      }
      case "pick": {
        if (chrome.comment.spot.value) return;
        const hit = hitOf(message.hit);
        if (hit) chrome.comment.compose(hit, owner());
        return;
      }
      case "ready":
        greet();
        return;
      case "select":
        onSelect(message.selection);
    }
  }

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
      const to = locate(asked.to);
      if (!to) return;
      web.stepping = undefined;
      post({ type: "step", by: asked.by, to });
    },
  );

  return { greet, receive };
}
