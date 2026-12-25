import { createError } from "h3";
import { readArtifact } from "../artifact/page.ts";
import { NotebookFormat } from "./format.ts";
import { NotebookPage } from "./page.ts";
import { NotebookRuns } from "./runs.ts";

const pathOf = async (slug: string): Promise<string> => {
  const source = await readArtifact(slug);
  if (source?.format !== "ipynb")
    throw createError({ statusCode: 404, statusMessage: `no notebook matching '${slug}'` });
  return source.path;
};

export const Notebooks = {
  parse: NotebookFormat.parse,
  pathOf,
  render: NotebookPage.page,
  runs: NotebookRuns,
};
