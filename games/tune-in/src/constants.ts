// The dial is one scale from 0 (the left end) to 100 (the right end).

// Half-widths of the scoring slices around the target, inner to outer:
// a 4 in the middle 5, then 3s, then 2s, 25 wide in all. To be tuned in
// playtests.
export const SLICES = [2.5, 7.5, 12.5] as const;
export const SLICE_POINTS = [4, 3, 2] as const;
export const MAX_POINTS = 4;

// The target's centre stays far enough in that the whole band fits.
export const TARGET_MIN = 12.5;
export const TARGET_MAX = 87.5;

export const NEEDLE_START = 50;

export const VERSUS_GOALS = [5, 10, 15] as const;
export const COOP_ROUNDS = [5, 7, 10] as const;

export const MAX_END = 20;
export const MAX_CLUE = 30;
export const MAX_NAME = 16;

export const STORAGE_KEY = "tune-in:setup";
