import { formatNumber } from "../../shared/i18n";
import { t } from "./strings";

/** Daily targets in seconds: 5.0 to 20.0 in half-second steps. */
export const TARGETS: number[] = Array.from({ length: 31 }, (_, i) => 5 + i / 2);

/**
 * A release shorter than this is a tap, not an attempt. It doesn't use up the
 * day's only try.
 */
export const MIN_HOLD_MS = 500;

/** Each side of the timeline has this many steps. */
const TIMELINE_STEPS = 7;
/** The first step's size, in percent of the target; each next step doubles. */
const FIRST_STEP = 0.5;

/**
 * Where you let go on a short line around the target, for the share text:
 * `|` is the target and `●` is you. Steps double outwards (0.5%, 1%, 2%, …
 * 32% of the target), so a close hold still moves visibly and only a wild
 * miss reaches the end. Relative, so a 20 s hold isn't judged by the same
 * milliseconds as a 5 s one.
 */
export function timeline(heldMs: number, targetMs: number): string {
	const off = ((heldMs - targetMs) / targetMs) * 100;
	const step = Math.abs(off) < FIRST_STEP / Math.SQRT2
		? 0
		: Math.min(TIMELINE_STEPS, Math.max(1, Math.round(Math.log2(Math.abs(off) / FIRST_STEP)) + 1));
	const at = TIMELINE_STEPS + Math.sign(off) * step;
	const line = Array.from({ length: TIMELINE_STEPS * 2 + 1 }, (_, i) =>
		i === at ? "●" : i === TIMELINE_STEPS ? "|" : "·",
	).join("");
	return `${t("earlyWord")} ${line} ${t("lateWord")}`;
}

// Seconds with a fixed number of decimals, in the current language:
// 0.348 in English, 0,348 in Portuguese.
const seconds = (value: number, digits: number) =>
	formatNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function formatSeconds(ms: number): string {
	return `${seconds(ms / 1000, 3)} s`;
}

/** "0.348 s early.", "1.204 s late.", "Exactly on time.", in the current language. */
export function describeError(heldMs: number, targetMs: number): string {
	const diff = heldMs - targetMs;
	if (Math.abs(diff) < 0.5) return t("exactly");
	const amount = seconds(Math.abs(diff) / 1000, 3);
	return diff < 0 ? t("early")(amount) : t("late")(amount);
}

export function formatTarget(target: number): string {
	return `${seconds(target, 1)} s`;
}
