import { isEqual } from "es-toolkit";
import type { ArtifactMeta } from "../../../../shared/types/artifact";
import * as Events from "../../../db/events.ts";
import { EventSweep } from "../sweep.ts";
import { listArtifacts } from "../../artifact/page.ts";

let told: ArtifactMeta[] | undefined;

const tell = async (): Promise<void> => {
  const now = await listArtifacts();
  if (isEqual(told, now)) return;
  told = now;
  Events.publish({ topic: "catalogue.changed", data: {} });
};

/** Looks at the catalogue whenever a page, a ticket or a comment may have moved it, and tells when it did. */
const sweep = EventSweep.of({
  topics: ["artifact.created", "task.changed"],
  run: tell,
  failure: "[artifacts] could not look at the catalogue",
  isReadOnly: true,
});

export const CatalogueNews = { sweep };
