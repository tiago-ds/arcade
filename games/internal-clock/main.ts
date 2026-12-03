import "../../shared/styles/site.css";
import "./style.css";

import { dailyPick, msUntilTomorrow, puzzleNumber } from "../../shared/daily";
import { langSwitch, onLangChange, translatePage } from "../../shared/i18n";
import { load, save } from "../../shared/storage";
import "../../shared/styles/lang.css";
import {
	MIN_HOLD_MS,
	TARGETS,
	describeError,
	formatSeconds,
	formatTarget,
	timeline,
} from "./clock";
import { Drift } from "./drift";
import { t } from "./strings";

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
	$("hold-label").textContent = t("holding");
	$("notice").textContent = "";
	drift.start(timeStamp);
}

function finish(timeStamp: number) {
	if (pressedAt === null) return;
	const heldMs = timeStamp - pressedAt;
	reset();
	if (heldMs < MIN_HOLD_MS) {
		$("notice").textContent = t("tooShort");
		return;
	}
	record(heldMs);
}

/** The hold was interrupted (tab switched, touch cancelled): not counted. */
function abandon(reason: string) {
	if (pressedAt === null) return;
	reset();
	$("notice").textContent = t("didNotCount")(reason);
}

function reset() {
	pressedAt = null;
	drift.stop();
	hold.classList.remove("holding");
	hold.setAttribute("aria-pressed", "false");
	$("hold-label").textContent = t("hold");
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
hold.addEventListener("pointercancel", () => abandon(t("touchInterrupted")));
hold.addEventListener("contextmenu", (e) => e.preventDefault());

// Space holds from anywhere on the page, so nobody has to focus the button
// first. It's left alone while another control has focus (the help or share
// buttons, the language switch) or the help dialog is open, so space keeps
// pressing those. Enter only holds when the button itself has focus.

/** Whether this key press should drive the hold rather than its target. */
function holdsWith(e: KeyboardEvent): boolean {
	if (e.key === "Enter") return e.target === hold;
	if (e.key !== " ") return false;
	if (e.target === hold) return true;
	if (help.open || $("play").hidden) return false;
	const target = e.target as Element | null;
	return !target?.closest(
		"a, button, input, select, textarea, summary, [contenteditable], [tabindex]",
	);
}

document.addEventListener("keydown", (e) => {
	if (pressedAt !== null && (e.key === " " || e.key === "Enter")) {
		// Auto-repeat while holding: keep it from scrolling the page.
		e.preventDefault();
		return;
	}
	if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
	if (!holdsWith(e)) return;
	e.preventDefault();
	start(e.timeStamp);
});
document.addEventListener("keyup", (e) => {
	if (pressedAt === null || (e.key !== " " && e.key !== "Enter")) return;
	e.preventDefault();
	finish(e.timeStamp);
});
hold.addEventListener("blur", () => abandon(t("lostFocus")));
document.addEventListener("visibilitychange", () => {
	if (document.hidden) abandon(t("leftPage"));
});
window.addEventListener("blur", () => abandon(t("leftPage")));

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
	const url = location.origin + location.pathname;
	return [
		t("shareTitle")(n),
		t("shareTarget")(formatTarget(target), formatSeconds(a.heldMs)),
		timeline(a.heldMs, targetMs),
		describeError(a.heldMs, targetMs).replace(/\.$/, ""),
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
		const days = streak.days > 1 ? t("streak")(streak.days) : "";
		$("footer-line").textContent = t("footer")(n, days, `${h}:${m}`);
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
		status.textContent = t("copied");
	} catch (error) {
		if ((error as DOMException).name !== "AbortError") {
			status.textContent = t("couldNotShare");
			$("share-fallback").textContent = text;
		}
	}
});

const help = $<HTMLDialogElement>("help");
$("help-open").addEventListener("click", () => help.showModal());
$("help-close").addEventListener("click", () => help.close());
// Closing the dialog hands focus back to whatever opened it (the Play
// button, or the help button), where space would press that again. Put it
// on the hold button instead, so space goes straight to the game.
help.addEventListener("close", () => {
	if (!$("play").hidden) hold.focus();
});
if (!saved) help.showModal();

const translate = () => translatePage((key) => t(key as Parameters<typeof t>[0]));

$("lang-row").append(langSwitch());
onLangChange(() => {
	translate();
	render();
});

translate();
render();
