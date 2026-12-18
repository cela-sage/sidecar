import type { ArtifactFormat } from "../../../shared/types/artifact";
import type { ArtifactTask } from "../../../shared/types/workstream/state";
import { readArtifact, stripReviewLayer } from "../../utils/artifact/page";
import { Canvas } from "../../utils/canvas";
import { FramedPage } from "../../utils/frame";
import { Markdown } from "../../utils/markdown";
import { Notebooks } from "../../utils/notebook";
import { Versions } from "../../utils/version/repo";

interface Render {
  ds?: string;
  path: string;
  runnable?: boolean;
  task?: ArtifactTask;
  text: string;
  title: string;
}

const RENDER: Record<Exclude<ArtifactFormat, "media">, (input: Render) => Promise<string> | string> = {
  canvas: ({ path, text }) => Canvas.cover({ path, text }),
  html: ({ text }) => stripReviewLayer(text),
  md: ({ ds, task, text, title }) => Markdown.page({ ds, markdown: text, task, title }),
  ipynb: ({ ds, runnable, text, title }) => {
    const notebook = Notebooks.parse(text);
    if (!notebook)
      throw createError({ statusCode: 422, statusMessage: `'${title}' is not a notebook Sidecar can read` });
    return Notebooks.render({ ds, notebook, runnable, title });
  },
};

// The file on disk is rewritten by every rebuild, so a cached frame would show a stale page.
const PAGE_HEADERS = { "cache-control": "no-store", "content-type": "text/html; charset=utf-8" };

// A version comes through here as well, so a past page runs in the same sandbox, with the same agent, as the live one.
export default defineEventHandler(async (event): Promise<string> => {
  const slug = getRouterParam(event, "slug");
  if (!slug) throw createError({ statusCode: 400, statusMessage: "missing slug" });

  const source = await readArtifact(slug);
  if (!source || source.kind === "web" || source.format === "media")
    throw createError({ statusCode: 404, statusMessage: `no page matching '${slug}'` });

  setResponseHeaders(event, PAGE_HEADERS);
  const title = source.title || slug;
  const { cells, session, turn } = getQuery(event);
  const at = Number(turn) || 0;
  const runnable = cells !== "static";
  if (typeof session !== "string" || !session || !at)
    return FramedPage.page(
      event,
      await RENDER[source.format]({
        ds: source.ds,
        path: source.path,
        runnable,
        task: source.task,
        text: source.text,
        title,
      }),
    );
  const stored = await Versions.content({ key: session, path: source.path, turn: at });
  if (!stored.found) throw createError({ statusCode: 404, statusMessage: `no version t${at} of '${slug}'` });
  return FramedPage.page(
    event,
    await RENDER[source.format]({ ds: source.ds, path: source.path, task: source.task, text: stored.content, title }),
  );
});
