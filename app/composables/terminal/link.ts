import type { Terminal } from "@xterm/xterm";
import type { Ref, ShallowRef } from "vue";
import type { TerminalSize } from "~~/shared/types/terminal";

type LinkState = "connecting" | "open" | "closed";
type Sent = { kind: "input"; data: string } | ({ kind: "resize" } & TerminalSize);

export interface TerminalLinkOptions {
  path: string;
  take?: (data: string) => boolean;
  term: ShallowRef<Terminal | undefined>;
}

export interface TerminalLink {
  link: Ref<LinkState>;
  type: (data: string) => void;
}

/** Ties a terminal on screen to the one Sidecar's server holds. What `take` keeps for itself is not typed. */
export const useTerminalLink = ({ path, take, term }: TerminalLinkOptions): TerminalLink => {
  const link = ref<LinkState>("connecting");
  let socket: WebSocket | undefined;

  const send = (message: Sent): void => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  const type = (data: string): void => send({ kind: "input", data });

  onMounted(() => {
    const open = term.value;
    if (!open) return;
    socket = new WebSocket(TerminalPage.socketUrl(path));
    socket.addEventListener("open", () => {
      link.value = "open";
      send({ kind: "resize", cols: open.cols, rows: open.rows });
    });
    socket.addEventListener("close", () => (link.value = "closed"));
    socket.addEventListener("message", (event: MessageEvent<string>) => open.write(event.data));
    open.onData((data) => {
      if (!take?.(data)) type(data);
    });
    open.onBinary(type);
    open.onResize(({ cols, rows }) => send({ kind: "resize", cols, rows }));
  });

  onBeforeUnmount(() => socket?.close());

  return { link, type };
};
