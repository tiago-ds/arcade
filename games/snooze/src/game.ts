// The rules, as pure steps from one state to the next. Chance comes in as
// `rand`, so a game can be played out in a test.

import { type Cell, type Kind, type Pose, type Size, FLEETS, posed, poses } from "./pieces";

export type Mode = "two" | "computer";
export type Setup = { mode: Mode; names: [string, string]; size: Size };

// A creature where it sleeps: its shape, pose and top-left corner.
export type Piece = { kind: Kind; pose: Pose; at: Cell };

// One side's grid: its creatures, and the squares the other side has tried,
// in order.
export type Side = { pieces: Piece[]; shots: number[] };

export type Phase = "setup" | "lookAway" | "hide" | "play" | "end";
export type Result = "miss" | "hit" | "found";
export type Shot = { side: 0 | 1; cell: number; result: Result };

export type State = {
    phase: Phase;
    setup: Setup;
    sides: [Side, Side];
    // Who is hiding (lookAway, hide), and who is searching (play).
    hider: 0 | 1;
    turn: 0 | 1;
    // Who searched first this game; the next game swaps.
    first: 0 | 1;
    last: Shot | null;
    winner: 0 | 1 | null;
};

export type Rand = () => number;

const other = (p: 0 | 1): 0 | 1 => (p === 0 ? 1 : 0);

export const defaultSetup = (): Setup => ({ mode: "two", names: ["", ""], size: 8 });

const emptySide = (): Side => ({ pieces: [], shots: [] });

export const initialState = (setup: Setup): State => ({
    phase: "setup",
    setup,
    sides: [emptySide(), emptySide()],
    hider: 0,
    turn: 0,
    first: 0,
    last: null,
    winner: null,
});

// ---------- The grid ----------

export const indexOf = (size: Size, [c, r]: Cell) => r * size + c;
export const cellOf = (size: Size, index: number): Cell => [index % size, Math.floor(index / size)];

export const cellsOf = (piece: Piece): Cell[] => posed(piece.kind, piece.pose).map(([c, r]) => [c + piece.at[0], r + piece.at[1]] as Cell);

const AROUND: Cell[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

// The squares touching a square, edges and corners, inside the grid.
export const around = (size: Size, index: number): number[] => {
    const [c, r] = cellOf(size, index);
    return AROUND.map(([dc, dr]) => [c + dc, r + dr] as Cell)
        .filter(([x, y]) => x >= 0 && y >= 0 && x < size && y < size)
        .map((cell) => indexOf(size, cell));
};

// Which creature sleeps on each square, or -1.
export const owners = (size: Size, pieces: Piece[]): number[] => {
    const grid = new Array<number>(size * size).fill(-1);
    pieces.forEach((piece, i) => cellsOf(piece).forEach((cell) => (grid[indexOf(size, cell)] = i)));
    return grid;
};

// Inside the grid, no overlaps, and no two creatures touching, even at a
// corner.
export const fits = (size: Size, pieces: Piece[]): boolean => {
    const grid = new Array<number>(size * size).fill(-1);
    for (let i = 0; i < pieces.length; i++) {
        for (const [c, r] of cellsOf(pieces[i])) {
            if (c < 0 || r < 0 || c >= size || r >= size) return false;
            const at = indexOf(size, [c, r]);
            if (grid[at] !== -1) return false;
            grid[at] = i;
        }
    }
    return grid.every((owner, at) => owner === -1 || around(size, at).every((n) => grid[n] === -1 || grid[n] === owner));
};

// Every creature of the fleet, placed at random.
export const randomPieces = (size: Size, rand: Rand = Math.random): Piece[] => {
    for (let attempt = 0; attempt < 100; attempt++) {
        const pieces: Piece[] = [];
        for (const kind of FLEETS[size]) {
            const options: Piece[] = [];
            for (const pose of poses(kind)) {
                for (let r = 0; r < size; r++) {
                    for (let c = 0; c < size; c++) {
                        const piece = { kind, pose, at: [c, r] as Cell };
                        if (fits(size, [...pieces, piece])) options.push(piece);
                    }
                }
            }
            if (options.length === 0) break;
            pieces.push(options[Math.floor(rand() * options.length)]);
        }
        if (pieces.length === FLEETS[size].length) return pieces;
    }
    throw new Error("Could not place the creatures");
};

// ---------- Hiding ----------

// Moves a creature so its top-left corner is on a square; null if it
// doesn't fit there.
export const movePiece = (size: Size, pieces: Piece[], i: number, at: Cell): Piece[] | null => {
    const next = pieces.map((p, j) => (j === i ? { ...p, at } : p));
    return fits(size, next) ? next : null;
};

// Turns (or flips) a creature in place, nudging it to the nearest spot that
// fits; null if there is none nearby.
export const reposePiece = (size: Size, pieces: Piece[], i: number, pose: Pose): Piece[] | null => {
    const [c0, r0] = pieces[i].at;
    const nudges: Cell[] = [[0, 0]];
    for (let d = 1; d <= 3; d++)
        for (let dc = -d; dc <= d; dc++)
            for (let dr = -d; dr <= d; dr++) if (Math.max(Math.abs(dc), Math.abs(dr)) === d) nudges.push([dc, dr]);
    for (const [dc, dr] of nudges) {
        const next = pieces.map((p, j) => (j === i ? { ...p, pose, at: [c0 + dc, r0 + dr] as Cell } : p));
        if (fits(size, next)) return next;
    }
    return null;
};

// ---------- The game ----------

const hidingStart = (state: State, rand: Rand): State => {
    const { size, mode } = state.setup;
    const sides: [Side, Side] = [
        { pieces: randomPieces(size, rand), shots: [] },
        { pieces: randomPieces(size, rand), shots: [] },
    ];
    return { ...state, sides, hider: 0, last: null, winner: null, phase: mode === "two" ? "lookAway" : "hide" };
};

export const start = (_state: State, setup: Setup, rand: Rand = Math.random): State =>
    hidingStart({ ...initialState(setup) }, rand);

export const beginHiding = (state: State): State => ({ ...state, phase: "hide" });

export const doneHiding = (state: State, pieces: Piece[]): State => {
    const sides: [Side, Side] = [...state.sides];
    sides[state.hider] = { ...sides[state.hider], pieces };
    if (state.setup.mode === "two" && state.hider === 0) return { ...state, sides, hider: 1, phase: "lookAway" };
    return { ...state, sides, phase: "play", turn: state.first };
};

// Which of a side's creatures have been found: every square tried.
export const foundPieces = (size: Size, side: Side): boolean[] =>
    side.pieces.map((piece) => cellsOf(piece).every((cell) => side.shots.includes(indexOf(size, cell))));

export type Square = "unknown" | "miss" | "hit" | "found" | "empty";

// What the searcher knows about each square of a side.
export const squares = (size: Size, side: Side): Square[] => {
    const own = owners(size, side.pieces);
    const found = foundPieces(size, side);
    const out = new Array<Square>(size * size).fill("unknown");
    for (const at of side.shots) out[at] = own[at] === -1 ? "miss" : found[own[at]] ? "found" : "hit";
    // Nothing can touch a found creature, so the squares around it are empty.
    out.forEach((sq, at) => {
        if (sq !== "found") return;
        for (const n of around(size, at)) if (out[n] === "unknown") out[n] = "empty";
    });
    return out;
};

export const canFire = (state: State, cell: number): boolean =>
    state.phase === "play" && squares(state.setup.size, state.sides[other(state.turn)])[cell] === "unknown";

export const fire = (state: State, cell: number): State => {
    if (!canFire(state, cell)) return state;
    const size = state.setup.size;
    const target = other(state.turn);
    const side = { ...state.sides[target], shots: [...state.sides[target].shots, cell] };
    const sides: [Side, Side] = [...state.sides];
    sides[target] = side;

    const owner = owners(size, side.pieces)[cell];
    const found = foundPieces(size, side);
    const result: Result = owner === -1 ? "miss" : found[owner] ? "found" : "hit";
    const last: Shot = { side: target, cell, result };

    if (found.every(Boolean)) return { ...state, sides, last, phase: "end", winner: state.turn };
    // A hit goes again; a miss passes the turn.
    return { ...state, sides, last, turn: result === "miss" ? target : state.turn };
};

export const playAgain = (state: State, rand: Rand = Math.random): State => {
    const first = other(state.first);
    return { ...hidingStart(state, rand), first, turn: first };
};

export const toSetup = (state: State): State => initialState(state.setup);

// Shots fired by a player, and how many hit.
export const stats = (state: State, player: 0 | 1) => {
    const side = state.sides[other(player)];
    const own = owners(state.setup.size, side.pieces);
    const hits = side.shots.filter((at) => own[at] !== -1).length;
    return { shots: side.shots.length, hits };
};
