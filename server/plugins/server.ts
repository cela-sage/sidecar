import { join } from "node:path";
import { configRoot, isLiveRoot, Sidecar } from "~~/lib/sidecar/paths.ts";
import { SidecarServer } from "~~/lib/sidecar/server.ts";

export default defineNitroPlugin(() => {
  if (!isLiveRoot() || SidecarServer.listeners().every((pid) => pid === process.pid)) return;
  console.error(
    `[server] the sidecar already runs on ${configRoot()} at ${SidecarServer.url}, so this server exits before it sweeps beside it. To try a change, start a throwaway server as "A throwaway server" in ${join(Sidecar.root(), "README.md")} says`,
  );
  process.exit(1);
});
