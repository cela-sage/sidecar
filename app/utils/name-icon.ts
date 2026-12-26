import { ICONS, type IconName, type IconPath } from "@cela/design";
import { FaceIcon } from "~~/shared/utils/project";

export interface NameIconOptions {
  emoji?: string;
  icon?: string;
  name: string;
}

const FALLBACK: IconName = "layers";

const BY_EMOJI: [string[], IconName][] = [
  [["💞", "❤", "💕", "💖", "💗", "💓", "💘", "💝", "🩷", "♥"], "heart"],
  [["⚙", "🛠", "🔧", "🔨", "🪛"], "wrench"],
  [["🌿", "🍃", "🌱", "🌳", "🌲", "🍀", "🌾"], "leaf"],
  [["✈", "🛫", "🛬", "🧳"], "plane"],
  [["🧭", "🗺", "🌍", "🌎", "🌏", "🌐"], "globe"],
  [["💡", "🧠"], "lightbulb"],
  [["📚", "📖", "🎓"], "bookText"],
  [["🎨"], "palette"],
  [["🖼"], "fileImage"],
  [["🗂", "📁", "📂"], "folderTree"],
  [["📱"], "appWindow"],
  [["💻", "🖥", "⌨"], "code"],
  [["🤖", "✨"], "spark"],
  [["⚡"], "zap"],
  [["🐛", "🐞"], "bug"],
  [["🔒", "🔐"], "lock"],
  [["🔑"], "key"],
  [["📋"], "clipboardCheck"],
  [["⏰", "⏱", "🕐"], "clock"],
  [["☕"], "coffee"],
  [["🌙"], "moon"],
  [["☀", "🌞"], "sun"],
  [["🚩"], "flag"],
  [["💬", "🗨"], "message"],
  [["👥", "👫"], "users"],
  [["👤"], "user"],
  [["💳", "💰", "💵", "💶", "🏦"], "creditCard"],
  [["🔍", "🔎"], "search"],
  [["📝", "✏", "✍"], "pencil"],
  [["📄", "📃"], "fileText"],
  [["🎫", "🎟"], "ticket"],
  [["📦"], "archive"],
];

const BY_WORDS: [RegExp, IconName][] = [
  [/\b(ai|agents?|ml|models?)\b/, "spark"],
  [/\b(engineering|infra|infrastructure|platform|devs?|developers?|development|code|backend|frontend)\b/, "code"],
  [/\b(product|design|ux|ui)\b/, "appWindow"],
  [/\b(marketing|growth|brand|content|seo)\b/, "globe"],
  [/\b(sales|customers?|success|support)\b/, "users"],
  [/\b(finance|billing|money|accounting)\b/, "creditCard"],
  [/\b(operations|ops|admin)\b/, "wrench"],
  [/\b(compliance|legal|security|risk)\b/, "clipboardCheck"],
  [/\b(research|learning|data)\b/, "lightbulb"],
  [/\b(jobs?|work|career|clients?|freelance|practice|hiring|interviews?)\b/, "ticket"],
  [/\b(home|house|family|private|personal|life|health)\b/, "heart"],
  [/\b(trips?|travel|holidays?|vacations?)\b/, "plane"],
  [/\b(plans?|planning|planner|roadmap|schedule|calendar)\b/, "listChecks"],
  [/\b(tech|technology|systems?|hardware|devices?)\b/, "cpu"],
];

const isIcon = (name: string): name is IconName => Object.hasOwn(ICONS, name);

const ofEmoji = (emoji: string): IconName | undefined => {
  const bare = emoji.replace(/️/g, "").trim();
  return BY_EMOJI.find(([marks]) => marks.includes(bare))?.[1];
};

const of = (name: string): IconName => {
  const words = name.toLowerCase();
  return BY_WORDS.find(([pattern]) => pattern.test(words))?.[1] ?? FALLBACK;
};

const pick = ({ emoji, icon, name }: NameIconOptions): IconName | IconPath => {
  if (icon && (isIcon(icon) || FaceIcon.isDrawn(icon))) return icon;
  const hint = emoji || icon;
  return (hint && ofEmoji(hint)) || of(name);
};

const names = (): IconName[] => Object.keys(ICONS).filter(isIcon);

export const NameIcon = { isIcon, names, pick };
