/** Daily targets in seconds: 5.0 to 20.0 in half-second steps. */
export const TARGETS: number[] = Array.from({ length: 31 }, (_, i) => 5 + i / 2);

/**
 * A release shorter than this is a tap, not an attempt. It doesn't use up the
 * day's only try.
 */
export const MIN_HOLD_MS = 500;

/**
 * How many of five squares to fill, by error relative to the target, so a
 * 20 s hold isn't judged by the same milliseconds as a 5 s one.
 */
export function accuracyBand(heldMs: number, targetMs: number): number {
	const off = Math.abs(heldMs - targetMs) / targetMs;
	const limits = [0.1, 0.05, 0.025, 0.01, 0.005];
	return limits.filter((limit) => off < limit).length;
}

export function formatSeconds(ms: number): string {
	return `${(ms / 1000).toFixed(3)} s`;
}

/** "0.348 s early.", "1.204 s late.", "Exactly on time." */
export function describeError(heldMs: number, targetMs: number): string {
	const diff = heldMs - targetMs;
	if (Math.abs(diff) < 0.5) return "Exactly on time.";
	return `${(Math.abs(diff) / 1000).toFixed(3)} s ${diff < 0 ? "early" : "late"}.`;
}

export function formatTarget(seconds: number): string {
	return `${seconds.toFixed(1)} s`;
}
