import z from "zod";
import { Desktop } from "~~/lib/desktop";
import { Json } from "~~/lib/json";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { DockTabs, type DockViewer } from "~~/server/utils/dock";

const Size = z.object({ cols: z.number().int().min(2).max(500), rows: z.number().int().min(2).max(300) });
const Sent = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("input"), data: z.string() }),
  Size.extend({ kind: z.literal("resize") }),
]);

const watching = new Map<string, { id: string; viewer: DockViewer }>();

export default defineWebSocketHandler({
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
    const viewer: DockViewer = { send: (data) => peer.send(data), close: (code, reason) => peer.close(code, reason) };
    if (!DockTabs.join(id, viewer)) return peer.close(1008, "no such terminal");
    watching.set(peer.id, { id, viewer });
  },

  message(peer, message) {
    const at = watching.get(peer.id);
    const sent = Sent.safeParse(Json.of(message.text()));
    if (!at || !sent.success) return;
    if (sent.data.kind === "input") return DockTabs.write(at.id, sent.data.data);
    DockTabs.resize(at.id, sent.data);
  },

  close(peer) {
    const at = watching.get(peer.id);
    watching.delete(peer.id);
    if (at) DockTabs.leave(at.id, at.viewer);
  },
});
