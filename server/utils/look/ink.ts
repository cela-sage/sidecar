import "@cela/design/utils/ink-avatar";
import type { InkAvatarApi } from "@cela/design/utils/ink-avatar";

declare global {
  var InkAvatar: InkAvatarApi;
}

/** Ink's own avatar, which draws the faces on screen, so what the server settles of one is what the screen shows. */
export const Ink = globalThis.InkAvatar;
