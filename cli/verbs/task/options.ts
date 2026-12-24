import { Refusal } from "../../../lib/refusal.ts";

// A lone value with a comma and a space is several options run together, which would draw as one button that answers them all.
const of = (given: string[] = []): string[] => {
  if (given.length === 1 && given[0]?.includes(", "))
    throw new Refusal("--options got one value holding a comma and a space, so pass one --options per option", 2);
  const words = given.length === 1 ? (given[0] ?? "").split(",").map((one) => one.trim()) : [];
  const isShorthand = words.length > 1 && words.every((one) => !/\s/.test(one));
  return (isShorthand ? words : given).map((one) => one.trim()).filter(Boolean);
};

export const AskOptions = { of };
