export interface RequestOptions {
  body?: object;
  headers?: Record<string, string>;
  keepalive?: boolean;
  method?: "DELETE" | "PATCH" | "POST" | "PUT";
  query?: object;
  responseType?: "arrayBuffer" | "stream" | "text";
  signal?: AbortSignal;
}

// The app's token goes stale when the server restarts, so a write refused with 401 goes once more, after the app's new hello.
const AGAIN = { retry: 1, retryStatusCodes: [401] };

/** The app's one way to its server. */
export const request = <T>(path: string, options: RequestOptions = {}): Promise<T> =>
  $fetch<T, string>(path, { ...(options.method ? AGAIN : {}), ...options });

/** The status a page answers with, a refusal included. */
export const statusOf = async (path: string): Promise<number> =>
  (await $fetch.raw(path, { ignoreResponseError: true, responseType: "stream" })).status;

export type Lines = ReadableStream<Uint8Array>;

export interface Streaming<Asked extends object> {
  asked: Asked;
  signal: AbortSignal;
}

/** What the server writes line by line while a model answers. */
export const lines = (path: string, { asked, signal }: Streaming<object>): Promise<Lines> =>
  request(path, { body: asked, method: "POST", responseType: "stream", signal });

/** A path whose every part is encoded, so a key or a name never changes which route it reaches. */
export const route = (parts: TemplateStringsArray, ...values: (number | string)[]): string =>
  String.raw({ raw: parts }, ...values.map(encodeURIComponent));
