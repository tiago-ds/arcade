import "./style.css";

import { dailyPick, msUntilTomorrow, puzzleNumber } from "../../shared/daily";
import { load, save } from "../../shared/storage";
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
	type Chord,
	type Mark,
} from "./chords";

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

const EMOJI: Record<Mark, string> = { hit: "🟩", near: "🟨", miss: "⬛" };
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
			pitchClasses(guess).forEach((pc, i) => {
				const tile = document.createElement("span");
				tile.className = `tile ${marks[i]}`;
				tile.textContent = NOTE_NAMES[pc];
				tile.title = `${NOTE_NAMES[pc]}: ${
					{ hit: "right note, right place", near: "in the chord, other place", miss: "not in the chord" }[marks[i]]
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
			hear.textContent = "🔊";
			hear.setAttribute("aria-label", `Hear ${chordName(guess)}`);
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
		btn.setAttribute("aria-label", `Root ${NOTE_NAMES[pc]}`);
		if (black) {
			btn.style.left = `calc(${((afterWhite + 1) / 7) * 100}% - var(--black-w) / 2)`;
		}
		btn.addEventListener("click", () => {
			pick.root = pc;
			synth.play(frequencies({ root: pc, quality: "maj" }).slice(0, 1));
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
		btn.textContent = q.label;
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
	$("selection").textContent = chord ? chordName(chord) : "Pick a root and a type";
	const repeat = chord && game.guesses.some((g) => sameChord(g, chord));
	$<HTMLButtonElement>("hear-guess").disabled = !chord;
	$<HTMLButtonElement>("submit").disabled = !chord || !!repeat;
	$("submit").textContent = repeat ? "Already tried" : "Guess";
}

function shareText(): string {
	const tries = won() ? game.guesses.length : "X";
	const rows = game.guesses.map((g) =>
		score(g, answer).map((m) => EMOJI[m]).join(""),
	);
	const url = location.origin + location.pathname;
	return [`Daily Chord #${n} ${tries}/${MAX_GUESSES}`, ...rows, url].join("\n");
}

let countdown: number | undefined;

function renderResult() {
	$("picker").hidden = over();
	$("result").hidden = !over();
	if (!over()) return;

	$("result-title").textContent = won()
		? ["Perfect pitch?!", "Superb ear", "Nice ear", "Got it", "Phew", "Just in time"][game.guesses.length - 1]
		: "Not today";
	$("answer").textContent = chordName(answer);

	$("stat-played").textContent = String(stats.played);
	$("stat-win").textContent = stats.played
		? `${Math.round((stats.won / stats.played) * 100)}%`
		: "0%";
	$("stat-streak").textContent = String(stats.streak);
	$("stat-max").textContent = String(stats.maxStreak);

	const dist = $("distribution");
	dist.replaceChildren();
	const most = Math.max(1, ...stats.distribution);
	stats.distribution.forEach((count, i) => {
		const row = document.createElement("li");
		const bar = document.createElement("span");
		bar.className = "bar";
		if (won() && game.guesses.length === i + 1) bar.classList.add("current");
		bar.style.width = `${Math.max(8, (count / most) * 100)}%`;
		bar.textContent = String(count);
		row.append(`${i + 1}`, bar);
		dist.append(row);
	});

	clearInterval(countdown);
	const tick = () => {
		const s = Math.floor(msUntilTomorrow() / 1000);
		const pad = (v: number) => String(v).padStart(2, "0");
		$("next").textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
		if (s <= 0) location.reload();
	};
	tick();
	countdown = window.setInterval(tick, 1000);
}

function render(animateLast = false) {
	$("puzzle").textContent = `#${n}`;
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
$("hear-guess").addEventListener("click", () => {
	const chord = picked();
	if (chord) synth.play(frequencies(chord));
});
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
		status.textContent = "Copied to clipboard";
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
