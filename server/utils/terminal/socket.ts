import { defineWebSocketHandler, type EventHandler } from "h3";
import z from "zod";
import { Desktop } from "../../../lib/desktop.ts";
import { Json } from "../../../lib/json.ts";
import { TerminalSize } from "../../../shared/types/terminal.ts";
import { OwnPage } from "../artifact/own-page.ts";
import type { TerminalViewer } from "./wire.ts";

/** Terminals a page can open by id, each answering for its own keys and size. */
export interface TerminalDesk {
  join: (id: string, viewer: TerminalViewer) => boolean;
  leave: (id: string, viewer: TerminalViewer) => void;
  resize: (id: string, size: TerminalSize) => void;
  write: (id: string, data: string) => void;
}

const Sent = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("input"), data: z.string() }),
  TerminalSize.extend({ kind: z.literal("resize") }),
]);

const NOT_THERE = 1008;

/** The socket of one terminal, whose id ends its path. Only Sidecar's own page may open it. */
export const terminalSocket = (desk: TerminalDesk): EventHandler => {
  const watching = new Map<string, { id: string; viewer: TerminalViewer }>();
  return defineWebSocketHandler({
    upgrade(request) {
      const verdict = OwnPage.verdictOf({
        host: new URL(request.url).host,
        origin: request.headers.get("origin") ?? undefined,
        token: request.headers.get(Desktop.hello.header) ?? undefined,
      });
      if (verdict === "stale")
        throw new Response("Sidecar's server restarted, so the app says hello again", { status: 401 });
      if (verdict === "other") throw new Response("only Sidecar's own page can open a terminal", { status: 403 });
    },

    open(peer) {
      const id = decodeURIComponent(new URL(peer.request.url).pathname.split("/").at(-1) ?? "");
      const viewer: TerminalViewer = {
        send: (data) => peer.send(data),
        close: (code, reason) => peer.close(code, reason),
      };
      if (!desk.join(id, viewer)) return peer.close(NOT_THERE, "no such terminal");
      watching.set(peer.id, { id, viewer });
    },

    message(peer, message) {
      const at = watching.get(peer.id);
      const sent = Sent.safeParse(Json.of(message.text()));
      if (!at || !sent.success) return;
      if (sent.data.kind === "input") return desk.write(at.id, sent.data.data);
      desk.resize(at.id, sent.data);
    },

    close(peer) {
      const at = watching.get(peer.id);
      watching.delete(peer.id);
      if (at) desk.leave(at.id, at.viewer);
    },
  });
};
