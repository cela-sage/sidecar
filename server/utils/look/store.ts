import z from "zod";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { Documents } from "../../db/documents.ts";

const KIND = "look";

const Drawing = z.object({
  id: z.string(),
  object: z.string(),
  wear: z.string(),
});
export type Drawing = z.infer<typeof Drawing>;

const DomainLook = z.object({
  color: z.enum(Palette.COLORS),
  worn: Drawing.optional(),
  before: Drawing.optional(),
  drawn: z.array(Drawing).default([]),
});
export type DomainLook = z.infer<typeof DomainLook>;

export interface DomainAt {
  project: string;
  domain: string;
}

const keyOf = ({ project, domain }: DomainAt): string => `${project}/${domain.toLowerCase()}`;

const all = (): Map<string, DomainLook> =>
  new Map(Documents.all(KIND, DomainLook).map(({ key, value }) => [key, value]));

const get = (at: DomainAt): DomainLook | undefined => Documents.get({ kind: KIND, key: keyOf(at), schema: DomainLook });

const put = (at: DomainAt, value: DomainLook): void => Documents.put({ kind: KIND, key: keyOf(at), value });

const carry = ({ from, to }: { from: DomainAt; to: DomainAt }): void => {
  Documents.drop(KIND, keyOf(to));
  Documents.rekey({ kind: KIND, from: keyOf(from), to: keyOf(to) });
};

export const LookStore = { all, carry, get, keyOf, put };
