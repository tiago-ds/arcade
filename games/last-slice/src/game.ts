// The rules, as pure steps from one state to the next. Chance comes in as
// `rand`, so a game can be played out in a test.
//
// The board is 9 × 9 tiles, numbered row by row from the top left. The
// slice sits on the centre tile; each ant starts in a corner. On a turn an
// ant walks one tile, or its player lays a stick (a wall two tiles long) on
// the lines between tiles. A stick may never cut an ant off from the slice.

export const N = 9;
export const CENTRE = 40;

export type Mode = "two" | "computer" | "four";
export type Phase = "setup" | "play" | "round" | "end";

// A stick on the lines between tiles. "h" lies under tiles (c, r) and
// (c + 1, r); "v" lies to the right of tiles (c, r) and (c, r + 1). Both
// have their middle on the corner below and to the right of tile (c, r), so
// c and r run from 0 to N - 2.
export type Wall = { o: "h" | "v"; c: number; r: number };
export type Laid = Wall & { by: number };

// A turn with no tile to walk to may be passed.
export type Action = { kind: "step"; to: number } | { kind: "wall"; wall: Wall } | { kind: "pass" };
export type Done = Action & { by: number };

export type State = {
	phase: Phase;
	mode: Mode;
	// Rounds played so far; a match has one round per player, and each
	// player starts one of them.
	round: number;
	pawns: number[];
	walls: Laid[];
	// Sticks each player has left this round.
	stock: number[];
	turn: number;
	// Turns each player has taken this round.
	turns: number[];
	last: Done | null;
	scores: number[];
	// Who won each round, and in how many of their own turns.
	results: { winner: number; turns: number }[];
};

export type Rand = () => number;

export const players = (mode: Mode) => (mode === "four" ? 4 : 2);

// The corners, going round the board from the bottom left. Two players sit
// in opposite corners.
const CORNERS = [72, 0, 8, 80];
export const seats = (mode: Mode) => (mode === "four" ? [0, 1, 2, 3] : [0, 2]);
export const startOf = (mode: Mode, player: number) => CORNERS[seats(mode)[player]];

export const STICKS: Record<Mode, number> = { two: 8, computer: 8, four: 5 };

export const cellOf = (index: number): [number, number] => [index % N, Math.floor(index / N)];
export const indexOf = (c: number, r: number) => r * N + c;

export const initialState = (mode: Mode = "two"): State => ({
	phase: "setup",
	mode,
	round: 0,
	pawns: [],
	walls: [],
	stock: [],
	turn: 0,
	turns: [],
	last: null,
	scores: [],
	results: [],
});

const roundStart = (state: State, round: number): State => {
	const count = players(state.mode);
	return {
		...state,
		phase: "play",
		round,
		pawns: Array.from({ length: count }, (_, p) => startOf(state.mode, p)),
		walls: [],
		stock: new Array(count).fill(STICKS[state.mode]),
		turn: round % count,
		turns: new Array(count).fill(0),
		last: null,
	};
};

export const start = (mode: Mode): State => {
	const count = players(mode);
	return roundStart({ ...initialState(mode), scores: new Array(count).fill(0), results: [] }, 0);
};

export const nextRound = (state: State): State => roundStart(state, state.round + 1);

export const rematch = (state: State): State => start(state.mode);

export const toSetup = (state: State): State => initialState(state.mode);

// ---------- Sticks and paths ----------

// The moves sticks stop, as a set of "smaller tile * 81 + larger tile".
const edgeKey = (a: number, b: number) => Math.min(a, b) * N * N + Math.max(a, b);

const blockedEdges = (walls: Wall[]): Set<number> => {
	const out = new Set<number>();
	for (const { o, c, r } of walls) {
		if (o === "h") {
			out.add(edgeKey(indexOf(c, r), indexOf(c, r + 1)));
			out.add(edgeKey(indexOf(c + 1, r), indexOf(c + 1, r + 1)));
		} else {
			out.add(edgeKey(indexOf(c, r), indexOf(c + 1, r)));
			out.add(edgeKey(indexOf(c, r + 1), indexOf(c + 1, r + 1)));
		}
	}
	return out;
};

const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// The tile one step from `from` in a direction, or -1 if a stick or the
// edge of the board is in the way.
const stepFrom = (blocked: Set<number>, from: number, [dc, dr]: [number, number]) => {
	const [c, r] = cellOf(from);
	const nc = c + dc;
	const nr = r + dr;
	if (nc < 0 || nr < 0 || nc >= N || nr >= N) return -1;
	const to = indexOf(nc, nr);
	return blocked.has(edgeKey(from, to)) ? -1 : to;
};

// Steps from every tile to the slice, going round the sticks and ignoring
// the ants; Infinity where the slice can't be reached.
export const distances = (walls: Wall[]): number[] => {
	const blocked = blockedEdges(walls);
	const out = new Array<number>(N * N).fill(Infinity);
	out[CENTRE] = 0;
	const queue = [CENTRE];
	for (let i = 0; i < queue.length; i++) {
		const at = queue[i];
		for (const dir of DIRS) {
			const to = stepFrom(blocked, at, dir);
			if (to >= 0 && out[to] === Infinity) {
				out[to] = out[at] + 1;
				queue.push(to);
			}
		}
	}
	return out;
};

const sameWall = (a: Wall, b: Wall) => a.o === b.o && a.c === b.c && a.r === b.r;

export type WallProblem = "none" | "outside" | "taken" | "crosses" | "blocks" | "empty";

// Why a stick can't go there, or "none". It can't overlap or cross another
// stick, and every ant must still have a way to the slice.
export const wallProblem = (state: State, wall: Wall): WallProblem => {
	if (state.stock[state.turn] <= 0) return "empty";
	const { o, c, r } = wall;
	if (c < 0 || r < 0 || c > N - 2 || r > N - 2) return "outside";
	const has = (w: Wall) => state.walls.some((laid) => sameWall(laid, w));
	if (has(wall)) return "taken";
	const along = o === "h" ? [{ o, c: c - 1, r }, { o, c: c + 1, r }] : [{ o, c, r: r - 1 }, { o, c, r: r + 1 }];
	if (along.some(has)) return "taken";
	if (has({ o: o === "h" ? "v" : "h", c, r })) return "crosses";
	const dist = distances([...state.walls, wall]);
	if (state.pawns.some((at) => dist[at] === Infinity)) return "blocks";
	return "none";
};

// ---------- Walking ----------

// Where the ant whose turn it is can walk. A step onto another ant jumps
// over it; if a stick, the edge or a third ant is behind that ant, the jump
// goes to either side of it instead.
export const steps = (state: State): number[] => {
	const blocked = blockedEdges(state.walls);
	const from = state.pawns[state.turn];
	const taken = (at: number) => state.pawns.some((p, i) => i !== state.turn && p === at);
	const out = new Set<number>();
	for (const dir of DIRS) {
		const next = stepFrom(blocked, from, dir);
		if (next < 0) continue;
		if (!taken(next)) {
			out.add(next);
			continue;
		}
		const jump = stepFrom(blocked, next, dir);
		if (jump >= 0 && !taken(jump)) {
			out.add(jump);
			continue;
		}
		const sides: [number, number][] = dir[0] === 0 ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
		for (const side of sides) {
			const to = stepFrom(blocked, next, side);
			if (to >= 0 && !taken(to) && to !== from) out.add(to);
		}
	}
	return [...out];
};

// ---------- Turns ----------

export const play = (state: State, action: Action): State => {
	if (state.phase !== "play") return state;
	const by = state.turn;
	const turns = state.turns.map((n, i) => (i === by ? n + 1 : n));
	const count = players(state.mode);

	if (action.kind === "pass") {
		if (steps(state).length > 0) return state;
		return { ...state, turns, turn: (by + 1) % count, last: { ...action, by } };
	}

	if (action.kind === "wall") {
		if (wallProblem(state, action.wall) !== "none") return state;
		return {
			...state,
			walls: [...state.walls, { ...action.wall, by }],
			stock: state.stock.map((n, i) => (i === by ? n - 1 : n)),
			turns,
			turn: (by + 1) % count,
			last: { ...action, by },
		};
	}

	if (!steps(state).includes(action.to)) return state;
	const pawns = state.pawns.map((at, i) => (i === by ? action.to : at));
	const moved = { ...state, pawns, turns, last: { ...action, by } };
	if (action.to !== CENTRE) return { ...moved, turn: (by + 1) % count };

	const scores = state.scores.map((n, i) => (i === by ? n + 1 : n));
	const results = [...state.results, { winner: by, turns: turns[by] }];
	return { ...moved, scores, results, phase: state.round + 1 < count ? "round" : "end" };
};

// Turns a player spent in the rounds they won.
export const turnsInWins = (state: State, player: number) =>
	state.results.filter((r) => r.winner === player).reduce((sum, r) => sum + r.turns, 0);

// Who won the match: the most rounds, then, between players level on
// rounds, the fewest turns in the rounds they won. Several when that is
// level too.
export const matchWinners = (state: State): { winners: number[]; byTurns: boolean } => {
	const best = Math.max(...state.scores);
	const leaders = state.scores.map((s, p) => (s === best ? p : -1)).filter((p) => p >= 0);
	if (leaders.length === 1) return { winners: leaders, byTurns: false };
	const fewest = Math.min(...leaders.map((p) => turnsInWins(state, p)));
	return { winners: leaders.filter((p) => turnsInWins(state, p) === fewest), byTurns: true };
};
