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

const labelOf = (family: string): string => family.charAt(0).toUpperCase() + family.slice(1);

const nameOf = (id: string): string => {
  const one = parse(id);
  return one ? `${labelOf(one.family)} ${one.major}${one.minor ? `.${one.minor}` : ""}` : id;
};

export const ModelIds = { labelOf, nameOf, parse };
