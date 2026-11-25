const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Puzzle number for the player's local calendar day, counting from `launch`
 * (YYYY-MM-DD) as #1. Both dates go through Date.UTC so a DST change can't
 * make a day 23 or 25 hours long and skip or repeat a puzzle.
 */
export function puzzleNumber(launch: string, now = new Date()): number {
	const [y, m, d] = launch.split("-").map(Number);
	const start = Date.UTC(y, m - 1, d);
	const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
	return Math.floor((today - start) / DAY_MS) + 1;
}

/** Milliseconds until the next local midnight. */
export function msUntilTomorrow(now = new Date()): number {
	const next = new Date(now);
	next.setHours(24, 0, 0, 0);
	return next.getTime() - now.getTime();
}

/** Small deterministic PRNG, so every player gets the same puzzle. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * The item for puzzle `n`. Items are dealt from a seeded shuffle, so none
 * repeats until every one has been used, then a fresh shuffle starts.
 */
export function dailyPick<T>(items: readonly T[], n: number, salt: number): T {
	const round = Math.floor((n - 1) / items.length);
	const random = mulberry32(salt + round * 7919);
	const deck = [...items];
	for (let i = deck.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}
	return deck[(((n - 1) % items.length) + items.length) % items.length];
}
