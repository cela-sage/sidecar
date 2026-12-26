import { chordMatches, firesWhileTyping, type KeySnapshot, snapshot } from "./match";
import { type Binding, bindingsRef, liveBindings } from "./registry";

const SEQUENCE_WINDOW_MS = 900;
const EDITABLE =
  'textarea, [contenteditable]:not([contenteditable="false"]), ' +
  "input:not([type=button]):not([type=checkbox]):not([type=color]):not([type=file])" +
  ":not([type=image]):not([type=radio]):not([type=range]):not([type=reset]):not([type=submit])";

let buffer: KeySnapshot[] = [];
let bufferTimer: ReturnType<typeof setTimeout> | undefined;

const clearBuffer = (): void => {
  buffer = [];
  clearTimeout(bufferTimer);
  bufferTimer = undefined;
};

const armBuffer = (): void => {
  clearTimeout(bufferTimer);
  bufferTimer = setTimeout(clearBuffer, SEQUENCE_WINDOW_MS);
};

const isTextEntry = (event: KeyboardEvent): boolean => {
  const [target] = event.composedPath();
  const element = target ?? event.target;
  return element instanceof HTMLElement && !!element.closest(EDITABLE);
};

const prefixOf = (binding: Binding, pressed: KeySnapshot[]): boolean =>
  pressed.every((snap, index) => {
    const chord = binding.chords[index];
    return !!chord && chordMatches(chord, snap);
  });

const run = (binding: Binding): boolean => {
  try {
    return binding.run() !== false;
  } catch (error) {
    console.error(`[shortcuts] ${binding.combo} threw`, error);
    return true;
  }
};

// A composing IME sends keydowns whose key means nothing, and AltGr is text entry.
const onKeyDown = (event: KeyboardEvent): void => {
  if (event.isComposing || event.getModifierState("AltGraph")) return;
  const pressed = [...buffer, snapshot(event)];
  const isTyping = isTextEntry(event);
  let prefixLives = false;
  for (const binding of liveBindings()) {
    if (!prefixOf(binding, pressed)) continue;
    if (binding.chords.length > pressed.length) {
      prefixLives = true;
      continue;
    }
    if (event.repeat && !binding.repeat) continue;
    const last = binding.chords.at(-1);
    if (isTyping && !binding.inInput && !(last && firesWhileTyping(last))) continue;
    if (!run(binding)) continue;
    event.preventDefault();
    clearBuffer();
    return;
  }
  if (!prefixLives) return clearBuffer();
  buffer = pressed;
  armBuffer();
};

const onVisibility = (): void => {
  if (document.hidden) clearBuffer();
};

let isListening = false;

export const attach = (): void => {
  if (isListening) return;
  isListening = true;
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("blur", clearBuffer);
  document.addEventListener("visibilitychange", onVisibility);
};

export const detachIfIdle = (): void => {
  if (!isListening || bindingsRef().value.length) return;
  isListening = false;
  document.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("blur", clearBuffer);
  document.removeEventListener("visibilitychange", onVisibility);
  clearBuffer();
};
