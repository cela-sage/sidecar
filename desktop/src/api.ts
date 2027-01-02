import { Desktop } from "../../lib/desktop.ts";
import { Log, LogFault } from "../../lib/log/index.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { agent } from "../../shared/api/agent.ts";
import { claude } from "../../shared/api/claude.ts";
import { desktop } from "../../shared/api/desktop.ts";
import { follow } from "../../shared/api/follow.ts";
import { menuBar } from "../../shared/api/menu-bar.ts";
import { notice } from "../../shared/api/notice.ts";
import { connect } from "../../shared/api/request.ts";
import { Hello } from "./hello.ts";

// The server takes a write from Sidecar's own page alone, so the app's carries the two proofs the page's does.
connect({
  baseURL: SidecarServer.loopback,
  onRequest: async ({ options }) => {
    if (!options.method) return;
    const proof = await Hello.held();
    options.headers.set("origin", SidecarServer.loopback);
    if (proof) options.headers.set(Desktop.hello.header, proof);
  },
  onRequestError: ({ error }) => Log.note({ kind: "error", ...LogFault.of(error) }),
  onResponseError: ({ response }) => {
    if (response.status === 401) Hello.forget();
  },
});

export const api = { agent, claude, desktop, follow, menuBar, notice };
