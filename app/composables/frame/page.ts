import { useEventListener } from "@vueuse/core";
import type { Maybe } from "~/composables/conversation/list";
import { isObject } from "~~/lib/text";
import { FRAMED_CHANNEL, type FramedTold } from "~~/lib/web/page/protocol";
import { FramedSaid } from "~~/lib/web/page/said";

type Said<K extends FramedSaid["type"]> = Extract<FramedSaid, { type: K }>;

export type FramedHandlers = { [K in FramedSaid["type"]]?: (said: Said<K>) => void };

export interface FramedPageOptions {
  fit: boolean;
  frame: Maybe<HTMLIFrameElement>;
}

export interface FramedPage {
  on: (handlers: FramedHandlers) => () => void;
  tell: (told: FramedTold) => void;
}

// The page's own script can post as its agent, so a message counts only from the frame held here and only once parsed.
export const useFramedPage = ({ fit, frame }: FramedPageOptions): FramedPage => {
  const look = useTheme();
  const listeners = new Set<FramedHandlers>();

  const tell = (told: FramedTold): void => {
    frame.value?.contentWindow?.postMessage({ ...told, channel: FRAMED_CHANNEL }, "*");
  };

  const on = (handlers: FramedHandlers): (() => void) => {
    listeners.add(handlers);
    return () => listeners.delete(handlers);
  };

  const dispatch = <K extends FramedSaid["type"]>(type: K, said: Said<K>): void => {
    for (const one of listeners) one[type]?.(said);
  };

  useEventListener(window, "message", (event: MessageEvent<unknown>) => {
    const own = frame.value?.contentWindow;
    if (!own || event.source !== own) return;
    const data = isObject(event.data) && event.data.channel === FRAMED_CHANNEL ? event.data : undefined;
    const said = data && FramedSaid.safeParse(data).data;
    if (!said) return;
    if (said.type === "ready") {
      tell({ type: "hello", fit });
      tell({ type: "theme", theme: look.theme.value });
    }
    dispatch(said.type, said);
  });

  watch(look.theme, (theme) => tell({ type: "theme", theme }));

  return { on, tell };
};
