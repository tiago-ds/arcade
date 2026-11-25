import type { BoardOptions, Rings } from "./board";

// Tuned with the board prototype: 288 chips, wide enough to tap on a tablet.
export const BOARD: BoardOptions = {
    columns: 24,
    rows: 12,
    lightest: 0.93,
    darkest: 0.32,
    chromaCap: 0.2,
};

// Ring radii in OKLab distance. On average they cover 5, 11 and 22 chips.
export const RINGS: Rings = [0.06, 0.11, 0.16];

export const ROUNDS = 5;
export const MAX_POINTS = ROUNDS * 3;

// How many words each clue takes, in order.
export const CLUE_WORDS = [1, 2];
