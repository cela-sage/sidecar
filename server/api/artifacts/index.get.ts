import { listArtifacts } from "../../utils/artifacts";
import { Etag } from "../../utils/etag";

export default defineEventHandler(async (event): Promise<string | undefined> =>
  Etag.json(event, await listArtifacts()),
);
