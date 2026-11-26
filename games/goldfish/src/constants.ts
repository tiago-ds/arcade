// Turn lengths on offer, in seconds.
export const TURN_SECONDS = [30, 45, 60] as const;
export const DEFAULT_SECONDS = 45;

// Words each player puts in the bowl.
export const MIN_WORDS = 2;
export const MAX_WORDS = 5;
export const DEFAULT_WORDS = 3;

// Two teams of at least 2, up to 12 in all.
export const MIN_TEAM = 2;
export const MAX_PLAYERS = 12;

export const ROUNDS = 3;

// When the bowl empties mid-turn, the giver keeps the time left for the next
// round, unless it is too little to be worth a turn.
export const CARRY_MIN_MS = 3000;

// The last seconds of a turn tick, and the fish hurries.
export const HURRY_SECONDS = 5;

export const SETUP_KEY = "goldfish:setup";
export const GAME_KEY = "goldfish:game";
