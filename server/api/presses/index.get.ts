import z from "zod";
import { PressClose, PressStore, PressVersions } from "~~/server/utils/press";
import { route } from "~~/server/utils/route";
import type { PressBook } from "~~/shared/types/press";

const Query = z.object({ conversation: z.string().min(1) });

export default route({ query: Query }, async ({ query: { conversation } }): Promise<PressBook> => ({
  links: await PressClose.links(conversation),
  records: PressStore.all(conversation),
  versions: await PressVersions.of(conversation),
}));
