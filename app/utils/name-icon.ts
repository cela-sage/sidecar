import { ICONS, type IconName } from "@cela/design";

export interface NameIconOptions {
  icon?: string;
  name: string;
}

const FALLBACK: IconName = "layers";

// A function's usual words pick its icon, the way a company names its departments.
const BY_WORDS: [RegExp, IconName][] = [
  [/\b(ai|agents?|ml|models?)\b/, "spark"],
  [/\b(engineering|infra\w*|platform|dev\w*|code|backend|frontend)\b/, "code"],
  [/\b(product|design|ux|ui)\b/, "appWindow"],
  [/\b(marketing|growth|brand|content|seo)\b/, "globe"],
  [/\b(sales|customers?|success|support)\b/, "users"],
  [/\b(finance|billing|money|accounting)\b/, "creditCard"],
  [/\b(operations|ops|admin)\b/, "wrench"],
  [/\b(compliance|legal|security|risk)\b/, "clipboardCheck"],
  [/\b(research|learning|data)\b/, "lightbulb"],
];

const isIcon = (name: string): name is IconName => Object.hasOwn(ICONS, name);

const of = (name: string): IconName => {
  const words = name.toLowerCase();
  return BY_WORDS.find(([pattern]) => pattern.test(words))?.[1] ?? FALLBACK;
};

// The user's pick when Ink has it, else the default the name picks.
const pick = ({ icon, name }: NameIconOptions): IconName => (icon && isIcon(icon) ? icon : of(name));

const names = (): IconName[] => Object.keys(ICONS).filter(isIcon);

export const NameIcon = { names, of, pick };
