import { ArtifactFile } from "~~/server/utils/artifact/file";
import { Watched } from "~~/server/utils/file/watch";
import { Param, route } from "~~/server/utils/route";

// `ready` carries what the file is now, so a reader that reconnects after a change it missed still reloads.
export default route({ slug: Param }, async ({ slug, event }): Promise<void> => {
  const source = await ArtifactFile.demand(slug);
  const stream = createEventStream(event);
  let last = await Watched.signatureOf(source.path).catch(() => "");
  const release = Watched.hold(source.path, ({ hash, isOwn }) => {
    if (hash === last) return;
    last = hash;
    if (!isOwn) void stream.push({ data: JSON.stringify({ hash }), event: "changed" });
  });
  stream.onClosed(release);
  void stream.push({ data: JSON.stringify({ hash: last }), event: "ready" });
  return stream.send();
});
