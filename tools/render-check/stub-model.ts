import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export interface StubModel {
  url: string;
  held: () => number;
  hold: () => () => void;
  close: () => void;
}

const REPLY = "ok";

const message = (model: string): object => ({
  id: "msg_stub",
  type: "message",
  role: "assistant",
  model,
  content: [{ type: "text", text: REPLY }],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
});

const stream = (res: ServerResponse, model: string): void => {
  const opening = { ...message(model), content: [], stop_reason: null };
  const events: [string, object][] = [
    ["message_start", { message: opening }],
    ["content_block_start", { index: 0, content_block: { type: "text", text: "" } }],
    ["content_block_delta", { index: 0, delta: { type: "text_delta", text: REPLY } }],
    ["content_block_stop", { index: 0 }],
    ["message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }],
    ["message_stop", {}],
  ];
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const [type, body] of events) res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`);
  res.end();
};

const bodyOf = async (req: IncomingMessage): Promise<{ model?: string; stream?: boolean }> => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}") as { model?: string; stream?: boolean };
};

const start = async (): Promise<StubModel> => {
  let gate: Promise<void> | undefined;
  let waiting = 0;
  const server = createServer(async (req, res) => {
    const json = (status: number, body: object): void => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const path = req.url ?? "";
    if (!path.startsWith("/v1/messages")) return json(404, { type: "error", error: { type: "not_found_error", message: path } });
    const body = await bodyOf(req);
    if (path.startsWith("/v1/messages/count_tokens")) return json(200, { input_tokens: 1 });
    const model = body.model ?? "stub";
    waiting += 1;
    await gate;
    waiting -= 1;
    if (res.destroyed) return undefined;
    return body.stream ? stream(res, model) : json(200, message(model));
  });
  await new Promise<void>((done) => server.listen(0, "localhost", done));
  const address = server.address();
  return {
    url: `http://localhost:${typeof address === "object" && address ? address.port : 0}`,
    held: () => waiting,
    hold: () => {
      let release = (): void => {};
      gate = new Promise((done) => (release = done));
      return () => {
        gate = undefined;
        release();
      };
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
};

export const StubModel = { start };
