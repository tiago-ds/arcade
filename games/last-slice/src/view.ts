// The screens. Each turns the state into elements and hands the next state
// to `act`; a timer that outlives a screen (the computer thinking)
// registers its clean-up with `leave`.

import { h } from "../../../shared/dom";
import { langSwitch } from "../../../shared/i18n";
import { type Colour, COLOURS, COMPUTER, SLICE, pawnSvg } from "./art";
import { computerMove } from "./computer";
import {
	type Action,
	type Mode,
	type State,
	type Wall,
	CENTRE,
	N,
	STICKS,
	cellOf,
	distances,
	matchWinners,
	nextRound,
	play,
	players,
	rematch,
	seats,
	start,
	startOf,
	steps,
	toSetup,
	turnsInWins,
	wallProblem,
} from "./game";
import { knock, slice, tap, unlockSound } from "./sound";
import { type Who, t } from "./strings";

export type Act = (next: State) => void;
export type Leave = (cleanup: () => void) => void;
export type Screen = (state: State, act: Act, leave: Leave) => HTMLElement;

// ---------- Who is who ----------

const colourOf = (state: State, p: number): Colour => COLOURS[seats(state.mode)[p]];
const isComputer = (state: State, p: number) => state.mode === "computer" && p === 1;

const whoOf = (state: State, p: number): Who =>
	state.mode === "computer" ? (p === 0 ? { kind: "you" } : { kind: "computer" }) : { kind: "ant", name: t(colourOf(state, p)) };

const nameOf = (state: State, p: number) =>
	state.mode === "computer" ? (p === 0 ? t("you") : t("theComputer")) : t(colourOf(state, p));

// ---------- Pieces ----------

const art = (cls: string, svg: string) => {
	const span = h("span", { class: cls, attrs: { "aria-hidden": "true" } });
	span.innerHTML = svg;
	return span;
};

const pawn = (colour: Colour, cls = "pawn") => art(`${cls} pawn--${colour}`, pawnSvg(colour));

const plate = (cls: string) => art(`plate ${cls}`, SLICE);

const tileLabel = (index: number) => {
	const [c, r] = cellOf(index);
	return `${"ABCDEFGHI"[c]}${r + 1}`;
};

const cornerLabel = (c: number, r: number) => `${tileLabel(r * N + c)}/${tileLabel((r + 1) * N + c + 1)}`;

// A length in tiles, as a share of the board.
const pct = (tiles: number) => `${(tiles / N) * 100}%`;

const at = (x: number, y: number) => ({ left: pct(x), top: pct(y), width: pct(1), height: pct(1) });

// A stick on the board. Its middle is on the corner below and right of
// tile (c, r).
const stickEl = (wall: Wall, cls = "") =>
	h("span", {
		class: `stick stick--${wall.o} ${cls}`,
		attrs: { "aria-hidden": "true" },
		style:
			wall.o === "h"
				? { left: pct(wall.c + 0.06), top: pct(wall.r + 1), width: pct(1.88) }
				: { left: pct(wall.c + 1), top: pct(wall.r + 0.06), height: pct(1.88) },
	});

const sameWall = (a: Wall | null, b: Wall | null) => !!a && !!b && a.o === b.o && a.c === b.c && a.r === b.r;

// ---------- The board ----------

type BoardOptions = {
	state: State;
	// Tiles the ant can walk to, and what a tap on one does.
	targets?: number[];
	onStep?: (to: number) => void;
	// The corners between tiles, for laying a stick.
	onCorner?: (c: number, r: number) => void;
	ghost?: { wall: Wall; ok: boolean } | null;
	cornerFocus?: [number, number];
};

// The ants drawn last, with their tiles, and the last stick that dropped in.
let ants: { mode: Mode | null; at: number[]; els: HTMLElement[] } = { mode: null, at: [], els: [] };
let dropped = "";

const wallKey = (w: Wall) => `${w.o}${w.c}-${w.r}`;

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const board = (o: BoardOptions) => {
	const { state } = o;
	const field = h("div", { class: "board__field" });
	field.append(plate("plate--board"));

	const last = state.last;
	// The stick just laid drops in once, not again on every redraw.
	const newest = last?.kind === "wall" ? `${state.walls.length}:${wallKey(last.wall)}` : "";
	state.walls.forEach((wall) =>
		field.append(stickEl(wall, newest && newest !== dropped && sameWall(last?.kind === "wall" ? last.wall : null, wall) ? "is-new" : ""))
	);
	dropped = newest;
	if (o.ghost) field.append(stickEl(o.ghost.wall, `stick--ghost${o.ghost.ok ? "" : " is-wrong"}`));

	// The same ants as last time while they only walk a tile or two, so they
	// glide to their new tiles; new ones for a new round or a new game.
	const reuse =
		ants.mode === state.mode &&
		ants.els.length === state.pawns.length &&
		state.pawns.every((index, p) => {
			const [c, r] = cellOf(index);
			const [oc, or] = cellOf(ants.at[p]);
			return Math.abs(c - oc) + Math.abs(r - or) <= 2;
		});
	const from = reuse ? ants.at : state.pawns;
	const els = reuse ? ants.els : state.pawns.map((_, p) => pawn(colourOf(state, p)));
	els.forEach((el, p) => {
		const colour = colourOf(state, p);
		el.className = `pawn pawn--board pawn--${colour}${p === state.turn && state.phase === "play" ? " is-turn" : ""}`;
		el.setAttribute("role", "img");
		el.setAttribute("aria-label", t("antAt")(t(colour), tileLabel(state.pawns[p])));
		el.removeAttribute("aria-hidden");
		Object.assign(el.style, at(...cellOf(from[p])));
		field.append(el);
	});
	ants = { mode: state.mode, at: [...state.pawns], els };
	if (state.pawns.some((index, p) => index !== from[p])) {
		// Once the board is on the page: read where each ant is drawn, so
		// the move to its new tile is a transition.
		requestAnimationFrame(() =>
			els.forEach((el, p) => {
				el.getBoundingClientRect();
				Object.assign(el.style, at(...cellOf(state.pawns[p])));
			})
		);
	}

	(o.targets ?? []).forEach((index) => {
		const [c, r] = cellOf(index);
		field.append(
			h(
				"button",
				{
					class: `target target--${colourOf(state, state.turn)}`,
					attrs: { type: "button", "aria-label": t("tile")(tileLabel(index)), "data-key": `t${index}` },
					style: at(c, r),
					on: { click: () => o.onStep?.(index) },
				},
				h("span", { class: "target__ring" })
			)
		);
	});

	if (o.onCorner) {
		const [fc, fr] = o.cornerFocus ?? [3, 3];
		const corners = h("div", { class: "corners", attrs: { role: "group", "aria-label": t("stickHint") } });
		for (let r = 0; r < N - 1; r++) {
			for (let c = 0; c < N - 1; c++) {
				corners.append(
					h(
						"button",
						{
							class: "corner",
							attrs: {
								type: "button",
								"aria-label": t("corner")(cornerLabel(c, r)),
								"data-key": `c${c}-${r}`,
								"data-c": String(c),
								"data-r": String(r),
								tabindex: c === fc && r === fr ? "0" : "-1",
							},
							style: at(c + 0.5, r + 0.5),
							on: { click: () => o.onCorner!(c, r) },
						},
						h("span", { class: "corner__dot" })
					)
				);
			}
		}
		// One tab stop; the arrow keys move between corners.
		corners.addEventListener("keydown", (e) => {
			const from = e.target as HTMLElement;
			const step = ARROWS[e.key];
			if (!step || from.dataset.c === undefined) return;
			e.preventDefault();
			const c = Math.min(N - 2, Math.max(0, Number(from.dataset.c) + step[0]));
			const r = Math.min(N - 2, Math.max(0, Number(from.dataset.r) + step[1]));
			const to = corners.querySelector<HTMLElement>(`[data-c="${c}"][data-r="${r}"]`);
			if (!to || to === from) return;
			from.tabIndex = -1;
			to.tabIndex = 0;
			to.focus();
		});
		field.append(corners);
	}

	return h("div", { class: "board", attrs: { role: "group", "aria-label": t("board") } }, field);
};

// ---------- Players ----------

const sticksRow = (state: State, p: number) =>
	h(
		"span",
		{ class: "sticks", attrs: { "aria-label": t("sticks")(state.stock[p]) } },
		...Array.from({ length: STICKS[state.mode] }, (_, i) => h("span", { class: `sticks__one${i < state.stock[p] ? "" : " is-used"}`, attrs: { "aria-hidden": "true" } }))
	);

const panel = (state: State, p: number) => {
	const active = state.phase === "play" && state.turn === p;
	const status = active ? (isComputer(state, p) ? t("thinking") : t("turnOf")({ kind: "you" })) : t("waiting");
	return h(
		"div",
		{ class: `player${active ? " is-active" : ""}` },
		pawn(colourOf(state, p), "pawn pawn--panel"),
		h(
			"span",
			{ class: "player__text" },
			h("span", { class: "player__name" }, nameOf(state, p)),
			h("span", { class: "player__status" }, status),
			h("span", { class: "player__mini" }, t("sticks")(state.stock[p]))
		),
		h("span", { class: "player__sticks" }, sticksRow(state, p), h("span", { class: "player__count" }, t("sticks")(state.stock[p]))),
		h("span", { class: "player__score", attrs: { "aria-label": t("score")(state.scores[p]) } }, String(state.scores[p]))
	);
};

// The players whose corner is at the top of the board sit above it; the
// others below.
const sides = (state: State) => {
	const all = state.pawns.map((_, p) => p);
	const top = all.filter((p) => startOf(state.mode, p) < N);
	return { top, bottom: all.filter((p) => !top.includes(p)) };
};

const panels = (state: State, list: number[]) =>
	h("div", { class: `players${list.length > 1 ? " players--pair" : ""}` }, ...list.map((p) => panel(state, p)));

const head = (state: State) =>
	h(
		"header",
		{ class: "head" },
		h("h1", { class: "head__title" }, "Last Slice"),
		h("span", { class: "head__round" }, t("round")(state.round + 1, players(state.mode)))
	);

// A row of text links under a screen's buttons.
const links = (...items: [string, () => void][]) =>
	h("div", { class: "links" }, ...items.map(([label, click]) => h("button", { class: "link", attrs: { type: "button" }, on: { click } }, label)));

// ---------- Setup ----------

export const setupScreen: Screen = (state, act) => {
	let mode: Mode = state.mode;
	const option = (value: Mode, title: string, hint: string, icons: HTMLElement) =>
		h(
			"label",
			{ class: "mode" },
			h("input", { attrs: { type: "radio", name: "mode", value, checked: value === mode }, on: { change: () => (mode = value) } }),
			h("span", { class: "mode__icons", attrs: { "aria-hidden": "true" } }, icons),
			h("span", { class: "mode__text" }, h("span", { class: "mode__title" }, title), h("span", { class: "mode__hint" }, hint))
		);
	const icons = (...items: HTMLElement[]) => h("span", { class: "mode__set" }, ...items);

	const form = h(
		"form",
		{
			class: "setup",
			on: {
				submit: (e) => {
					e.preventDefault();
					unlockSound();
					act(start(mode));
				},
			},
		},
		h(
			"fieldset",
			{ class: "modes" },
			h("legend", { class: "visually-hidden" }, t("modes")),
			option("two", t("two"), t("twoHint"), icons(pawn("red", "pawn pawn--icon"), pawn("black", "pawn pawn--icon"))),
			option("computer", t("computer"), t("computerHint"), icons(pawn("red", "pawn pawn--icon"), art("pc", COMPUTER))),
			option(
				"four",
				t("four"),
				t("fourHint"),
				h("span", { class: "mode__four" }, ...(["red", "black", "blue", "purple"] as Colour[]).map((c) => pawn(c, "pawn pawn--tiny")))
			)
		),
		h("p", { class: "rules" }, t("rules")),
		h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("play"))
	);

	return h(
		"div",
		{ class: "screen screen--setup" },
		langSwitch(),
		h("div", { class: "hero", attrs: { "aria-hidden": "true" } }, plate("plate--hero"), pawn("red", "pawn pawn--hero pawn--left"), pawn("black", "pawn pawn--hero pawn--right")),
		h("h1", { class: "wordmark" }, "Last Slice"),
		h("p", { class: "lead" }, t("tagline")),
		form
	);
};

// ---------- Playing ----------

// What a stick would do to everyone's way, or why it can't go there.
const stickNote = (state: State, wall: Wall) => {
	const problem = wallProblem(state, wall);
	if (problem === "taken" || problem === "outside") return { ok: false, text: t("taken") };
	if (problem === "crosses") return { ok: false, text: t("crosses") };
	if (problem === "blocks") return { ok: false, text: t("blocks") };
	if (problem === "empty") return { ok: false, text: t("noSticks") };
	const before = distances(state.walls);
	const after = distances([...state.walls, wall]);
	const change = (p: number) => after[state.pawns[p]] - before[state.pawns[p]];
	const others = state.pawns.map((_, p) => p).filter((p) => p !== state.turn);
	const most = others.reduce((a, b) => (change(b) > change(a) ? b : a));
	const notes = [most, state.turn]
		.filter((p) => change(p) > 0)
		.map((p) => t("pathOf")(p === state.turn && state.mode !== "computer" ? { kind: "you" } : whoOf(state, p), before[state.pawns[p]], after[state.pawns[p]]));
	return { ok: true, text: notes.length ? notes.join(" · ") : t("nothingChanges") };
};

const lastNote = (state: State) => {
	const last = state.last;
	if (!last || last.by === state.turn) return "";
	if (last.kind === "wall") return t("laidStick")(whoOf(state, last.by));
	if (last.kind === "pass") return t("passed")(whoOf(state, last.by));
	return "";
};

// Where the keyboard was among the corners, kept between turns.
let cornerFocus: [number, number] = [3, 3];

export const playScreen: Screen = (state, act, leave) => {
	const me = state.turn;
	const computerTurn = isComputer(state, me);
	const legal = computerTurn ? [] : steps(state);
	const stuck = !computerTurn && legal.length === 0;
	let tool: "walk" | "stick" = "walk";
	let ghost: Wall | null = null;
	let note = "";

	const go = (action: Action) => {
		unlockSound();
		const next = play(state, action);
		if (next === state) return;
		if (action.kind === "wall") knock();
		else if (action.kind === "step") (action.to === CENTRE ? slice : tap)();
		act(next);
	};

	// The computer moves after a moment, so you can follow it.
	if (computerTurn) {
		const timer = setTimeout(() => go(computerMove(state)), 800);
		leave(() => clearTimeout(timer));
	}

	const root = h("div", { class: "screen screen--play" });
	const { top, bottom } = sides(state);

	const button = (label: string, cls: string, click: () => void, attrs: Record<string, string | boolean> = {}) =>
		h("button", { class: `btn ${cls}`, attrs: { type: "button", ...attrs }, on: { click } }, label);

	const tools = () => {
		if (computerTurn) return h("div", { class: "tools" });
		if (tool === "stick" && ghost) {
			const ok = wallProblem(state, ghost) === "none";
			const g = ghost;
			return h(
				"div",
				{ class: "tools" },
				button(t("cancel"), "btn--plain", () => {
					ghost = null;
					draw();
				}),
				button(t("rotate"), "btn--plain", () => {
					ghost = { ...g, o: g.o === "h" ? "v" : "h" };
					draw("rotate");
				}, { "data-key": "rotate" }),
				button(t("place"), "btn--main", () => go({ kind: "wall", wall: g }), { disabled: !ok, "data-key": "place" })
			);
		}
		const first = stuck
			? button(t("pass"), "btn--plain", () => go({ kind: "pass" }), { "data-key": "pass" })
			: button(t("walk"), tool === "walk" ? "btn--main" : "btn--plain", () => {
					tool = "walk";
					draw("walk");
				}, { "aria-pressed": String(tool === "walk"), "data-key": "walk" });
		return h(
			"div",
			{ class: "tools" },
			first,
			button(t("stick"), tool === "stick" ? "btn--main" : "btn--plain", () => {
				tool = "stick";
				draw("stick");
			}, { "aria-pressed": String(tool === "stick"), disabled: state.stock[me] <= 0, "data-key": "stick" })
		);
	};

	const status = () => {
		if (computerTurn) return [lastNote(state), t("thinking")].filter(Boolean).join(" ");
		if (tool === "stick") return ghost ? note : t("stickHint");
		const hint = stuck ? (state.stock[me] > 0 ? t("boxedIn") : `${t("boxedIn")} ${t("noSticks")}`) : t("walkHint");
		return [lastNote(state), hint].filter(Boolean).join(" ");
	};

	const draw = (focusKey?: string) => {
		const ghostInfo = ghost ? stickNote(state, ghost) : null;
		note = ghostInfo?.text ?? "";
		root.replaceChildren(
			head(state),
			panels(state, top),
			board({
				state,
				targets: tool === "walk" ? legal : [],
				onStep: (to) => go({ kind: "step", to }),
				onCorner:
					tool === "stick" && !computerTurn
						? (c, r) => {
								cornerFocus = [c, r];
								// A second tap on the same corner turns the stick.
								const same = ghost && ghost.c === c && ghost.r === r;
								ghost = same ? { ...ghost!, o: ghost!.o === "h" ? "v" : "h" } : { o: ghost?.o ?? "h", c, r };
								draw(`c${c}-${r}`);
							}
						: undefined,
				ghost: ghost && ghostInfo ? { wall: ghost, ok: ghostInfo.ok } : null,
				cornerFocus,
			}),
			panels(state, bottom),
			h("p", { class: `status${ghostInfo && !ghostInfo.ok ? " is-wrong" : ""}`, attrs: { "aria-live": "polite" } }, status()),
			tools(),
			links([t("quit"), () => act(toSetup(state))])
		);
		if (focusKey) root.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus({ preventScroll: true });
	};

	// R turns the stick being laid, from anywhere on the page.
	const onKey = (e: KeyboardEvent) => {
		if (e.key.toLowerCase() !== "r" || !ghost || e.target instanceof HTMLInputElement) return;
		ghost = { ...ghost, o: ghost.o === "h" ? "v" : "h" };
		const focused = (document.activeElement as HTMLElement | null)?.dataset.key;
		draw(focused);
	};
	document.addEventListener("keydown", onKey);
	leave(() => document.removeEventListener("keydown", onKey));

	draw();
	return root;
};

// ---------- Between rounds, and the end ----------

const scoreRow = (state: State) =>
	h(
		"ul",
		{ class: "scores" },
		...state.scores.map((s, p) =>
			h("li", { class: "scores__one", attrs: { "aria-label": `${nameOf(state, p)}: ${t("score")(s)}` } }, pawn(colourOf(state, p), "pawn pawn--score"), h("span", { attrs: { "aria-hidden": "true" } }, String(s)))
		)
	);

const celebration = (state: State, p: number) =>
	h("div", { class: "win-art", attrs: { "aria-hidden": "true" } }, plate("plate--win"), pawn(colourOf(state, p), "pawn pawn--win"));

export const roundScreen: Screen = (state, act) => {
	const winner = state.last?.by ?? 0;
	const dist = distances(state.walls);
	const others = state.pawns.map((_, p) => p).filter((p) => p !== winner);
	const closest = others.reduce((a, b) => (dist[state.pawns[b]] < dist[state.pawns[a]] ? b : a));
	const next = (state.round + 1) % players(state.mode);
	return h(
		"div",
		{ class: "screen screen--end" },
		langSwitch(),
		head(state),
		celebration(state, winner),
		h("h2", { class: "big" }, t("sliceTo")(whoOf(state, winner))),
		scoreRow(state),
		h("p", { class: "lead" }, t("stepsAway")(whoOf(state, closest), dist[state.pawns[closest]])),
		h("p", { class: "lead" }, t("nextStarts")(whoOf(state, next))),
		h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(nextRound(state)) } }, t("nextRound")),
		links([t("quit"), () => act(toSetup(state))])
	);
};

export const endScreen: Screen = (state, act) => {
	const { winners, byTurns } = matchWinners(state);
	const draw = winners.length > 1;
	const title = draw ? t("draw") : t("matchTo")(whoOf(state, winners[0]));
	const note = draw ? t("drawNote") : byTurns ? t("byTurns")(turnsInWins(state, winners[0])) : "";
	return h(
		"div",
		{ class: "screen screen--end" },
		langSwitch(),
		h("header", { class: "head" }, h("h1", { class: "head__title" }, "Last Slice")),
		celebration(state, draw ? (state.last?.by ?? 0) : winners[0]),
		h("h2", { class: "big" }, title),
		scoreRow(state),
		note && h("p", { class: "lead" }, note),
		h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(rematch(state)) } }, t("rematch")),
		links([t("changePlayers"), () => act(toSetup(state))])
	);
};
