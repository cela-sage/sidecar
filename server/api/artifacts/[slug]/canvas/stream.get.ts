import { Canvas } from "~~/server/utils/canvas";
import { Watched } from "~~/server/utils/file/watch";
import type { CanvasChange } from "~~/shared/types/canvas";

export default defineEventHandler(async (event): Promise<void> => {
  const slug = getRouterParam(event, "slug") ?? "";
  const { path } = await Canvas.source(slug);
  const stream = createEventStream(event);
  const releases = new Map<string, () => void>();
  const hashes = new Map<string, string>();

  const tell = (change: CanvasChange): void => void stream.push({ data: JSON.stringify(change), event: "changed" });

  const follow = async (at: string, file?: string): Promise<void> => {
    hashes.set(at, await Watched.signatureOf(at).catch(() => ""));
    const release = Watched.hold(at, ({ hash, isOwn }) => {
      if (hashes.get(at) === hash) return;
      hashes.set(at, hash);
      if (!file) void sync();
      if (!isOwn) tell({ file, hash });
    });
    releases.set(at, release);
  };

  const sync = async (): Promise<void> => {
    const { index } = await Canvas.source(slug).catch(() => ({ index: undefined }));
    if (!index) return;
    const listed = new Map(
      Object.keys(index.boards)
        .filter(Canvas.isName)
        .map((file) => [Canvas.fileOf(path, file), file]),
    );
    for (const [at, release] of releases)
      if (at !== path && !listed.has(at)) {
        release();
        releases.delete(at);
      }
    for (const [at, file] of listed) if (!releases.has(at)) await follow(at, file);
  };

  await follow(path);
  await sync();
  stream.onClosed(() => {
    for (const release of releases.values()) release();
  });
  void stream.push({ data: JSON.stringify({ hash: hashes.get(path) ?? "" }), event: "ready" });
  return stream.send();
});
