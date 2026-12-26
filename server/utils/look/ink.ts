import "@cela/design/utils/ink-avatar";
import type { InkAvatarApi } from "@cela/design/utils/ink-avatar";

declare global {
  var InkAvatar: InkAvatarApi;
}

export const Ink = globalThis.InkAvatar;
