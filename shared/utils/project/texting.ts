const AFTER_THE_PICK = new Set(["name", "running"]);

/** Nobody has a voice until the step that picks one is over, so before that they all write in whole sentences. */
const hasVoice = (step = ""): boolean => AFTER_THE_PICK.has(step);

export const Texting = { hasVoice };
