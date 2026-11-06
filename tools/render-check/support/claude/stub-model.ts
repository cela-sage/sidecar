import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export interface ToolCall {
  name: string;
  input: object;
  when?: (asked: string) => boolean;
}

export interface Classified {
  action: string;
  seen: string;
}

export interface StubModel {
  url: string;
  classifyWith: (blocks: (asked: Classified) => boolean) => void;
  classified: () => Classified[];
  answer: (text: string) => void;
  callNext: (call: ToolCall) => void;
  held: () => number;
  hold: () => () => void;
  fail: (how: Failure | undefined) => void;
  read: () => string[][];
  requests: () => string[];
  close: () => void;
}

export type Failure = "reset" | "rate-limit";

const REPLY = "ok";

const message = (model: string, text = REPLY): object => ({
  id: "msg_stub",
  type: "message",
  role: "assistant",
  model,
  content: [{ type: "text", text }],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
});

const stream = (res: ServerResponse, model: string, text: string): void => {
  const opening = { ...message(model), content: [], stop_reason: null };
  const events: [string, object][] = [
    ["message_start", { message: opening }],
    ["content_block_start", { index: 0, content_block: { type: "text", text: "" } }],
    ["content_block_delta", { index: 0, delta: { type: "text_delta", text } }],
    ["content_block_stop", { index: 0 }],
    ["message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }],
    ["message_stop", {}],
  ];
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const [type, body] of events) res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`);
  res.end();
};

const calling = (res: ServerResponse, model: string, { name, input }: ToolCall): void => {
  const opening = { ...message(model), content: [], stop_reason: null };
  const events: [string, object][] = [
    ["message_start", { message: opening }],
    [
      "content_block_start",
      { index: 0, content_block: { type: "tool_use", id: `toolu_${Date.now()}`, name, input: {} } },
    ],
    ["content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify(input) } }],
    ["content_block_stop", { index: 0 }],
    ["message_delta", { delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { output_tokens: 1 } }],
    ["message_stop", {}],
  ];
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const [type, body] of events) res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`);
  res.end();
};

interface Asked {
  system?: unknown;
  model?: string;
  stream?: boolean;
  tools?: { name?: string }[];
  messages?: { content: string | { text?: string }[] }[];
}

const textsOf = ({ messages = [] }: Asked): string[] =>
  messages.flatMap(({ content }) =>
    typeof content === "string" ? [content] : content.flatMap(({ text }) => (text ? [text] : [])),
  );

const isClassifier = ({ system }: Asked): boolean =>
  JSON.stringify(system ?? "").includes("You are a security monitor");

const classifiedOf = ({ messages = [] }: Asked): Classified => {
  const seen = JSON.stringify(messages);
  const [first] = messages;
  const parts = first && typeof first.content !== "string" ? first.content : [];
  const action = parts[parts.findIndex(({ text }) => text === "</transcript>\n") - 1]?.text ?? seen;
  return { action, seen };
};

const bodyOf = async (req: IncomingMessage): Promise<Asked> => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}") as Asked;
};

const start = async (): Promise<StubModel> => {
  let gate: Promise<void> | undefined;
  let waiting = 0;
  const calls: ToolCall[] = [];
  const asked: string[][] = [];
  const requests: string[] = [];
  let reply = REPLY;
  let blocks: ((asked: Classified) => boolean) | undefined;
  let failing: Failure | undefined;
  const classified: Classified[] = [];
  const server = createServer(async (req, res) => {
    const json = (status: number, body: object): void => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const path = req.url ?? "";
    if (!path.startsWith("/v1/messages"))
      return json(404, { type: "error", error: { type: "not_found_error", message: path } });
    const body = await bodyOf(req);
    if (path.startsWith("/v1/messages/count_tokens")) return json(200, { input_tokens: 1 });
    if (blocks && isClassifier(body)) {
      const asked = classifiedOf(body);
      classified.push(asked);
      const text = blocks(asked)
        ? "<severity>90</severity><category>Data Exfiltration</category>"
        : "<severity>5</severity>";
      return json(200, message(body.model ?? "stub", text));
    }
    if (failing === "reset") return void req.socket.destroy();
    if (failing === "rate-limit") {
      return json(429, {
        type: "error",
        error: {
          type: "rate_limit_error",
          message: "Number of request tokens has exceeded your per-minute rate limit",
        },
      });
    }
    asked.push(textsOf(body));
    requests.push(JSON.stringify(body));
    const model = body.model ?? "stub";
    waiting += 1;
    await gate;
    waiting -= 1;
    if (res.destroyed) return undefined;
    const raw = JSON.stringify(body);
    const nextUp = calls.findIndex(({ name, when }) => body.tools?.some((one) => one.name === name) && (!when || when(raw)));
    const [call] = body.stream && nextUp >= 0 ? calls.splice(nextUp, 1) : [];
    if (call) return calling(res, model, call);
    return body.stream ? stream(res, model, reply) : json(200, message(model, reply));
  });
  await new Promise<void>((done) => server.listen(0, "localhost", done));
  const address = server.address();
  return {
    url: `http://localhost:${typeof address === "object" && address ? address.port : 0}`,
    classifyWith: (decide) => {
      blocks = decide;
    },
    classified: () => classified,
    answer: (text) => {
      reply = text;
    },
    callNext: (call) => void calls.push(call),
    fail: (how) => {
      failing = how;
    },
    held: () => waiting,
    hold: () => {
      let release = (): void => {};
      gate = new Promise((done) => (release = done));
      return () => {
        gate = undefined;
        release();
      };
    },
    read: () => asked,
    requests: () => requests,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
};

export const StubModel = { start };
