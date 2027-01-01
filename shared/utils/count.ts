const THOUSAND = 1000;
const MILLION = 1_000_000;

const tenth = (value: number): string => String(Math.round(value * 10) / 10);

const whole = (count: number): string => {
  if (count < THOUSAND) return String(count);
  return count < MILLION - THOUSAND / 2 ? `${Math.round(count / THOUSAND)}k` : `${tenth(count / MILLION)}M`;
};

const fine = (count: number): string =>
  count >= THOUSAND && count < 10 * THOUSAND ? `${tenth(count / THOUSAND)}k` : whole(count);

const money = (usd: number): string => `$${Math.max(usd, 0.01).toFixed(2)}`;

const paid = (amount: number, currency = "USD"): string =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" }).format(amount);

const gigabytes = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1024 ** 3))} GB`;

const megabytes = (bytes: number): string => `${Math.round(bytes / MILLION)} MB`;

const memory = (bytes: number): string => {
  const whole = Math.round(bytes / 1024 ** 2);
  return whole < 1024 ? `${whole} MB` : `${(bytes / 1024 ** 3).toFixed(1)} GB`;
};

const loaded = (bytes: number, total?: number): string =>
  total ? `${Math.round(Math.min(bytes, total) / MILLION)} of ${megabytes(total)}` : megabytes(bytes);

export const Count = { fine, gigabytes, loaded, memory, money, paid, whole };
