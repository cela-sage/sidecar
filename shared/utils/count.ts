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

/** What was paid in the account's own currency, with cents only where there are some: $312 or $12.40. */
const paid = (amount: number, currency = "USD"): string =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" }).format(amount);

const gigabytes = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1024 ** 3))} GB`;

const megabytes = (bytes: number): string => `${Math.round(bytes / MILLION)} MB`;

/** How much of a download is in: 84 of 340 MB. */
const loaded = (bytes: number, total?: number): string =>
  total ? `${Math.round(Math.min(bytes, total) / MILLION)} of ${megabytes(total)}` : megabytes(bytes);

/** How many tokens, how much money or how much disk, as a line says it. */
export const Count = { fine, gigabytes, loaded, money, paid, whole };
