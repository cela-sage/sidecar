import type { ArtifactEditAction } from "../../../shared/types/artifact.ts";
import { applyArtifactEdit, resolveArtifactEdit, type Edited } from "./html.ts";
import { MarkdownEdits } from "./markdown.ts";

export type EditFormat = "html" | "md";

export interface EditInput {
  action: ArtifactEditAction;
  id: string;
  path: string;
  replacement: string;
  selection: string;
  text: string;
}

const ENGINES: Record<EditFormat, (input: EditInput) => Edited> = {
  html: (input) =>
    input.action === "apply"
      ? applyArtifactEdit({
          html: input.text,
          path: input.path,
          replacement: input.replacement,
          selection: input.selection,
        })
      : resolveArtifactEdit({ action: input.action, html: input.text, id: input.id }),
  md: (input) =>
    input.action === "apply"
      ? MarkdownEdits.apply({ replacement: input.replacement, selection: input.selection, text: input.text })
      : MarkdownEdits.resolve({ action: input.action, id: input.id, text: input.text }),
};

export const Edits = {
  run: (format: EditFormat, input: EditInput): Edited => ENGINES[format](input),
};
