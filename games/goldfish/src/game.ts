// The rules, as pure steps from one state to the next. Nothing here touches
// the page; time comes in as `now` (ms) and chance as `rand`, so the rules
// can be played out in a test.

import { CARRY_MIN_MS, DEFAULT_SECONDS, DEFAULT_WORDS, ROUNDS } from "./constants";

export type TeamIndex = 0 | 1;
export type Team = { name: string; players: string[] };
export type Setup = { teams: [Team, Team]; seconds: number; perPlayer: number };

export type Phase = "setup" | "words" | "handOn" | "round" | "ready" | "turn" | "turnOver" | "end";

export type Turn = {
    team: TeamIndex;
    giver: number;
    // The word on screen (an index into `words`), or null once it is over.
    word: number | null;
    // Words guessed this turn, in order.
    got: number[];
    // When the time runs out, as a Date.now() value.
    endsAt: number;
};

export type State = {
    phase: Phase;
    setup: Setup;
    // Every word in the bowl, in the order they went in.
    words: string[];
    // The words the current writer has typed so far.
    draft: string[];
    // Whose turn it is to write, as an index into `writers()`.
    writer: number;
    // The words still to guess this round; the first comes out next.
    bowl: number[];
    round: number;
    // Points per round, one pair per round played so far.
    scores: [number, number][];
    // The team giving clues next, and each team's next giver.
    team: TeamIndex;
    givers: [number, number];
    // Time carried into the next turn, in ms; 0 for a full turn.
    carry: number;
    // The turn in play, or the one just over (for the screens after it).
    turn: Turn | null;
};

export type Rand = () => number;

export const defaultSetup = (): Setup => ({
    teams: [
        { name: "", players: ["", ""] },
        { name: "", players: ["", ""] },
    ],
    seconds: DEFAULT_SECONDS,
    perPlayer: DEFAULT_WORDS,
});

export const initialState = (setup: Setup): State => ({
    phase: "setup",
    setup,
    words: [],
    draft: [],
    writer: 0,
    bowl: [],
    round: 0,
    scores: [],
    team: 0,
    givers: [0, 0],
    carry: 0,
    turn: null,
});

export const shuffle = <T>(items: T[], rand: Rand = Math.random): T[] => {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
};

const fullBowl = (state: State, rand: Rand) => shuffle(state.words.map((_, i) => i), rand);

// A passed word goes back somewhere after the next one, so it never comes
// straight back.
const putBack = (bowl: number[], word: number, rand: Rand) => {
    const at = bowl.length === 0 ? 0 : 1 + Math.floor(rand() * bowl.length);
    return [...bowl.slice(0, at), word, ...bowl.slice(at)];
};

const addPoint = (scores: [number, number][], round: number, team: TeamIndex, by: number) =>
    scores.map((pair, i) => (i === round ? (pair.map((n, t) => (t === team ? n + by : n)) as [number, number]) : pair));

// The next giver of the team that just played, and the other team's turn.
const advance = (state: State): State => {
    const team = state.team;
    const givers: [number, number] = [...state.givers];
    givers[team] = (givers[team] + 1) % state.setup.teams[team].players.length;
    return { ...state, givers, team: team === 0 ? 1 : 0 };
};

// ---------- Filling the bowl ----------

// Everyone writes, the first team's players, then the second's.
export const writers = (setup: Setup) =>
    setup.teams.flatMap((team, t) => team.players.map((_, player) => ({ team: t as TeamIndex, player })));

export const start = (_state: State, setup: Setup): State => ({ ...initialState(setup), phase: "words" });

export const addWord = (state: State, text: string): State => {
    const word = text.trim().replace(/\s+/g, " ");
    if (!word || state.draft.length >= state.setup.perPlayer) return state;
    return { ...state, draft: [...state.draft, word] };
};

export const removeWord = (state: State): State => ({ ...state, draft: state.draft.slice(0, -1) });

export const finishWriting = (state: State, rand: Rand = Math.random): State => {
    if (state.draft.length < state.setup.perPlayer) return state;
    const next = { ...state, words: [...state.words, ...state.draft], draft: [], writer: state.writer + 1 };
    return next.writer < writers(state.setup).length ? { ...next, phase: "handOn" } : newRound(next, rand);
};

export const startWriting = (state: State): State => ({ ...state, phase: "words" });

const newRound = (state: State, rand: Rand): State => ({
    ...state,
    phase: "round",
    round: 0,
    scores: [[0, 0]],
    bowl: fullBowl(state, rand),
    team: 0,
    givers: [0, 0],
    carry: 0,
    turn: null,
});

// ---------- Turns ----------

export const toReady = (state: State): State => ({ ...state, phase: "ready" });

export const beginTurn = (state: State, now: number): State => {
    const ms = state.carry > 0 ? state.carry : state.setup.seconds * 1000;
    const [word, ...bowl] = state.bowl;
    return {
        ...state,
        phase: "turn",
        bowl,
        carry: 0,
        turn: { team: state.team, giver: state.givers[state.team], word: word ?? null, got: [], endsAt: now + ms },
    };
};

export const gotIt = (state: State, now: number, rand: Rand = Math.random): State => {
    const turn = state.turn;
    if (state.phase !== "turn" || !turn || turn.word === null) return state;

    const got = [...turn.got, turn.word];
    const scores = addPoint(state.scores, state.round, turn.team, 1);

    if (state.bowl.length > 0) {
        const [word, ...bowl] = state.bowl;
        return { ...state, scores, bowl, turn: { ...turn, got, word } };
    }

    // The bowl is empty: the round is over.
    const done = { ...turn, got, word: null };
    if (state.round === ROUNDS - 1) return { ...state, scores, turn: done, phase: "end" };

    const left = Math.max(0, turn.endsAt - now);
    const next: State = {
        ...state,
        phase: "round",
        round: state.round + 1,
        scores: [...scores, [0, 0]],
        bowl: fullBowl(state, rand),
        carry: left >= CARRY_MIN_MS ? left : 0,
        turn: done,
    };
    return next.carry > 0 ? next : advance(next);
};

export const pass = (state: State, rand: Rand = Math.random): State => {
    const turn = state.turn;
    if (state.phase !== "turn" || !turn || turn.word === null || state.bowl.length === 0) return state;
    const [word, ...bowl] = putBack(state.bowl, turn.word, rand);
    return { ...state, bowl, turn: { ...turn, word } };
};

// The word on screen goes back in the bowl and the other team is up.
export const timeUp = (state: State, rand: Rand = Math.random): State => {
    const turn = state.turn;
    if (state.phase !== "turn" || !turn) return state;
    const bowl = turn.word === null ? state.bowl : shuffle([...state.bowl, turn.word], rand);
    return advance({ ...state, phase: "turnOver", bowl, turn: { ...turn, word: null } });
};

// Undo is for a Got it tapped by mistake: during the turn, or on the round
// card when that Got it emptied the bowl (and the giver carries time over).
export const canUndo = (state: State): boolean =>
    !!state.turn &&
    state.turn.got.length > 0 &&
    (state.phase === "turn" || (state.phase === "round" && state.carry > 0));

export const undo = (state: State, now: number): State => {
    const turn = state.turn;
    if (!turn || !canUndo(state)) return state;
    const word = turn.got[turn.got.length - 1];
    const got = turn.got.slice(0, -1);

    if (state.phase === "turn") {
        const bowl = turn.word === null ? state.bowl : [turn.word, ...state.bowl];
        return { ...state, bowl, scores: addPoint(state.scores, state.round, turn.team, -1), turn: { ...turn, got, word } };
    }

    // Back into the round that just ended, with the clock where it stopped.
    const round = state.round - 1;
    return {
        ...state,
        phase: "turn",
        round,
        scores: addPoint(state.scores.slice(0, -1), round, turn.team, -1),
        bowl: [],
        carry: 0,
        turn: { ...turn, got, word, endsAt: now + state.carry },
    };
};

// ---------- After the game ----------

export const playAgain = (state: State, rand: Rand = Math.random): State =>
    advance({ ...state, phase: "round", round: 0, scores: [[0, 0]], bowl: fullBowl(state, rand), carry: 0, turn: null });

export const newWords = (state: State): State => ({ ...initialState(state.setup), phase: "words" });

export const toSetup = (state: State): State => ({ ...initialState(state.setup) });

// A game reloaded mid-turn goes back to the get-ready screen, with the time
// that was left (or, if it ran out meanwhile, as if the time was up).
export const resume = (state: State, now: number, rand: Rand = Math.random): State => {
    if (state.phase !== "turn" || !state.turn) return state;
    const left = state.turn.endsAt - now;
    if (left < CARRY_MIN_MS) return timeUp(state, rand);
    const bowl = state.turn.word === null ? state.bowl : [state.turn.word, ...state.bowl];
    return { ...state, phase: "ready", bowl, carry: left, turn: null };
};

// ---------- Reading the state ----------

export const totals = (state: State): [number, number] =>
    state.scores.reduce<[number, number]>((sum, pair) => [sum[0] + pair[0], sum[1] + pair[1]], [0, 0]);

export const winner = (state: State): TeamIndex | null => {
    const [a, b] = totals(state);
    return a === b ? null : a > b ? 0 : 1;
};
