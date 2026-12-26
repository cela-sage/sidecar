import { createHmac } from "node:crypto";
import { CliSecret } from "../sidecar/secret.ts";

const of = (name: string): string => createHmac("sha256", CliSecret.read()).update(name).digest("hex").slice(0, 8);

export const LogCode = { of };
