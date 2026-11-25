// The game as plain data and pure steps; nothing here touches the DOM.

import {
    MAX_POINTS,
    NEEDLE_START,
    SLICES,
    SLICE_POINTS,
    TARGET_MAX,
    TARGET_MIN,
} from "./constants";

export type Mode = "versus" | "coop";

export type Setup = {
    mode: Mode;
    names: [string, string];
    // Versus: the winning score. Co-op: the number of rounds.
    goal: number;
};

export type Theme = { left: string; right: string };

export type Round = {
    team: 0 | 1;
    theme: Theme;
    clue: string;
    target: number;
    needle: number;
    points: number;
};

export type Phase = "setup" | "theme" | "peek" | "guess" | "reveal" | "end";

export type State = {
    phase: Phase;
    setup: Setup;
    rounds: Round[];
    // Manual fixes from the header's +/- buttons, per team.
    adjust: [number, number];
    lastTheme: Theme | null;
};

export const pointsFor = (target: number, needle: number): number => {
    const distance = Math.abs(needle - target);
    const slice = SLICES.findIndex((half) => distance <= half);
    return slice === -1 ? 0 : SLICE_POINTS[slice];
};

export const randomTarget = (): number =>
    TARGET_MIN + Math.random() * (TARGET_MAX - TARGET_MIN);

export const initialState = (setup: Setup): State => ({
    phase: "setup",
    setup,
    rounds: [],
    adjust: [0, 0],
    lastTheme: null,
});

export const current = (state: State): Round => state.rounds[state.rounds.length - 1];

export const score = (state: State, team: 0 | 1): number =>
    state.rounds
        .filter((round) => round.team === team)
        .reduce((sum, round) => sum + round.points, state.adjust[team]);

export const teamName = (state: State, team: 0 | 1): string => state.setup.names[team];

const nextTeam = (state: State): 0 | 1 =>
    state.setup.mode === "coop" ? 0 : ((state.rounds.length % 2) as 0 | 1);

export const start = (state: State, setup: Setup): State => ({
    ...initialState(setup),
    lastTheme: state.lastTheme,
    phase: "theme",
    rounds: [],
});

const withRound = (state: State, change: Partial<Round>): State => ({
    ...state,
    rounds: [...state.rounds.slice(0, -1), { ...current(state), ...change }],
});

// The clue giver has written the two ends: a new round begins.
export const setTheme = (state: State, theme: Theme): State => ({
    ...state,
    phase: "peek",
    lastTheme: theme,
    rounds: [
        ...state.rounds,
        {
            team: nextTeam(state),
            theme,
            clue: "",
            target: randomTarget(),
            needle: NEEDLE_START,
            points: 0,
        },
    ],
});

export const newTarget = (state: State): State => withRound(state, { target: randomTarget() });

export const setClue = (state: State, clue: string): State => ({
    ...withRound(state, { clue }),
    phase: "guess",
});

export const lockIn = (state: State, needle: number): State => ({
    ...withRound(state, { needle, points: pointsFor(current(state).target, needle) }),
    phase: "reveal",
});

export const adjustScore = (state: State, team: 0 | 1, delta: number): State => {
    const adjust = [...state.adjust] as [number, number];
    adjust[team] += delta;
    return score({ ...state, adjust }, team) < 0 ? state : { ...state, adjust };
};

// Versus ends only after both teams have had the same number of turns, and
// only with a leader: a tie plays on. Co-op ends after its set rounds.
export const isOver = (state: State): boolean => {
    const { mode, goal } = state.setup;
    if (mode === "coop") return state.rounds.length >= goal;
    if (state.rounds.length % 2 !== 0) return false;
    const [a, b] = [score(state, 0), score(state, 1)];
    return Math.max(a, b) >= goal && a !== b;
};

export const winner = (state: State): 0 | 1 => (score(state, 0) >= score(state, 1) ? 0 : 1);

export const next = (state: State): State => ({ ...state, phase: isOver(state) ? "end" : "theme" });

export const rematch = (state: State): State => start(state, state.setup);

export const toSetup = (state: State): State => ({ ...state, phase: "setup" });

export const coopMax = (state: State): number => state.setup.goal * MAX_POINTS;

export const coopRating = (points: number, max: number): string => {
    const share = points / max;
    if (share >= 0.8) return "Perfectly tuned.";
    if (share >= 0.6) return "A clear signal.";
    if (share >= 0.4) return "Some static.";
    return "Lost the station.";
};
