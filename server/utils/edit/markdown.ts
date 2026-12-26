import { Blocks, Proposals } from "../../../shared/utils/edit/index.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Edited } from "./html.ts";

interface ApplyInput {
  replacement: string;
  selection: string;
  text: string;
}

interface ResolveInput {
  action: "accept" | "revert";
  id: string;
  text: string;
}

const apply = ({ replacement, selection, text }: ApplyInput): Edited => {
  const next = replacement.trim();
  const old = selection.replace(/(?:\r?\n)+$/, "");
  if (!next || !old.trim()) throw new Refusal("An edit needs a paragraph and what replaces it");
  const pending = Proposals.find(text);
  const hits = Blocks.of(text).filter(
    (block) => block.text === old && !pending.some((one) => block.from < one.to && block.to > one.from),
  );
  const [hit] = hits;
  if (!hit) throw new Refusal("The paragraph has changed");
  if (hits.length > 1) throw new Refusal("That paragraph appears more than once");
  const id = Proposals.mint();
  const proposal = Proposals.format({ id, next, old });
  return { id, text: `${text.slice(0, hit.from)}${proposal}${text.slice(hit.to)}` };
};

const resolve = ({ action, id, text }: ResolveInput): Edited => {
  const found = Proposals.find(text).find((one) => one.id === id.trim());
  if (!found) throw new Refusal("That edit is not on the page");
  const kept = action === "accept" ? found.next : found.old;
  return { text: `${text.slice(0, found.from)}${kept}${text.slice(found.to)}` };
};

export const MarkdownEdits = { apply, resolve };
