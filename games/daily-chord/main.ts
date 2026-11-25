import "../../shared/styles/site.css";
import "./style.css";

import { dailyPick, msUntilTomorrow, puzzleNumber } from "../../shared/daily";
import { langSwitch, onLangChange, translatePage } from "../../shared/i18n";
import { load, save } from "../../shared/storage";
import "../../shared/styles/lang.css";
import { Synth } from "../../shared/synth";
import {
	ALL_CHORDS,
	NOTE_NAMES,
	QUALITIES,
	chordName,
	frequencies,
	pitchClasses,
	sameChord,
	score,
	spelledNotes,
	type Chord,
	type Mark,
} from "./chords";
import { t } from "./strings";

const LAUNCH = "2026-11-25";
const MAX_GUESSES = 6;
const SALT = 0xc40d;
const ARPEGGIO_GAP = 0.35;

type Game = { n: number; guesses: Chord[] };
type Stats = {
	played: number;
	won: number;
	streak: number;
	maxStreak: number;
	lastWon: number;
	/* distribution[i] = wins in i + 1 guesses */
	distribution: number[];
};

const GAME_KEY = "daily-chord:game";
const STATS_KEY = "daily-chord:stats";

const n = puzzleNumber(LAUNCH);
const answer = dailyPick(ALL_CHORDS, n, SALT);
const synth = new Synth();

const saved = load<Game | null>(GAME_KEY, null);
const game: Game = saved?.n === n ? saved : { n, guesses: [] };
let stats = load<Stats>(STATS_KEY, {
	played: 0,
	won: 0,
	streak: 0,
	maxStreak: 0,
	lastWon: 0,
	distribution: Array(MAX_GUESSES).fill(0),
});

const pick: { root: number | null; quality: string | null } = {
	root: null,
	quality: null,
};

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T;

const won = () => game.guesses.some((g) => sameChord(g, answer));
const over = () => won() || game.guesses.length >= MAX_GUESSES;

const picked = (): Chord | null =>
	pick.root !== null && pick.quality !== null
		? { root: pick.root, quality: pick.quality }
		: null;

/** Share symbols: right place, in the chord elsewhere, not in it. */
const SYMBOL: Record<Mark, string> = { hit: "●", near: "◐", miss: "○" };
const RANK: Record<Mark, number> = { miss: 0, near: 1, hit: 2 };

/** Best mark seen so far for each pitch class, to colour the keyboard. */
function knowledge(): Map<number, Mark> {
	const known = new Map<number, Mark>();
	for (const guess of game.guesses) {
		const marks = score(guess, answer);
		pitchClasses(guess).forEach((pc, i) => {
			const prev = known.get(pc);
			if (!prev || RANK[marks[i]] > RANK[prev]) known.set(pc, marks[i]);
		});
	}
	return known;
}

// ---------- rendering ----------

function renderBoard(animateLast = false) {
	const board = $("board");
	board.replaceChildren();

	for (let row = 0; row < MAX_GUESSES; row++) {
		const guess = game.guesses[row];
		const li = document.createElement("li");
		li.className = "row";

		const name = document.createElement("span");
		name.className = "row-name";
		name.textContent = guess ? chordName(guess) : "";
		li.append(name);

		const tiles = document.createElement("span");
		tiles.className = "tiles";
		if (guess) {
			const marks = score(guess, answer);
			spelledNotes(guess).forEach((note, i) => {
				const tile = document.createElement("span");
				tile.className = `tile ${marks[i]}`;
				tile.textContent = note;
				tile.title = `${note}: ${
					{ hit: t("markHit"), near: t("markNear"), miss: t("markMiss") }[marks[i]]
				}`;
				if (animateLast && row === game.guesses.length - 1) {
					tile.classList.add("flip");
					tile.style.animationDelay = `${i * 120}ms`;
				}
				tiles.append(tile);
			});
		} else {
			for (let i = 0; i < 3; i++) {
				const tile = document.createElement("span");
				tile.className = "tile empty";
				tiles.append(tile);
			}
		}
		li.append(tiles);

		if (guess) {
			const hear = document.createElement("button");
			hear.className = "icon-btn";
			hear.type = "button";
			hear.innerHTML = '<svg class="icon"><use href="#i-sound" /></svg>';
			hear.setAttribute("aria-label", t("hear")(chordName(guess)));
			hear.addEventListener("click", () => synth.play(frequencies(guess)));
			li.append(hear);
		}

		board.append(li);
	}
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK: Array<[pc: number, afterWhite: number]> = [
	[1, 0], [3, 1], [6, 3], [8, 4], [10, 5],
];

function renderKeyboard() {
	const keyboard = $("keyboard");
	keyboard.replaceChildren();
	const known = knowledge();

	const key = (pc: number, black: boolean, afterWhite = 0) => {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = `key ${black ? "black" : "white"} ${known.get(pc) ?? ""}`;
		btn.textContent = NOTE_NAMES[pc];
		btn.setAttribute("aria-pressed", String(pick.root === pc));
		btn.setAttribute("aria-label", t("root")(NOTE_NAMES[pc]));
		if (black) {
			btn.style.left = `calc(${((afterWhite + 1) / 7) * 100}% - var(--black-w) / 2)`;
		}
		// Silent on purpose: hearing notes before guessing would let you
		// match the chord by ear without committing to a guess.
		btn.addEventListener("click", () => {
			pick.root = pc;
			renderPicker();
		});
		return btn;
	};

	WHITE.forEach((pc) => keyboard.append(key(pc, false)));
	BLACK.forEach(([pc, after]) => keyboard.append(key(pc, true, after)));
}

function renderQualities() {
	const qualities = $("qualities");
	qualities.replaceChildren();
	for (const q of QUALITIES) {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "chip";
		btn.textContent = q.id === "maj" ? t("labelMaj") : q.id === "min" ? t("labelMin") : q.label;
		btn.setAttribute("aria-pressed", String(pick.quality === q.id));
		btn.addEventListener("click", () => {
			pick.quality = q.id;
			renderPicker();
		});
		qualities.append(btn);
	}
}

function renderPicker() {
	renderKeyboard();
	renderQualities();
	const chord = picked();
	const selection = $("selection");
	selection.textContent = prompt();
	selection.classList.toggle("empty", !chord);
	const repeat = chord && game.guesses.some((g) => sameChord(g, chord));
	$<HTMLButtonElement>("submit").disabled = !chord || !!repeat;
	$("submit").textContent = repeat ? t("alreadyTried") : t("guess");
}

/** What the line next to Guess says, following the picks: "G · now pick a
 * type", then "G minor · sad". */
function prompt(): string {
	const type = (id: string) =>
		id === "maj" ? t("labelMaj") : id === "min" ? t("labelMin") : QUALITIES.find((q) => q.id === id)!.label;
	if (pick.root !== null && pick.quality !== null) {
		return `${t("spoken")(NOTE_NAMES[pick.root], pick.quality)} · ${t("hint")(pick.quality)}`;
	}
	if (pick.root !== null) return t("rootPicked")(NOTE_NAMES[pick.root]);
	if (pick.quality !== null) return t("typePicked")(type(pick.quality));
	return t("pickPrompt");
}

function shareText(): string {
	const tries = won() ? game.guesses.length : "X";
	const rows = game.guesses.map((g) =>
		score(g, answer).map((m) => SYMBOL[m]).join(""),
	);
	const url = location.origin + location.pathname;
	return [t("shareTitle")(n, String(tries), MAX_GUESSES), ...rows, url].join("\n");
}

let countdown: number | undefined;

function renderResult() {
	$("picker").hidden = over();
	$("result").hidden = !over();
	if (!over()) return;

	$("result-line").textContent = won()
		? t("solvedIn")(game.guesses.length)
		: t("notThisTime");
	$("answer").textContent = t("itWas")(t("spoken")(NOTE_NAMES[answer.root], answer.quality));

	clearInterval(countdown);
	const tick = () => {
		const s = Math.floor(msUntilTomorrow() / 1000);
		const h = Math.floor(s / 3600);
		const m = String(Math.floor(s / 60) % 60).padStart(2, "0");
		const streak = stats.streak > 1 ? t("streak")(stats.streak) : "";
		$("footer-line").textContent = t("footer")(n, streak, `${h}:${m}`);
		if (s <= 0) location.reload();
	};
	tick();
	countdown = window.setInterval(tick, 1000);
}

function render(animateLast = false) {
	renderBoard(animateLast);
	renderPicker();
	renderResult();
}

// ---------- actions ----------

function recordResult() {
	const win = won();
	stats = {
		...stats,
		played: stats.played + 1,
		won: stats.won + (win ? 1 : 0),
		streak: win ? (stats.lastWon === n - 1 ? stats.streak + 1 : 1) : 0,
		lastWon: win ? n : stats.lastWon,
		distribution: stats.distribution.map((c, i) =>
			win && i === game.guesses.length - 1 ? c + 1 : c,
		),
	};
	stats.maxStreak = Math.max(stats.maxStreak, stats.streak);
	save(STATS_KEY, stats);
}

function submit() {
	const chord = picked();
	if (!chord || over() || game.guesses.some((g) => sameChord(g, chord))) return;

	game.guesses.push(chord);
	save(GAME_KEY, game);
	pick.root = null;
	pick.quality = null;

	if (over()) {
		recordResult();
		if (won()) synth.play(frequencies(answer), 0.08);
	}
	render(true);
}

$("play").addEventListener("click", () => synth.play(frequencies(answer)));
$("arpeggio").addEventListener("click", () =>
	synth.play(frequencies(answer), ARPEGGIO_GAP),
);
$("submit").addEventListener("click", submit);
$("hear-answer").addEventListener("click", () => synth.play(frequencies(answer)));

$("share").addEventListener("click", async () => {
	const text = shareText();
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
if (!saved) help.showModal();

const translate = () => translatePage((key) => t(key as Parameters<typeof t>[0]));

$("lang-row").append(langSwitch());
onLangChange(() => {
	translate();
	render();
});

translate();
render();
