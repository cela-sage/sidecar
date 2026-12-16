import { listArtifacts } from "../../utils/artifact/page";
import { Etag } from "../../utils/etag";

export default defineEventHandler(async (event): Promise<string | undefined> =>
  Etag.json(event, await listArtifacts()),
);
