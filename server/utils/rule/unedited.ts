import { createHash } from "node:crypto";
import z from "zod";
import { type RuleAddress, type RuleMove, RuleStore } from "../../../lib/rule/store.ts";
import { Documents } from "../../db/documents.ts";

const KIND = "rule-unedited";
const Mark = z.object({ hash: z.string() });

const keyOf = ({ domain, project, team }: RuleAddress): string =>
  [project, ...(domain ? ["domains", domain] : []), ...(team ? ["teams", team] : [])].join("/");

const hashOf = (address: RuleAddress): string =>
  createHash("sha256").update(RuleStore.read(address).text).digest("hex");

const mark = (address: RuleAddress): void => {
  if (!RuleStore.isBlank(address)) Documents.put({ kind: KIND, key: keyOf(address), value: { hash: hashOf(address) } });
};

const is = (address: RuleAddress): boolean =>
  Documents.get({ kind: KIND, key: keyOf(address), schema: Mark })?.hash === hashOf(address);

const carry = ({ from, to }: RuleMove): void => {
  Documents.drop(KIND, keyOf(to));
  Documents.rekey({ kind: KIND, from: keyOf(from), to: keyOf(to) });
};

export const UneditedRules = { carry, is, keyOf, mark };
