// The game as plain data and pure steps. Screens read the state and call
// these to move on; nothing here touches the DOM.

import { Chip, buildBoard, pickSecret, pointsFor, ringOf } from "./board";
import { BOARD, CLUE_WORDS, RINGS, ROUNDS } from "./constants";

export type Phase =
    | "title"
    | "peek"
    | "clue"
    | "guess"
    | "reveal"
    | "end";

export type Round = {
    secret: Chip;
    clues: string[];
    // The pick after the first clue, and where it ended up after the second.
    first: Chip | null;
    final: Chip | null;
    ring: number;
    points: number;
};

export type State = {
    phase: Phase;
    players: [string, string];
    chips: Chip[];
    rounds: Round[];
};

export const initialState = (): State => ({
    phase: "title",
    players: ["", ""],
    chips: buildBoard(BOARD),
    rounds: [],
});

export const currentRound = (state: State): Round =>
    state.rounds[state.rounds.length - 1];

// Roles swap every round; player one gives the first clues.
// Which player gives the clues this round, and which guesses: 0 or 1.
// Names are looked up in the screens, so empty ones can follow the language.
export const cueGiver = (state: State): 0 | 1 =>
    ((state.rounds.length - 1) % 2) as 0 | 1;

export const guesser = (state: State): 0 | 1 =>
    (state.rounds.length % 2) as 0 | 1;

export const cluesGiven = (state: State): number =>
    currentRound(state).clues.length;

export const wordsNeeded = (state: State): number =>
    CLUE_WORDS[cluesGiven(state)];

export const total = (state: State): number =>
    state.rounds.reduce((sum, round) => sum + round.points, 0);

export const isLastRound = (state: State): boolean =>
    state.rounds.length === ROUNDS;

const newRound = (state: State): Round => {
    const used = new Set(state.rounds.map((round) => round.secret));
    const fresh = state.chips.filter((chip) => !used.has(chip));
    return {
        secret: pickSecret(fresh, BOARD.rows),
        clues: [],
        first: null,
        final: null,
        ring: 0,
        points: 0,
    };
};

const withRound = (state: State, change: Partial<Round>): State => ({
    ...state,
    rounds: [
        ...state.rounds.slice(0, -1),
        { ...currentRound(state), ...change },
    ],
});

export const start = (state: State, players: [string, string]): State => {
    const fresh = { ...state, players, rounds: [] };
    return { ...fresh, phase: "peek", rounds: [newRound(fresh)] };
};

export const peeked = (state: State): State => ({ ...state, phase: "clue" });

export const splitWords = (text: string): string[] =>
    text.trim().split(/\s+/).filter(Boolean);

// Returns the number of words the clue needs when it has the wrong count,
// or null when it is right. The screen turns that into a message.
export const checkClue = (state: State, text: string): number | null => {
    const needed = wordsNeeded(state);
    return splitWords(text).length === needed ? null : needed;
};

export const giveClue = (state: State, text: string): State => ({
    ...withRound(state, {
        clues: [...currentRound(state).clues, splitWords(text).join(" ")],
    }),
    phase: "guess",
});

export const lockIn = (state: State, chip: Chip): State => {
    const round = currentRound(state);

    if (round.first === null) {
        return { ...withRound(state, { first: chip, final: chip }), phase: "clue" };
    }

    const ring = ringOf(round.secret, chip, RINGS);
    return {
        ...withRound(state, { final: chip, ring, points: pointsFor(ring) }),
        phase: "reveal",
    };
};

export const next = (state: State): State =>
    isLastRound(state)
        ? { ...state, phase: "end" }
        : { ...state, phase: "peek", rounds: [...state.rounds, newRound(state)] };

export const playAgain = (state: State): State => start(state, state.players);

export const newPlayers = (state: State): State => ({
    ...state,
    phase: "title",
    rounds: [],
});
