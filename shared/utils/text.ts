const AND = new Intl.ListFormat("en-GB", { type: "conjunction" });

export const andList = (names: string[]): string => AND.format(names);

export const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? "" : "s"}`;

export const gigabytes = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1024 ** 3))} GB`;

export const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

export const clip = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export const shortSha = (sha: string): string => sha.slice(0, 7);

export const mintId = (chars: number): string => crypto.randomUUID().replaceAll("-", "").slice(0, chars);

/** Flattens first: a prompt's newlines would otherwise survive into a one-line label. */
export const shorten = (text: string, max: number): string => clip(oneLine(text), max);
