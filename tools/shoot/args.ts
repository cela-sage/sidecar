import { relative, resolve } from "node:path";
import z from "zod";

const checkout = resolve(import.meta.dirname, "../..");

const list = <T extends z.ZodType>(item: T): z.ZodPreprocess<z.ZodArray<T>> =>
  z.preprocess((text) => (typeof text === "string" ? text.split(",").filter(Boolean) : text), z.array(item).min(1));

const isOutside = (folder: string): boolean => relative(checkout, folder).startsWith("..");

export const ShootArgs = { isOutside, list };
