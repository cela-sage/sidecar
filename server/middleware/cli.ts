import { CliSecret } from "~~/lib/sidecar/secret";
import { refused } from "~~/server/utils/route";
import { OwnAgents } from "~~/server/utils/team/own";

const CLI = /^\/+api\/+cli(\/|$)/;
const HOOK = /^\/+api\/+cli\/+hook\//;

// A page on Sidecar's own origin sends what the app sends and no session reads as the user, so only the secret file tells the CLI apart.
export default defineEventHandler(async (event): Promise<void> => {
  const session = getRequestHeader(event, CliSecret.SESSION);
  if (CLI.test(event.path) && !CliSecret.matches(getRequestHeader(event, CliSecret.HEADER)))
    throw createError({ statusCode: 403, statusMessage: "the CLI API answers Sidecar's CLI only" });
  if (session && !HOOK.test(event.path)) await OwnAgents.demand(session).catch(refused);
});
