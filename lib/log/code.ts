import { createHmac } from "node:crypto";
import { CliSecret } from "../sidecar/secret.ts";

/** A name or a folder as a code that is the same each time on this Mac and says nothing anywhere else. */
const of = (name: string): string => createHmac("sha256", CliSecret.read()).update(name).digest("hex").slice(0, 8);

export const LogCode = { of };
