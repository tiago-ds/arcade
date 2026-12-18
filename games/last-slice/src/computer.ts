// The computer's move, in a game for two. It only looks one move ahead, at
// the race to the slice: after its move the other ant moves first, so it is
// ahead when its own way is shorter. It walks along a shortest way unless a
// stick puts it further ahead than a step would. Now and then it walks when
// a stick was better: a fair opponent, not a perfect one.

import { type Action, type Rand, type State, type Wall, N, distances, steps, wallProblem } from "./game";

// How often it walks even though a stick was better.
const SLIP = 0.15;

const pick = <T>(items: T[], rand: Rand): T => items[Math.floor(rand() * items.length)];

// Any stick that may go down, for a turn with nowhere to walk.
const anyWall = (state: State, rand: Rand): Wall | null => {
	const all: Wall[] = [];
	for (const o of ["h", "v"] as const)
		for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) if (wallProblem(state, { o, c, r }) === "none") all.push({ o, c, r });
	return all.length ? pick(all, rand) : null;
};

export const computerMove = (state: State, rand: Rand = Math.random): Action => {
	const me = state.turn;
	const them = state.pawns.map((_, p) => p).filter((p) => p !== me);
	const dist = distances(state.walls);

	// The best step, and how far ahead it leaves the computer.
	const options = steps(state);
	if (options.length === 0) {
		const wall = anyWall(state, rand);
		return wall ? { kind: "wall", wall } : { kind: "pass" };
	}
	const closest = Math.min(...options.map((to) => dist[to]));
	const step: Action = { kind: "step", to: pick(options.filter((to) => dist[to] === closest), rand) };
	if (closest === 0) return step;
	const theirs = (d: number[]) => Math.min(...them.map((p) => d[state.pawns[p]]));
	const stepLead = theirs(dist) - closest;

	if (state.stock[me] <= 0) return step;

	let best: Wall[] = [];
	let bestLead = -Infinity;
	for (const o of ["h", "v"] as const) {
		for (let r = 0; r < N - 1; r++) {
			for (let c = 0; c < N - 1; c++) {
				const wall = { o, c, r };
				if (wallProblem(state, wall) !== "none") continue;
				const after = distances([...state.walls, wall]);
				const lead = theirs(after) - after[state.pawns[me]];
				if (lead > bestLead) {
					bestLead = lead;
					best = [wall];
				} else if (lead === bestLead) best.push(wall);
			}
		}
	}

	if (bestLead > stepLead && rand() >= SLIP) return { kind: "wall", wall: pick(best, rand) };
	return step;
};
