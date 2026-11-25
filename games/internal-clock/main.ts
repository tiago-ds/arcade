import "../../shared/styles/site.css";
import "./style.css";

import { dailyPick, msUntilTomorrow, puzzleNumber } from "../../shared/daily";
import { load, save } from "../../shared/storage";
import {
	MIN_HOLD_MS,
	TARGETS,
	accuracyBand,
	describeError,
	formatSeconds,
	formatTarget,
} from "./clock";
import { Drift } from "./drift";

const LAUNCH = "2026-11-25";
const SALT = 0x7c10c;

type Attempt = { n: number; heldMs: number };
type Streak = { lastPlayed: number; days: number };

const ATTEMPT_KEY = "internal-clock:attempt";
const STREAK_KEY = "internal-clock:streak";

const n = puzzleNumber(LAUNCH);
const target = dailyPick(TARGETS, n, SALT);
const targetMs = target * 1000;

const saved = load<Attempt | null>(ATTEMPT_KEY, null);
let attempt: Attempt | null = saved?.n === n ? saved : null;
let streak = load<Streak>(STREAK_KEY, { lastPlayed: 0, days: 0 });

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T;

const hold = $<HTMLButtonElement>("hold");
const drift = new Drift($<HTMLCanvasElement>("drift"), hold);

// ---------- timing ----------
//
// Both ends of the hold come from the input events' own timestamps, which
// say when the press and release happened, not when the handler got to run.
// They share the performance.now() clock, so the system clock changing
// mid-hold doesn't matter.

let pressedAt: number | null = null;

function start(timeStamp: number) {
	if (attempt || pressedAt !== null) return;
	pressedAt = timeStamp;
	hold.classList.add("holding");
	hold.setAttribute("aria-pressed", "true");
	$("hold-label").textContent = "Holding";
	$("notice").textContent = "";
	drift.start(timeStamp);
}

function finish(timeStamp: number) {
	if (pressedAt === null) return;
	const heldMs = timeStamp - pressedAt;
	reset();
	if (heldMs < MIN_HOLD_MS) {
		$("notice").textContent = "Too short to count. Hold it, don't tap.";
		return;
	}
	record(heldMs);
}

/** The hold was interrupted (tab switched, touch cancelled): not counted. */
function abandon(reason: string) {
	if (pressedAt === null) return;
	reset();
	$("notice").textContent = `${reason} That one didn't count, try again.`;
}

function reset() {
	pressedAt = null;
	drift.stop();
	hold.classList.remove("holding");
	hold.setAttribute("aria-pressed", "false");
	$("hold-label").textContent = "Hold";
}

hold.addEventListener("pointerdown", (e) => {
	if (e.button !== 0) return;
	try {
		// Keeps the release ours even if the finger slides off the button.
		hold.setPointerCapture(e.pointerId);
	} catch {
		// Not every pointer can be captured; the hold still works.
	}
	start(e.timeStamp);
});
hold.addEventListener("pointerup", (e) => finish(e.timeStamp));
hold.addEventListener("pointercancel", () => abandon("The touch was interrupted."));
hold.addEventListener("contextmenu", (e) => e.preventDefault());

hold.addEventListener("keydown", (e) => {
	if ((e.key === " " || e.key === "Enter") && !e.repeat) {
		e.preventDefault();
		start(e.timeStamp);
	}
});
hold.addEventListener("keyup", (e) => {
	if (e.key === " " || e.key === "Enter") {
		e.preventDefault();
		finish(e.timeStamp);
	}
});
hold.addEventListener("blur", () => abandon("The button lost focus."));
document.addEventListener("visibilitychange", () => {
	if (document.hidden) abandon("You left the page.");
});
window.addEventListener("blur", () => abandon("You left the page."));

// ---------- result ----------

function record(heldMs: number) {
	attempt = { n, heldMs: Math.round(heldMs) };
	save(ATTEMPT_KEY, attempt);
	streak = {
		lastPlayed: n,
		days: streak.lastPlayed === n - 1 ? streak.days + 1 : 1,
	};
	save(STREAK_KEY, streak);
	render();
}

function shareText(a: Attempt): string {
	const filled = accuracyBand(a.heldMs, targetMs);
	const squares = "🟩".repeat(filled) + "⬛".repeat(5 - filled);
	const url = location.origin + location.pathname;
	return [
		`Internal Clock No. ${n}`,
		`Target ${formatTarget(target)} → ${formatSeconds(a.heldMs)}`,
		`${squares} ${describeError(a.heldMs, targetMs).replace(/\.$/, "")}`,
		url,
	].join("\n");
}

let countdown: number | undefined;

function render() {
	$("target").textContent = formatTarget(target);
	$("play").hidden = !!attempt;
	$("result").hidden = !attempt;
	if (!attempt) return;

	$("held").textContent = formatSeconds(attempt.heldMs);
	$("error").textContent = describeError(attempt.heldMs, targetMs);

	clearInterval(countdown);
	const tick = () => {
		const s = Math.floor(msUntilTomorrow() / 1000);
		const h = Math.floor(s / 3600);
		const m = String(Math.floor(s / 60) % 60).padStart(2, "0");
		const days = streak.days > 1 ? `${streak.days} days in a row · ` : "";
		$("footer-line").textContent = `No. ${n} · ${days}next target in ${h}:${m}`;
		if (s <= 0) location.reload();
	};
	tick();
	countdown = window.setInterval(tick, 1000);
}

$("share").addEventListener("click", async () => {
	if (!attempt) return;
	const text = shareText(attempt);
	const status = $("share-status");
	try {
		if (navigator.share && matchMedia("(pointer: coarse)").matches) {
			await navigator.share({ text });
			return;
		}
		await navigator.clipboard.writeText(text);
		status.textContent = "Copied to clipboard.";
	} catch (error) {
		if ((error as DOMException).name !== "AbortError") {
			status.textContent = "Couldn't share. Copy it from here:";
			$("share-fallback").textContent = text;
		}
	}
});

const help = $<HTMLDialogElement>("help");
$("help-open").addEventListener("click", () => help.showModal());
$("help-close").addEventListener("click", () => help.close());
if (!saved) help.showModal();

render();
