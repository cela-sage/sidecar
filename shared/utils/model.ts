import { upperFirst } from "es-toolkit";

interface ParsedModel {
  family: string;
  major: number;
  minor: number;
}

const ID = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/;

const parse = (id?: string): ParsedModel | undefined => {
  const [, family, major, minor] = (id ? ID.exec(id) : undefined) ?? [];
  return family && major ? { family, major: Number(major), minor: Number(minor ?? 0) } : undefined;
};

const labelOf = (family: string): string => upperFirst(family);

// A bare family such as sonnet is Claude Code's alias for that family's newest model, so it reads as the family's name.
const nameOf = (id: string): string => {
  const one = parse(id);
  if (one) return `${labelOf(one.family)} ${one.major}${one.minor ? `.${one.minor}` : ""}`;
  return /^[a-z]+$/.test(id) ? labelOf(id) : id;
};

export const ModelIds = { labelOf, nameOf, parse };
