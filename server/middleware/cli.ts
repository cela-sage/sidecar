import { CliSecret } from "~~/lib/sidecar/secret";

// A page on the sidecar's own origin sends what the app sends and no session reads as the user, so only the secret file tells the CLI apart.
export default defineEventHandler((event): void => {
  if (!/^\/+api\/+cli(\/|$)/.test(event.path)) return;
  if (CliSecret.matches(getRequestHeader(event, CliSecret.HEADER))) return;
  throw createError({ statusCode: 403, statusMessage: "the CLI API answers the sidecar CLI only" });
});
