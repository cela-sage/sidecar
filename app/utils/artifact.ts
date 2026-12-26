import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { LiveSession } from "~~/shared/types/conversation/status";

export interface ListedOptions {
  catalogue: ArtifactMeta[];
  session?: LiveSession;
}

const listedBy = ({ catalogue, session }: ListedOptions): ArtifactMeta[] => {
  const mine = new Set(session?.artifacts ?? []);
  return catalogue.filter((meta) => mine.has(meta.slug) && meta.kind !== "document");
};

const nameOf = (meta: ArtifactMeta): string => meta.title || deslug(meta.slug);

export const Artifacts = { listedBy, nameOf };
