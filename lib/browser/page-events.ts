import z from "zod";
import type { Cdp } from "./cdp.ts";

export interface PageEvent {
  kind: "exception" | "console-error" | "request-failed";
  detail: string;
}

export interface PageEventOptions<S extends z.ZodType> {
  cdp: Cdp;
  method: string;
  schema: S;
  handle: (params: z.output<S>) => void;
}

const Thrown = z.object({
  exceptionDetails: z
    .object({ text: z.string().optional(), exception: z.object({ description: z.string().optional() }).optional() })
    .optional(),
});
const Logged = z.object({
  type: z.string().optional(),
  args: z.array(z.object({ value: z.unknown().optional(), description: z.string().optional() })).optional(),
});
const Sent = z.object({
  requestId: z.string().optional(),
  request: z.object({ url: z.string().optional() }).optional(),
});
const Failed = z.object({
  requestId: z.string().optional(),
  errorText: z.string().optional(),
  canceled: z.boolean().optional(),
});
const Received = z.object({
  response: z.object({ url: z.string().optional(), status: z.number().optional() }).optional(),
});

const onEvent = <S extends z.ZodType>({ cdp, method, schema, handle }: PageEventOptions<S>): void =>
  cdp.on(method, (params) => {
    const parsed = schema.safeParse(params);
    if (parsed.success) handle(parsed.data);
    else console.error(`[check] Chrome sent a ${method} event that did not parse`);
  });

export const wirePageEvents = (cdp: Cdp, events: PageEvent[]): void => {
  const urls = new Map<string, string>();

  onEvent({
    cdp,
    method: "Runtime.exceptionThrown",
    schema: Thrown,
    handle: ({ exceptionDetails: details }) => {
      events.push({
        kind: "exception",
        detail: details?.exception?.description ?? details?.text ?? "unknown exception",
      });
    },
  });

  onEvent({
    cdp,
    method: "Runtime.consoleAPICalled",
    schema: Logged,
    handle: (typed) => {
      if (typed.type !== "error") return;
      const text = (typed.args ?? [])
        .map((arg) => arg.description ?? String(arg.value ?? ""))
        .join(" ")
        .trim();
      events.push({ kind: "console-error", detail: text || "console.error with no arguments" });
    },
  });

  onEvent({
    cdp,
    method: "Network.requestWillBeSent",
    schema: Sent,
    handle: (typed) => {
      if (typed.requestId && typed.request?.url) urls.set(typed.requestId, typed.request.url);
    },
  });

  onEvent({
    cdp,
    method: "Network.loadingFailed",
    schema: Failed,
    handle: (typed) => {
      if (typed.canceled) return;
      const url = urls.get(typed.requestId ?? "") ?? "(unknown url)";
      events.push({ kind: "request-failed", detail: `${url} — ${typed.errorText ?? "load failed"}` });
    },
  });

  onEvent({
    cdp,
    method: "Network.responseReceived",
    schema: Received,
    handle: (typed) => {
      const status = typed.response?.status ?? 0;
      if (status < 400) return;
      events.push({ kind: "request-failed", detail: `${typed.response?.url ?? "(unknown url)"} — HTTP ${status}` });
    },
  });
};
