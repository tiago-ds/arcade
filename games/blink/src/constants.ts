export const BEST_OF_OPTIONS = [1, 3, 5] as const;
export const DEFAULT_BEST_OF = 3;

// The wait before the signal is random within this range, in ms, so it can
// not be counted.
export const WAIT_MIN = 1500;
export const WAIT_MAX = 4500;

// Faster than this after the signal is a guess, not a reaction: it counts as
// a false start, as in athletics.
export const GUESS_LIMIT = 100;

// How long the slower player still has to press, so their time shows too.
export const LATE_WINDOW = 1000;

// A pause after each result, so a late, excited press does not skip it.
export const NEXT_LOCK = 600;
export const DONE_LOCK = 1000;

export const KEYS = { left: "KeyA", right: "KeyL" } as const;
export const KEY_LABELS = { left: "A", right: "L" } as const;
export const DEFAULT_NAMES = { left: "Left", right: "Right" } as const;

export const STORAGE_KEY = "blink:setup";
