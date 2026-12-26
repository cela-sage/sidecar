import type { SQLInputValue } from "node:sqlite";
import z from "zod";
import { sqlite } from "../../db/index.ts";

interface RowsAsk<S extends z.ZodType> {
  query: string;
  sql: string;
  params?: SQLInputValue[];
  schema: S;
}

export const readRows = <S extends z.ZodType>({ query, sql, params = [], schema }: RowsAsk<S>): z.output<S>[] =>
  sqlite()
    .prepare(sql)
    .all(...params)
    .flatMap((row) => {
      const parsed = schema.safeParse(row);
      if (parsed.success) return [parsed.data];
      console.error(`[search] a ${query} row does not parse, so it is left out`, z.prettifyError(parsed.error));
      return [];
    });
