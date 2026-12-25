import { Proposals } from "../../../shared/utils/edit/index.ts";
import { oneLine } from "../../../shared/utils/text.ts";
import { RV_LAYER_START } from "../comment/seed.ts";
import { Html, type HtmlDocument, type HtmlElement, type HtmlSpan } from "../html.ts";

export type ArtifactEditFail = "ambiguous" | "invalid" | "not-found" | "stale";

export type ArtifactEditOutcome = { html: string; id?: string; ok: true } | { ok: false; reason: ArtifactEditFail };

export interface ApplyEditInput {
  html: string;
  path: string;
  replacement: string;
  selection: string;
}

export interface ResolveEditInput {
  action: "accept" | "revert";
  html: string;
  id: string;
}

interface Step {
  id?: string;
  nth?: number;
  tag?: string;
}

const STEP = /^([a-z][^\s:>]*)(?::nth-of-type\((\d+)\))?$/i;
const ESCAPED = /\\(?:([0-9a-f]{1,6})\s?|(.))/gi;

const unescapeCss = (raw: string): string =>
  raw.replace(ESCAPED, (_, code: string | undefined, char: string) =>
    code ? String.fromCodePoint(Number.parseInt(code, 16)) : char,
  );

const stepOf = (part: string): Step | undefined => {
  if (part.startsWith("#")) return { id: unescapeCss(part.slice(1)) };
  const [, tag, nth] = STEP.exec(part) ?? [];
  return tag ? { nth: nth ? Number(nth) : undefined, tag: tag.toLowerCase() } : undefined;
};

const under = (parents: HtmlElement[], { nth, tag }: Step): HtmlElement[] =>
  parents.flatMap((parent) => {
    const kin = Html.childrenOf(parent).filter((el) => el.tagName.toLowerCase() === tag);
    return nth ? kin.slice(nth - 1, nth) : kin;
  });

// The page writes a path from the nearest id, and from the top of the body where nothing on the way has one.
const elementsAt = (page: HtmlDocument, path: string): HtmlElement[] => {
  const body = Html.bodyOf(page);
  let found = body ? [body] : [];
  for (const part of path.split(" > ")) {
    const step = stepOf(part);
    if (!step) return [];
    found = step.id ? Html.elementsIn(page).filter((el) => Html.attributeOf(el, "id") === step.id) : under(found, step);
  }
  return found;
};

const pageOf = (html: string): { page: string; tail: string } => {
  const at = html.search(RV_LAYER_START);
  return at < 0 ? { page: html, tail: "" } : { page: html.slice(0, at), tail: html.slice(at) };
};

const escapeText = (text: string): string =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// An element with no end tag runs up to the next one, and the line break between them stays as written.
const wordsIn = (page: string, { from, to }: HtmlSpan): HtmlSpan => {
  const inner = page.slice(from, to);
  return { from: to - inner.trimStart().length, to: from + inner.trimEnd().length };
};

const marksOf = (id: string): { close: string; next: string; open: string } => ({
  close: "</ins>",
  next: `</del><ins data-sc-edit="${id}">`,
  open: `<del data-sc-edit="${id}">`,
});

export const applyArtifactEdit = ({ html, path, replacement, selection }: ApplyEditInput): ArtifactEditOutcome => {
  const guard = oneLine(selection);
  if (!path.trim() || !guard || !replacement) return { ok: false, reason: "invalid" };
  const { page, tail } = pageOf(html);
  const [el, twin] = elementsAt(Html.read(page), path.trim());
  if (twin) return { ok: false, reason: "ambiguous" };
  const inner = el && Html.innerOf(el);
  if (!inner) return { ok: false, reason: "not-found" };
  if (oneLine(Html.textOf(el)) !== guard) return { ok: false, reason: "stale" };
  const { from, to } = wordsIn(page, inner);
  const id = Proposals.mint();
  const { close, next, open } = marksOf(id);
  const proposal = `${open}${page.slice(from, to)}${next}${escapeText(replacement)}${close}`;
  return { html: `${page.slice(0, from)}${proposal}${page.slice(to)}${tail}`, id, ok: true };
};

// Found by the marks as they were written, because a browser reads some of them elsewhere, such as a <del> in a table row.
export const resolveArtifactEdit = ({ action, html, id: rawId }: ResolveEditInput): ArtifactEditOutcome => {
  const id = rawId.trim();
  if (!id) return { ok: false, reason: "invalid" };
  const { close, next, open } = marksOf(id);
  const from = html.indexOf(open);
  const middle = html.indexOf(next, from);
  const to = html.indexOf(close, middle);
  if (from < 0 || middle < 0 || to < 0) return { ok: false, reason: "not-found" };
  const kept = action === "accept" ? html.slice(middle + next.length, to) : html.slice(from + open.length, middle);
  return { html: `${html.slice(0, from)}${kept}${html.slice(to + close.length)}`, ok: true };
};
