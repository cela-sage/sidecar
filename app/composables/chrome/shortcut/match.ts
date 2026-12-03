import { KEYS, type Key, type Mod, MODS } from "./keys";

export interface ParsedChord {
  key: Key;
  mods: ReadonlySet<Mod>;
}

export interface KeySnapshot {
  logical?: Key;
  mods: ReadonlySet<Mod>;
  physical?: Key;
}

const PUNCTUATION: Readonly<Record<string, Key>> = {
  "-": "Minus",
  ",": "Comma",
  ";": "Semicolon",
  ":": "Semicolon",
  "!": "Digit1",
  "?": "Slash",
  ".": "Period",
  "'": "Quote",
  '"': "Quote",
  "[": "BracketLeft",
  "]": "BracketRight",
  "{": "BracketLeft",
  "}": "BracketRight",
  "@": "Digit2",
  "*": "Digit8",
  "/": "Slash",
  "\\": "Backslash",
  "&": "Digit7",
  "#": "Digit3",
  "%": "Digit5",
  "`": "Backquote",
  "~": "Backquote",
  "+": "Equal",
  "<": "Comma",
  "=": "Equal",
  ">": "Period",
  "|": "Backslash",
  $: "Digit4",
  "^": "Digit6",
  _: "Minus",
  "(": "Digit9",
  ")": "Digit0",
};

const APPLE = /Mac|iPhone|iPad|iPod/.test(navigator.platform);

const isKey = (value: string): value is Key => KEYS.has(value);
const isMod = (value: string): value is Mod => MODS.some((mod) => mod === value);
const resolveMod = (mod: Mod): Mod => {
  if (mod !== "Mod") return mod;
  return APPLE ? "Meta" : "Ctrl";
};

export const parseCombo = (combo: string): ParsedChord[] | undefined => {
  const chords: ParsedChord[] = [];
  for (const raw of combo.trim().split(/\s+/)) {
    const parts = raw.split("+");
    const key = parts.pop();
    if (!key || !isKey(key)) return undefined;
    const mods = new Set<Mod>();
    for (const part of parts) {
      if (!isMod(part)) return undefined;
      mods.add(resolveMod(part));
    }
    chords.push({ key, mods });
  }
  return chords.length ? chords : undefined;
};

export const canonical = (chords: ParsedChord[]): string =>
  chords.map((chord) => [...MODS.filter((mod) => chord.mods.has(mod)), chord.key].join("+")).join(" ");

const logicalKey = ({ key }: KeyboardEvent): Key | undefined => {
  if (key === " ") return "Space";
  if (key.length !== 1) return isKey(key) ? key : undefined;
  const upper = key.toUpperCase();
  if (/[A-Z]/.test(upper) && isKey(upper)) return upper;
  const digit = `Digit${key}`;
  if (isKey(digit)) return digit;
  return PUNCTUATION[key];
};

const physicalKey = ({ code }: KeyboardEvent): Key | undefined => {
  const name = code.startsWith("Key") ? code.slice(3) : code;
  return isKey(name) ? name : undefined;
};

export const snapshot = (event: KeyboardEvent): KeySnapshot => {
  const mods = new Set<Mod>();
  if (event.altKey) mods.add("Alt");
  if (event.ctrlKey) mods.add("Ctrl");
  if (event.metaKey) mods.add("Meta");
  if (event.shiftKey) mods.add("Shift");
  return { logical: logicalKey(event), mods, physical: physicalKey(event) };
};

const sameMods = (a: ReadonlySet<Mod>, b: ReadonlySet<Mod>): boolean =>
  a.size === b.size && [...a].every((mod) => b.has(mod));

// Only Alt reads the physical key: Option rewrites the character, and elsewhere the physical name lands on the wrong printed key.
export const chordMatches = (chord: ParsedChord, snap: KeySnapshot): boolean => {
  if (!sameMods(chord.mods, snap.mods)) return false;
  return snap.logical === chord.key || (chord.mods.has("Alt") && snap.physical === chord.key);
};

export const firesWhileTyping = (chord: ParsedChord): boolean =>
  chord.key === "Escape" || [...chord.mods].some((mod) => mod !== "Shift");
