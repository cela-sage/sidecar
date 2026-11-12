import { ipcRenderer } from "electron";
import { isObject } from "../../lib/text.ts";
import { agentSource } from "./generated/agent.ts";
import { sendPinches } from "./pinch.ts";

const IPC = "sidecar";

// Added to the page's own DOM so it runs in the real page's world, which the stripped CSP allows and the agent needs for history and navigation.
const inject = (): void => {
  const script = document.createElement("script");
  script.type = "module";
  script.textContent = agentSource;
  (document.head ?? document.documentElement).append(script);
  script.remove();
};

// The agent posts to its own window; this isolated-world listener carries those up to the host, and host messages back down.
window.addEventListener("message", (event: MessageEvent) => {
  const relay = isObject(event.data) ? event.data : undefined;
  if (relay?.sidecar === "up") ipcRenderer.sendToHost(IPC, relay.data);
});
ipcRenderer.on(IPC, (_event, payload: unknown) => {
  window.postMessage({ data: payload, sidecar: "down" }, "*");
});

if (document.documentElement) inject();
else document.addEventListener("DOMContentLoaded", inject, { once: true });
sendPinches();
