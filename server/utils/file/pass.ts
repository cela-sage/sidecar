import { createHmac, timingSafeEqual } from "node:crypto";
import { CliSecret } from "../../../lib/sidecar/secret.ts";

/** Whose files are shown, a page's own or a conversation's. */
export type FilePassFor = { page: string } | { conversation: string };

// A framed page runs on no origin and its browser never says where it was opened from, so the address it was given is what tells it from a website.
const of = (whose: FilePassFor): string =>
  createHmac("sha256", CliSecret.read()).update(JSON.stringify(whose)).digest("base64url");

const fits = (whose: FilePassFor, pass: string): boolean => {
  const held = Buffer.from(of(whose));
  const sent = Buffer.from(pass);
  return held.length === sent.length && timingSafeEqual(held, sent);
};

export const FilePass = { fits, of };
