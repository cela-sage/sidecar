import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { LeadPerson } from "~~/server/utils/person/lead";
import { Projects } from "~~/server/utils/project";
import { ownRoute, Param } from "~~/server/utils/route";
import { Voices } from "~~/shared/utils/project";

export default ownRoute(
  { key: Param, body: z.object({ voice: Voices.Picked }) },
  async ({ key, body }): Promise<void> => {
    const project = Projects.find(key);
    if (!project) throw new Refusal(`no project '${key}'`, 2);
    await LeadPerson.revoice({ project, voice: body.voice });
  },
);
