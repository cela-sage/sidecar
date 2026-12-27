import {
  createError,
  defineEventHandler,
  getQuery,
  getRouterParams,
  readBody,
  type EventHandler,
  type EventHandlerRequest,
  type H3Event,
} from "h3";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import { OwnPage } from "./artifact/own-page.ts";
import { isKey } from "./conversation/list/paths.ts";

export type Asked<Asks extends z.ZodRawShape> = z.output<z.ZodObject<Asks>> & { event: H3Event };

export type Route<Answer> = EventHandler<EventHandlerRequest, Promise<Answer>>;

type Handle<Asks extends z.ZodRawShape, Answer> = (asked: Asked<Asks>) => Answer | Promise<Answer>;

export const Param = z.string();

export const SessionKey = z.string().toLowerCase().refine(isKey, "a session's 8-hex key");

const invalid = (error: z.ZodError): Error =>
  createError({ statusCode: 400, statusMessage: "Validation Error", message: error.message, data: error });

export const refused = (error: unknown): never => {
  if (error instanceof Refusal)
    throw createError({
      statusCode: 409,
      statusMessage: "refused",
      message: error.message,
      data: { code: error.code },
      cause: error,
    });
  throw error;
};

export const route = <Asks extends z.ZodRawShape, Answer>(asks: Asks, handle: Handle<Asks, Answer>): Route<Answer> => {
  const Ask = z.object(asks);
  const answer = async (event: H3Event): Promise<Answer> => {
    const given = {
      ...getRouterParams(event),
      ...("body" in asks ? { body: (await readBody<unknown>(event)) ?? {} } : {}),
      ...("query" in asks ? { query: getQuery(event) } : {}),
    };
    const read = Ask.safeParse(given);
    if (!read.success) throw invalid(read.error);
    return handle({ ...read.data, event });
  };
  return defineEventHandler((event) => answer(event).catch(refused));
};

const LIFE_MS = 60_000;

// The CLI gives up on an answer after five minutes of silence, and each 102 starts them again.
export const slowRoute = <Asks extends z.ZodRawShape, Answer>(
  asks: Asks,
  handle: Handle<Asks, Answer>,
): Route<Answer> => {
  const answer = route(asks, handle);
  return defineEventHandler((event) => {
    const life = setInterval(() => event.node.res.writeProcessing(), LIFE_MS);
    return answer(event).finally(() => clearInterval(life));
  });
};

export const ownRoute = <Asks extends z.ZodRawShape, Answer>(
  asks: Asks,
  handle: Handle<Asks, Answer>,
): Route<Answer> => {
  const answer = route(asks, handle);
  return defineEventHandler((event) => {
    OwnPage.demand(event);
    return answer(event);
  });
};
