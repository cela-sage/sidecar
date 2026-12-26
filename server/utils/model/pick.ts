const LONGEST_MS = 60_000;

const startedAt = new Map<string, number>();

const begin = (key: string): void => void startedAt.set(key, Date.now());

const end = (key: string): void => void startedAt.delete(key);

const isUnderWay = (key: string): boolean => Date.now() - (startedAt.get(key) ?? 0) < LONGEST_MS;

export const ModelPicks = { begin, end, isUnderWay };
