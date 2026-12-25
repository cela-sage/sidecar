const THOUSAND = 1000;
const MILLION = 1_000_000;

const tenth = (value: number): string => String(Math.round(value * 10) / 10);

/** 820, 12k or 1.2M. */
const whole = (count: number): string => {
  if (count < THOUSAND) return String(count);
  return count < MILLION - THOUSAND / 2 ? `${Math.round(count / THOUSAND)}k` : `${tenth(count / MILLION)}M`;
};

/** The same with a tenth where it still says something: 4.2k. */
const fine = (count: number): string =>
  count >= THOUSAND && count < 10 * THOUSAND ? `${tenth(count / THOUSAND)}k` : whole(count);

const money = (usd: number): string => `$${Math.max(usd, 0.01).toFixed(2)}`;

const gigabytes = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1024 ** 3))} GB`;

/** How many tokens, how much money or how much disk, as a line says it. */
export const Count = { fine, gigabytes, money, whole };
