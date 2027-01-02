import type { ArtifactFormat } from "../../../../../shared/types/artifact";
import type { ArtifactTask } from "../../../../../shared/types/workstream/state";
import { readArtifact } from "../../../../utils/artifact/page";
import { FramedPage } from "../../../../utils/frame";
import { Markdown } from "../../../../utils/markdown";
import { Versions } from "../../../../utils/version/repo";

interface Render {
  task?: ArtifactTask;
  text: string;
  title: string;
}

const RENDER: Record<Exclude<ArtifactFormat, "media">, (input: Render) => Promise<string> | string> = {
  html: ({ text }) => text,
  md: ({ task, text, title }) => Markdown.page({ markdown: text, task, title }),
};

// The file on disk is rewritten by every rebuild, so a cached frame would show a stale page.
const PAGE_HEADERS = { "cache-control": "no-store", "content-type": "text/html; charset=utf-8" };

export default defineEventHandler(async (event): Promise<string> => {
  const slug = getRouterParam(event, "slug");
  if (!slug) throw createError({ statusCode: 400, statusMessage: "missing slug" });

  const source = await readArtifact(slug);
  if (!source || source.kind === "web" || source.format === "media")
    throw createError({ statusCode: 404, statusMessage: `no page matching '${slug}'` });

  setResponseHeaders(event, PAGE_HEADERS);
  const title = source.title || slug;
  const { session, turn } = getQuery(event);
  const at = Number(turn) || 0;
  if (typeof session !== "string" || !session || !at)
    return FramedPage.page(event, await RENDER[source.format]({ task: source.task, text: source.text, title }));
  const stored = await Versions.content({ key: session, path: source.path, turn: at });
  if (!stored.found) throw createError({ statusCode: 404, statusMessage: `no version t${at} of '${slug}'` });
  return FramedPage.page(event, await RENDER[source.format]({ task: source.task, text: stored.content, title }));
});
