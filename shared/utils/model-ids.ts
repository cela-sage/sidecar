const FAMILIES = ["fable", "mythos", "opus", "sonnet", "haiku"] as const;

export type ModelKind = (typeof FAMILIES)[number];

interface ParsedModel {
  family: ModelKind;
  major: number;
  minor: number;
}

const ID = new RegExp(`^claude-(${FAMILIES.join("|")})-(\\d+)(?:-(\\d{1,2}))?(?:-\\d{8})?$`);

const parse = (id?: string): ParsedModel | undefined => {
  const match = id ? ID.exec(id) : undefined;
  const family = FAMILIES.find((one) => one === match?.[1]);
  return match && family ? { family, major: Number(match[2]), minor: Number(match[3] ?? 0) } : undefined;
};

const labelOf = (family: ModelKind): string => family.charAt(0).toUpperCase() + family.slice(1);

const nameOf = (id: string): string => {
  const one = parse(id);
  return one ? `${labelOf(one.family)} ${one.major}${one.minor ? `.${one.minor}` : ""}` : id;
};

export const ModelIds = { families: FAMILIES, labelOf, nameOf, parse };
