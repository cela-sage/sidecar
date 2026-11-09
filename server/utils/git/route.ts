import { createError, getRouterParam, type H3Event } from "h3";
import { cwdOf } from "../tree/index.ts";

export const gitConversationOf = (event: H3Event): { cwd: string; key: string } => {
  const key = getRouterParam(event, "key") || "";
  const cwd = cwdOf(key);
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  return { cwd, key };
};
