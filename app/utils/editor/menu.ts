import { InkRegistry, type InkGroup, type InkName, type InkShape } from "../../../shared/utils/markdown/index.ts";
import { EditorCommand, type EditorKind } from "./commands.ts";

export interface EditorRow {
  group: InkGroup;
  icon: string;
  id: string;
  keys?: string;
  kind: EditorKind;
  label: string;
  line: string;
  preview: string;
}

export interface EditorRowSpot {
  height: number;
  row?: HTMLElement;
}

interface Variant {
  icon: string;
  keys?: string;
  label: string;
  preview: string;
}

const VARIANTS: Partial<Record<string, Variant>> = {
  h1: { icon: "heading1", keys: "#", label: "Heading 1", preview: "# Problem" },
  h2: { icon: "heading2", keys: "##", label: "Heading 2", preview: "## Problem" },
  h3: { icon: "heading3", keys: "###", label: "Heading 3", preview: "### Problem" },
  ul: { icon: "list", keys: "-", label: "Bulleted list", preview: "- Slash menu\n- Toolbar" },
  ol: { icon: "listOrdered", keys: "1.", label: "Numbered list", preview: "1. Slash menu\n2. Toolbar" },
};

const GROUPS: readonly InkGroup[] = ["Text", "Cards", "Drawings", "Inline"];

// The registry's summary is written for agents, so its syntax clause is cut for the person reading the menu.
const lineOf = (summary: string): string => {
  const cut = summary.search(/,[^,]*`/);
  const text = cut < 0 ? summary : summary.slice(0, cut);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
};

const rowsOf = (name: InkName): EditorRow[] => {
  const { example = "", slash, summary }: InkShape = InkRegistry.entries[name];
  if (!slash || !EditorCommand.isHeld(name)) return [];
  return EditorCommand.tagsOf(name).map((tag) => {
    const variant = tag ? VARIANTS[tag] : undefined;
    return {
      group: slash.group,
      icon: variant?.icon ?? slash.icon,
      id: tag ? `${name}:${tag}` : name,
      keys: variant?.keys ?? slash.keys,
      kind: { name, tag },
      label: variant?.label ?? slash.label,
      line: lineOf(summary),
      preview: variant?.preview ?? example,
    };
  });
};

const CATALOG = GROUPS.flatMap((group) =>
  InkRegistry.slashOf("documents").flatMap(({ name, slash }) => (slash.group === group ? rowsOf(name) : [])),
);

const isMatch = ({ kind, label }: EditorRow, query: string): boolean =>
  [label, kind.name, kind.tag ?? ""].some((word) => word.toLowerCase().includes(query));

const slash = (query: string): EditorRow[] => {
  const wanted = query.trim().toLowerCase();
  return wanted ? CATALOG.filter((row) => isMatch(row, wanted)) : CATALOG;
};

const turns = (): EditorRow[] => CATALOG.filter((row) => row.group === "Text" && EditorCommand.canTurn(row.kind));

const isKind = ({ kind }: EditorRow, other?: EditorKind): boolean =>
  !!other && kind.name === other.name && kind.tag === other.tag;

export const EditorMenu = { isKind, slash, turns };
