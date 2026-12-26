import tokens from "@cela/design/tokens.json" with { type: "json" };

export type Theme = "dark" | "light";

const color = (name: string, theme: Theme): string => {
  const value = tokens.color.tokens.find((one) => one.name === name)?.value;
  const found = typeof value === "string" ? value : value?.[theme];
  if (!found) throw new Error(`Ink has no colour ${name}`);
  return found;
};

export const InkTokens = { color };
