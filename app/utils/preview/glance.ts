import type { ChatMedia } from "~/components/conversation/media.vue";
import type { Glance } from "~/stores/preview";

const kindOf = ({ kind, path }: ChatMedia): "picture" | "svg" | "video" => {
  if (kind === "video") return "video";
  return FileKind.extensionOf(path) === "svg" ? "svg" : "picture";
};

const of = (media: ChatMedia, byline?: string): Glance => ({
  kind: kindOf(media),
  path: media.path,
  src: media.src,
  title: FileKind.nameOf(media.path),
  ...filled({ byline }),
});

export const Glances = { of };
