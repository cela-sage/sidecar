import { Probes } from "~~/server/utils/conversation/process/probe";
import { route } from "~~/server/utils/route";

export default route({}, async (): Promise<{ dir: string }> => ({ dir: await Probes.start() }));
