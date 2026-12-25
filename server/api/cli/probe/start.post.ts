import { Probes } from "~~/server/utils/conversation/process/probe";
import { route } from "~~/server/utils/route";

export default route({}, (): { dir: string } => ({ dir: Probes.start() }));
