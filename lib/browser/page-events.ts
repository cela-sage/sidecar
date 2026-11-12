import type { Cdp } from "./cdp.ts";

export interface PageEvent {
  kind: "exception" | "console-error" | "request-failed";
  detail: string;
}

export const wirePageEvents = (cdp: Cdp, events: PageEvent[]): void => {
  const urls = new Map<string, string>();

  cdp.on("Runtime.exceptionThrown", (params) => {
    const details = (params as { exceptionDetails?: { text?: string; exception?: { description?: string } } })
      .exceptionDetails;
    events.push({
      kind: "exception",
      detail: details?.exception?.description ?? details?.text ?? "unknown exception",
    });
  });

  cdp.on("Runtime.consoleAPICalled", (params) => {
    const typed = params as { type?: string; args?: { value?: unknown; description?: string }[] };
    if (typed.type !== "error") return;
    const text = (typed.args ?? [])
      .map((arg) => arg.description ?? String(arg.value ?? ""))
      .join(" ")
      .trim();
    events.push({ kind: "console-error", detail: text || "console.error with no arguments" });
  });

  cdp.on("Network.requestWillBeSent", (params) => {
    const typed = params as { requestId?: string; request?: { url?: string } };
    if (typed.requestId && typed.request?.url) urls.set(typed.requestId, typed.request.url);
  });

  cdp.on("Network.loadingFailed", (params) => {
    const typed = params as { requestId?: string; errorText?: string; canceled?: boolean };
    if (typed.canceled) return;
    const url = urls.get(typed.requestId ?? "") ?? "(unknown url)";
    events.push({ kind: "request-failed", detail: `${url} — ${typed.errorText ?? "load failed"}` });
  });

  cdp.on("Network.responseReceived", (params) => {
    const typed = params as { response?: { url?: string; status?: number } };
    const status = typed.response?.status ?? 0;
    if (status < 400) return;
    events.push({ kind: "request-failed", detail: `${typed.response?.url ?? "(unknown url)"} — HTTP ${status}` });
  });
};
