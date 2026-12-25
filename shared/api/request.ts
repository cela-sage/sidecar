import { type FetchOptions, ofetch } from "ofetch";

export interface RequestOptions {
  body?: object;
  headers?: Record<string, string>;
  keepalive?: boolean;
  method?: "DELETE" | "PATCH" | "POST" | "PUT";
  query?: object;
  signal?: AbortSignal;
}

// The app's token goes stale when the server restarts, so a write refused with 401 goes once more, after the app's new hello.
const AGAIN = { retry: 1, retryStatusCodes: [401] };

let server = ofetch;

/** Says how a program that isn't Sidecar's page reaches the server, before its first call. */
export const connect = (by: FetchOptions): void => {
  server = ofetch.create(by);
};

const sent = (options: RequestOptions): RequestOptions => ({ ...(options.method ? AGAIN : {}), ...options });

/** The one way to Sidecar's server. */
export const request = <T>(path: string, options: RequestOptions = {}): Promise<T> => server<T>(path, sent(options));

export const text = (path: string, options: RequestOptions = {}): Promise<string> =>
  server(path, { ...sent(options), responseType: "text" });

export const bytes = (path: string): Promise<ArrayBuffer> => server(path, { responseType: "arrayBuffer" });

/** The status a page answers with, a refusal included. */
export const statusOf = async (path: string): Promise<number> =>
  (await server.raw(path, { ignoreResponseError: true, responseType: "stream" })).status;

export type Lines = ReadableStream<Uint8Array>;

export interface Streaming<Asked extends object> {
  asked: Asked;
  signal: AbortSignal;
}

/** What the server writes line by line while a model answers. */
export const lines = (path: string, { asked, signal }: Streaming<object>): Promise<Lines> =>
  server(path, { ...sent({ body: asked, method: "POST", signal }), responseType: "stream" });

/** A path whose every part is encoded, so a key or a name never changes which route it reaches. */
export const route = (parts: TemplateStringsArray, ...values: (number | string)[]): string =>
  String.raw({ raw: parts }, ...values.map(encodeURIComponent));
