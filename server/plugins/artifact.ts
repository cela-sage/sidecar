import { mkdirSync, watch } from "node:fs";
import { join } from "node:path";
import * as Events from "~~/server/db/events.ts";
import { ArtifactLists } from "~~/lib/artifact/list.ts";
import { Sidecar } from "~~/lib/sidecar/paths.ts";
import { listArtifacts } from "~~/server/utils/artifact/page";
import { Watched } from "~~/server/utils/file/watch";

export default defineNitroPlugin((nitro) => {
  let seen: Set<string> | undefined;
  let offset = Events.end();

  // A conversation lists a page it may have written a moment ago, before the folder's watch reports it.
  const announce = async (key: string): Promise<void> => {
    const fresh = ArtifactLists.entries(key).filter((entry) => seen && !seen.has(entry));
    if (!seen || !fresh.length) return;
    for (const entry of fresh) seen.add(entry);
    Watched.forget(Sidecar.artifacts());
    for (const { kind, path, slug, title } of await listArtifacts()) {
      if (kind === "page" && fresh.includes(slug))
        Events.publish({ topic: "artifact.created", key, data: { slug, title, path } });
    }
  };

  const start = async (): Promise<void> => {
    try {
      const listed = await listArtifacts();
      seen = new Set(listed.map(({ slug }) => slug));
    } catch (error) {
      console.error("[artifacts] could not list the pages there at start", error);
    }
  };
  void start();

  // The app reads the catalogue as soon as these land, so the file they name is read again rather than waiting on the watch.
  const markWrites = (): void => {
    const slice = Events.read(offset, ["task.changed", "artifact.created"]);
    offset = slice.offset;
    for (const one of slice.events) {
      if (one.topic === "task.changed") Watched.wrote(join(Sidecar.artifacts(), `${one.data.slug}.md`));
      if (one.topic === "artifact.created") Watched.wrote(one.data.path);
    }
  };
  const stop = Events.subscribe(markWrites);

  mkdirSync(ArtifactLists.home(), { recursive: true });
  const watcher = watch(ArtifactLists.home(), (_, name) => {
    const key = ArtifactLists.keyOf(String(name ?? ""));
    if (key) announce(key).catch((error: unknown) => console.error(`[artifacts] could not announce for ${key}`, error));
  });
  watcher.on("error", (error) => {
    console.error("[artifacts] stopped watching the conversation lists", error);
    watcher.close();
  });
  nitro.hooks.hook("close", () => {
    watcher.close();
    stop();
  });
});
