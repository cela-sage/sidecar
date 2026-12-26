import { escape as escapeHtml } from "es-toolkit";
import type { ArtifactTask } from "../../../shared/types/workstream/state.ts";
import { pageCss } from "./css.ts";
import { Diagram } from "./diagram.ts";
import { bodyOf } from "./render.ts";

export const Markdown = {
  body: bodyOf,

  diagram: Diagram.whole,

  async page({ markdown, task, title }: Markdown.Page): Promise<string> {
    return Markdown.document({ body: await bodyOf(markdown, task), task, title });
  },

  document({ body, css = "", task, title }: Markdown.Document): string {
    const marked = task ? ` data-task="${task.state}"` : "";
    return [
      "<!doctype html>",
      '<html lang="en" data-theme="light">',
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${escapeHtml(title)}</title>`,
      `<style>${pageCss()}\n${css}</style>`,
      "</head>",
      `<body><main class="page"${marked}>${body}</main></body>`,
      "</html>",
    ].join("\n");
  },

  escape: escapeHtml,
};

export namespace Markdown {
  export interface Page {
    markdown: string;
    task?: ArtifactTask;
    title: string;
  }

  export interface Document {
    body: string;
    css?: string;
    task?: ArtifactTask;
    title: string;
  }
}
