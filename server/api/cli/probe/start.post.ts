import { Probes } from "~~/server/utils/sessions/probes";

export default defineEventHandler((): { dir: string } => ({ dir: Probes.start() }));
