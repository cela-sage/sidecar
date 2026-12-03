const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIGITS = Array.from({ length: 10 }, (_, digit) => `Digit${digit}`);
const FUNCTIONS = Array.from({ length: 12 }, (_, index) => `F${index + 1}`);
const NAMED = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Enter",
  "Escape",
  "Space",
  "Tab",
  "Backspace",
  "Delete",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Insert",
  "Slash",
  "Backslash",
  "Comma",
  "Period",
  "Semicolon",
  "Quote",
  "BracketLeft",
  "BracketRight",
  "Minus",
  "Equal",
  "Backquote",
] as const;

type Letter =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z";
type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type FunctionKey = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

// Named after the physical key, so `A` is the key printed A and never the character it emits.
export type Key = Letter | `Digit${Digit}` | `F${FunctionKey}` | (typeof NAMED)[number];
export const KEYS: ReadonlySet<string> = new Set([...LETTERS, ...DIGITS, ...FUNCTIONS, ...NAMED]);

// `Mod` resolves when a combo is read: Command on Apple, Control elsewhere.
export const MODS = ["Alt", "Ctrl", "Meta", "Mod", "Shift"] as const;
export type Mod = (typeof MODS)[number];

export const Layer = { Base: "Base", Modal: "Modal", Overlay: "Overlay", Surface: "Surface" } as const;
export type Layer = (typeof Layer)[keyof typeof Layer];
export const LAYER_ORDER: readonly Layer[] = [Layer.Modal, Layer.Overlay, Layer.Surface, Layer.Base];

export type Phase = "Down" | "Up";

export type Active = "Either" | "Focus" | "Hover";

type IsChord<S extends string> = S extends `${infer M}+${infer R}`
  ? M extends Mod
    ? IsChord<R>
    : false
  : S extends Key
    ? true
    : false;

// Enumerating every legal combo trips TS2590, so the string is parsed instead, which keeps sequences.
export type IsCombo<S extends string> = S extends `${infer H} ${infer T}`
  ? IsChord<H> extends true
    ? IsCombo<T>
    : false
  : IsChord<S>;
