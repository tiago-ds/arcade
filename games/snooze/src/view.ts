// The screens. Each turns the state into elements and hands the next state
// to `act`; a timer that outlives a screen (the computer thinking)
// registers its clean-up with `leave`.

import { h } from "../../../shared/dom";
import { langSwitch } from "../../../shared/i18n";
import { computerShot } from "./computer";
import { type Face, creatureMarkup, creatureSvg } from "./creature";
import {
    type Mode,
    type Result,
    type Square,
    type State,
    around,
    beginHiding,
    cellOf,
    cellsOf,
    doneHiding,
    fire,
    foundPieces,
    movePiece,
    owners,
    playAgain,
    randomPieces,
    reposePiece,
    squares,
    start,
    stats,
    toSetup,
} from "./game";
import { type Cell, type Kind, type Size, COLOURS, FLEETS, FLIPS, posed } from "./pieces";
import { fanfare, plop, pop, unlockSound, wake } from "./sound";
import { t } from "./strings";

export type Act = (next: State) => void;
export type Leave = (cleanup: () => void) => void;
export type Screen = (state: State, act: Act, leave: Leave) => HTMLElement;

const other = (p: 0 | 1): 0 | 1 => (p === 0 ? 1 : 0);

const MOON =
    '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M15 3a8.5 8.5 0 1 0 4 12.5A7 7 0 0 1 15 3z" fill="#ffd166"/></svg>';

const moon = (cls = "moon") => {
    const span = h("span", { class: cls });
    span.innerHTML = MOON;
    return span;
};

const nameOf = (state: State, p: 0 | 1) => {
    const typed = state.setup.names[p];
    if (state.setup.mode === "computer") return p === 0 ? typed || t("you") : t("computer");
    return typed || t("player")(p + 1);
};

// "Rui's creatures", "Your creatures", "The computer's creatures".
const creaturesOf = (state: State, p: 0 | 1) => {
    if (state.setup.mode === "computer") return p === 0 ? t("yourCreatures") : t("computersCreatures");
    return t("theirShots")(nameOf(state, p));
};

const COLUMNS = "ABCDEFGHIJ";
const cellLabel = (size: Size, index: number) => {
    const [c, r] = cellOf(size, index);
    return `${COLUMNS[c]}${r + 1}`;
};

// The sound for a shot's result, and the end.
const sound = (result: Result | undefined, ended: boolean) => {
    if (result === "miss") plop();
    else if (result === "hit") pop();
    else if (result === "found") wake();
    if (ended) setTimeout(fanfare, 450);
};

// ---------- The grid ----------

type Drawn = { cells: Cell[]; kind: Kind; face: Face; selected?: boolean; waking?: boolean };

type GridOptions = {
    size: Size;
    squares: Square[];
    label: string;
    creatures?: Drawn[];
    // A tappable grid; without it the grid is a picture.
    tap?: (index: number) => void;
    enabled?: (index: number) => boolean;
    last?: number | null;
    small?: boolean;
    className?: string;
};

const UNIT = 100;

const grid = (o: GridOptions) => {
    const box = h("div", {
        class: `grid${o.small ? " grid--small" : ""}${o.className ? ` ${o.className}` : ""}`,
        attrs: o.tap ? { role: "group", "aria-label": o.label } : { role: "img", "aria-label": o.label },
    });
    box.style.setProperty("--n", String(o.size));

    o.squares.forEach((sq, i) => {
        const cls = `sq sq--${sq}${i === o.last ? " sq--last" : ""}`;
        const mark = sq === "hit" ? h("span", { class: "sq__z", attrs: { "aria-hidden": "true" } }, "z") : null;
        if (!o.tap) {
            box.append(h("span", { class: cls }, mark));
            return;
        }
        box.append(
            h(
                "button",
                {
                    class: cls,
                    attrs: {
                        type: "button",
                        "data-index": String(i),
                        "aria-label": t("square")(cellLabel(o.size, i), t("squareState")(sq)),
                        disabled: !(o.enabled?.(i) ?? true),
                    },
                    on: { click: () => o.tap!(i) },
                },
                mark
            )
        );
    });

    const layer = h("span", { class: "grid__layer", attrs: { "aria-hidden": "true" } });
    const side = o.size * UNIT;
    layer.innerHTML = `<svg viewBox="0 0 ${side} ${side}">${(o.creatures ?? [])
        .map(
            (c) =>
                `<g class="${c.selected ? "is-selected" : ""} ${c.waking ? "is-waking" : ""}">${creatureMarkup(c.cells, UNIT, COLOURS[c.kind], c.face)}</g>`
        )
        .join("")}</svg>`;
    box.append(layer);
    return box;
};

// The creatures still asleep on a side, and those found, small.
const fleetRow = (state: State, side: 0 | 1) => {
    const found = foundPieces(state.setup.size, state.sides[side]);
    const pieces = state.sides[side].pieces;
    const row = h("div", { class: "fleet" });
    pieces.forEach((piece, i) => {
        const cells = posed(piece.kind, { turn: 0, flip: false });
        const span = h("span", { class: "fleet__item" });
        span.innerHTML = creatureSvg(
            cells,
            13,
            found[i] ? COLOURS[piece.kind] : "#2c3868",
            found[i] ? "awake" : "asleep",
            t("creature")(cells.length, found[i]),
            "#6a77b3"
        );
        row.append(span);
    });
    row.append(h("span", { class: "fleet__count" }, t("awakeCount")(found.filter(Boolean).length, found.length)));
    return row;
};

// ---------- Setup ----------

export const setupScreen: Screen = (state, act) => {
    let mode: Mode = state.setup.mode;
    let size: Size = state.setup.size;
    const names = [...state.setup.names];
    const form = h("form", { class: "setup", attrs: { novalidate: true } });

    const choice = <V extends string | number>(
        name: string,
        legend: string,
        options: { value: V; label: string; hint?: string }[],
        current: V,
        set: (value: V) => void
    ) =>
        h(
            "fieldset",
            { class: "choice" },
            h("legend", { class: "choice__label" }, legend),
            h(
                "div",
                { class: "segmented" },
                ...options.map((option) =>
                    h(
                        "label",
                        { class: "segmented__item" },
                        h("input", {
                            attrs: { type: "radio", name, value: String(option.value), checked: option.value === current },
                            on: { change: () => { set(option.value); draw(name); } },
                        }),
                        h("span", {}, option.label, option.hint ? h("small", {}, option.hint) : null)
                    )
                )
            )
        );

    const draw = (focus?: string) => {
        const people: (0 | 1)[] = mode === "two" ? [0, 1] : [0];
        form.replaceChildren(
            choice("mode", t("mode"), [
                { value: "two" as Mode, label: t("twoPlayers") },
                { value: "computer" as Mode, label: t("computerMode") },
            ], mode, (v) => (mode = v)),
            h(
                "div",
                { class: "names" },
                ...people.map((i) => {
                    const label = mode === "two" ? t("player")(i + 1) : t("yourName");
                    return h("input", {
                        class: "field",
                        attrs: { type: "text", value: names[i], maxlength: "16", autocomplete: "off", placeholder: label, "aria-label": label },
                        on: { input: (e) => (names[i] = (e.target as HTMLInputElement).value) },
                    });
                })
            ),
            choice("size", t("gridSize"), [
                { value: 8 as Size, label: "8 × 8", hint: t("creatures")(FLEETS[8].length) },
                { value: 10 as Size, label: "10 × 10", hint: t("creatures")(FLEETS[10].length) },
            ], size, (v) => (size = v)),
            h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("start"))
        );
        if (focus) (form.querySelector(`input[name="${focus}"]:checked`) as HTMLElement | null)?.focus();
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        unlockSound();
        act(start(state, { mode, size, names: [names[0].trim(), names[1].trim()] }));
    });

    draw();

    const sleepers = h("div", { class: "sleepers", attrs: { "aria-hidden": "true" } });
    sleepers.innerHTML = FLEETS[10]
        .map((kind) => creatureSvg(posed(kind, { turn: 0, flip: false }), 22, COLOURS[kind], "asleep", ""))
        .join("");

    return h(
        "div",
        { class: "screen" },
        langSwitch(),
        h("div", { class: "title" }, moon("moon moon--big"), h("h1", { class: "wordmark" }, "Snooze")),
        h("p", { class: "lead" }, t("tagline")),
        sleepers,
        form
    );
};

// ---------- Hiding ----------

export const lookAwayScreen: Screen = (state, act) => {
    const hider = nameOf(state, state.hider);
    const watcher = nameOf(state, other(state.hider));
    return h(
        "div",
        { class: "screen screen--center" },
        moon("moon moon--big"),
        h("h1", { class: "heading heading--huge" }, t("lookAway")(watcher)),
        h("p", { class: "lead" }, t("isHiding")(hider)),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(beginHiding(state)) } }, t("itsMe")(hider))
    );
};

export const hideScreen: Screen = (state, act) => {
    const size = state.setup.size;
    let pieces = state.sides[state.hider].pieces;
    let selected: number | null = null;
    // Which square of the picked creature is held, from its top-left corner,
    // so the part you grab stays under your finger.
    let grab: Cell = [0, 0];
    let message = t("hideHint");

    // The squares the picked creature can't use: the others, and around them.
    const noGo = () => {
        const out = new Set<number>();
        if (selected === null) return out;
        owners(size, pieces).forEach((owner, at) => {
            if (owner < 0 || owner === selected) return;
            out.add(at);
            around(size, at).forEach((n) => out.add(n));
        });
        return out;
    };

    // Keeps a creature inside the grid, so only touching can stop it.
    const clamp = (i: number, [c, r]: Cell): Cell => {
        const cells = posed(pieces[i].kind, pieces[i].pose);
        const w = Math.max(...cells.map(([x]) => x)) + 1;
        const h = Math.max(...cells.map(([, y]) => y)) + 1;
        return [Math.min(Math.max(c, 0), size - w), Math.min(Math.max(r, 0), size - h)];
    };
    const targetFor = (i: number, cell: number): Cell => {
        const [c, r] = cellOf(size, cell);
        return clamp(i, [c - grab[0], r - grab[1]]);
    };
    const pick = (i: number, cell: number) => {
        const [c, r] = cellOf(size, cell);
        selected = i;
        grab = [c - pieces[i].at[0], r - pieces[i].at[1]];
        message = t("picked");
    };
    const moveTo = (i: number, at: Cell) => {
        const moved = movePiece(size, pieces, i, at);
        if (moved) pieces = moved;
        message = moved ? t("picked") : t("tooClose");
    };

    const board = grid({
        size,
        squares: new Array<Square>(size * size).fill("unknown"),
        label: t("hideTitle"),
        className: "grid--hide",
        // Keyboard only; touch and mouse go through the pointer handlers.
        tap: (cell) => {
            const owner = owners(size, pieces)[cell];
            if (owner >= 0) {
                if (owner === selected) {
                    selected = null;
                    message = t("hideHint");
                } else pick(owner, cell);
            } else if (selected !== null) moveTo(selected, targetFor(selected, cell));
            paint();
        },
    });
    const buttons = [...board.querySelectorAll<HTMLButtonElement>(".sq")];
    buttons.forEach((b) => b.addEventListener("click", (e) => e.detail !== 0 && e.stopImmediatePropagation(), { capture: true }));
    const layer = board.querySelector(".grid__layer") as HTMLElement;
    const ghost = h("span", { class: "grid__layer grid__ghost", attrs: { "aria-hidden": "true" } });
    board.append(ghost);

    const status = h("p", { class: "status", attrs: { "aria-live": "polite" } });
    const tools = h("div", { class: "tools" });

    // Draws the creatures, the shaded squares, the message and the tools.
    const paint = (lifted: number | null = null) => {
        const blocked = noGo();
        buttons.forEach((b, i) => b.classList.toggle("sq--nogo", blocked.has(i)));
        const side = size * UNIT;
        layer.innerHTML = `<svg viewBox="0 0 ${side} ${side}">${pieces
            .map(
                (p, i) =>
                    `<g class="${i === selected ? "is-selected" : ""} ${i === lifted ? "is-lifted" : ""}">${creatureMarkup(cellsOf(p), UNIT, COLOURS[p.kind], "asleep")}</g>`
            )
            .join("")}</svg>`;
        status.textContent = message;
        const sel = selected;
        const flip =
            sel !== null && FLIPS[pieces[sel].kind]
                ? [h("button", { class: "btn btn--tool", attrs: { type: "button" }, on: { click: () => repose(true) } }, t("flip"))]
                : [];
        tools.replaceChildren(
            h("button", { class: "btn btn--tool", attrs: { type: "button", disabled: sel === null }, on: { click: () => repose(false) } }, t("turn")),
            ...flip,
            h(
                "button",
                {
                    class: "btn btn--tool",
                    attrs: { type: "button" },
                    on: { click: () => { pieces = randomPieces(size); selected = null; message = t("hideHint"); paint(); } },
                },
                t("shuffle")
            )
        );
    };

    const showGhost = (i: number | null, at: Cell | null) => {
        if (i === null || at === null) {
            ghost.innerHTML = "";
            return;
        }
        const ok = movePiece(size, pieces, i, at) !== null;
        const side = size * UNIT;
        ghost.innerHTML = `<svg viewBox="0 0 ${side} ${side}"><g class="ghost ${ok ? "" : "ghost--no"}">${creatureMarkup(
            cellsOf({ ...pieces[i], at }),
            UNIT,
            ok ? COLOURS[pieces[i].kind] : "#6a77b3",
            "asleep"
        )}</g></svg>`;
        status.textContent = ok ? t("letGo") : t("tooClose");
    };

    const repose = (flip: boolean) => {
        if (selected === null) return;
        const pose = pieces[selected].pose;
        const next = reposePiece(size, pieces, selected, flip ? { ...pose, flip: !pose.flip } : { ...pose, turn: pose.turn + 1 });
        if (next) {
            pieces = next;
            grab = [0, 0];
        }
        message = next ? t("picked") : t("noRoom");
        paint();
    };

    // ---- Touch and mouse: drag a creature, or tap to pick and tap to place.

    const cellAt = (e: PointerEvent) => {
        const box = board.getBoundingClientRect();
        const c = Math.min(size - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * size)));
        const r = Math.min(size - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * size)));
        return r * size + c;
    };

    let press: { piece: number; from: number; moved: boolean; wasPicked: boolean } | null = null;

    board.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        const cell = cellAt(e);
        const owner = owners(size, pieces)[cell];
        press = { piece: owner, from: cell, moved: false, wasPicked: owner >= 0 && owner === selected };
        if (owner >= 0) {
            e.preventDefault();
            board.setPointerCapture(e.pointerId);
            pick(owner, cell);
            paint(owner);
        }
    });

    board.addEventListener("pointermove", (e) => {
        if (!press || press.piece < 0) return;
        const cell = cellAt(e);
        if (cell !== press.from) press.moved = true;
        if (press.moved) showGhost(press.piece, targetFor(press.piece, cell));
    });

    board.addEventListener("pointerup", (e) => {
        if (!press) return;
        const { piece, from, moved, wasPicked } = press;
        press = null;
        showGhost(null, null);
        if (piece >= 0 && moved) moveTo(piece, targetFor(piece, cellAt(e)));
        else if (piece >= 0 && wasPicked) {
            selected = null;
            message = t("hideHint");
        } else if (piece < 0 && selected !== null) moveTo(selected, targetFor(selected, from));
        paint();
    });

    board.addEventListener("pointercancel", () => {
        press = null;
        showGhost(null, null);
        paint();
    });

    // Arrow keys move the picked creature one square.
    board.addEventListener("keydown", (e) => {
        const step: Record<string, Cell> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (selected === null || !step[e.key]) return;
        e.preventDefault();
        const [c, r] = pieces[selected].at;
        moveTo(selected, [c + step[e.key][0], r + step[e.key][1]]);
        paint();
    });

    paint();

    return h(
        "div",
        { class: "screen" },
        h("p", { class: "kicker" }, nameOf(state, state.hider)),
        h("h1", { class: "heading" }, t("hideTitle")),
        h(
            "div",
            { class: "hide" },
            board,
            status,
            tools,
            h("button", { class: "btn btn--main btn--wide", attrs: { type: "button" }, on: { click: () => act(doneHiding(state, pieces)) } }, t("doneHiding"))
        )
    );
};

// ---------- Playing ----------

export const playScreen: Screen = (state, act, leave) => {
    const size = state.setup.size;
    const vsComputer = state.setup.mode === "computer";
    const shooter = state.turn;
    // The big grid is the one being searched; against the computer it is
    // always the computer's, and yours sits small below it.
    const bigSide: 0 | 1 = vsComputer ? 1 : other(shooter);
    const smallSide = other(bigSide);
    const yours = !vsComputer || shooter === 0;
    const last = state.last;

    const drawn = (side: 0 | 1, showAll: boolean): Drawn[] => {
        const found = foundPieces(size, state.sides[side]);
        return state.sides[side].pieces.flatMap((piece, i) => {
            if (!found[i] && !showAll) return [];
            const cells = cellsOf(piece);
            const waking = found[i] && last?.result === "found" && last.side === side && cells.some(([c, r]) => r * size + c === last.cell);
            return [{ cells, kind: piece.kind, face: (found[i] ? "awake" : "asleep") as Face, waking }];
        });
    };

    const bigSquares = squares(size, state.sides[bigSide]);
    const fireAt = (i: number) => {
        unlockSound();
        const next = fire(state, i);
        if (next === state) return;
        sound(next.last?.result, next.phase === "end");
        act(next);
    };

    // The status line: what just happened.
    let status = "";
    if (vsComputer && shooter === 1) {
        status = last?.side === 0 && last.result === "hit" ? t("computerHit") : last?.side === 0 && last.result === "found" ? t("computerFound") : t("computerLooking");
    } else if (last && last.side === bigSide && last.result !== "miss") {
        status = last.result === "found" ? t("found") : t("hit");
    } else if (last && last.result === "miss" && !vsComputer) {
        status = t("miss")(nameOf(state, shooter));
    }

    // The computer takes its turn after a moment, so you can follow it.
    if (vsComputer && shooter === 1) {
        const timer = setTimeout(() => {
            const next = fire(state, computerShot(size, state.sides[0]));
            sound(next.last?.result, next.phase === "end");
            act(next);
        }, 850);
        leave(() => clearTimeout(timer));
    }

    const title = vsComputer ? (shooter === 0 ? t("yourTurn") : t("computersTurn")) : t("whoseTurn")(nameOf(state, shooter));
    const sub = vsComputer ? t("findComputers") : t("findCreatures")(nameOf(state, bigSide));
    const switched = !vsComputer && last?.result === "miss";
    const smallShots = state.sides[smallSide].shots.length;

    return h(
        "div",
        { class: "screen screen--play" },
        h("div", { class: "play__head" }, moon(), h("span", { class: "play__name" }, "Snooze"), h("span", { class: "play__size" }, `${size} × ${size}`)),
        h("div", { class: "play__turn" }, h("h1", { class: "heading" }, title), h("p", { class: "lead" }, sub)),
        fleetRow(state, bigSide),
        h(
            "div",
            { class: "play__area" },
        h(
            "div",
            { class: "play__board" },
            status && h("p", { class: `toast${last?.result === "miss" ? " toast--quiet" : ""}`, attrs: { role: "status" } }, status),
            grid({
                size,
                squares: bigSquares,
                label: sub,
                creatures: drawn(bigSide, false),
                tap: fireAt,
                enabled: (i) => yours && bigSquares[i] === "unknown",
                last: last?.side === bigSide ? last.cell : null,
                className: switched ? "grid--enter" : "",
            })
        ),
        h(
            "div",
            { class: `play__mine${vsComputer && shooter === 1 ? " is-active" : ""}` },
            grid({
                size,
                squares: squares(size, state.sides[smallSide]),
                label: creaturesOf(state, smallSide),
                creatures: drawn(smallSide, vsComputer),
                last: last?.side === smallSide ? last.cell : null,
                small: true,
            }),
            h(
                "div",
                { class: "play__mine-text" },
                h("span", { class: "play__mine-title" }, creaturesOf(state, smallSide)),
                h("span", { class: "hint" }, t("shotsOnYou")(smallShots))
            )
        )
        )
    );
};

// ---------- The end ----------

export const endScreen: Screen = (state, act) => {
    const size = state.setup.size;
    const vsComputer = state.setup.mode === "computer";
    const winner = state.winner ?? 0;
    const title = vsComputer ? (winner === 0 ? t("youWin") : t("computerWins")) : t("wins")(nameOf(state, winner));

    const reveal = (side: 0 | 1) => {
        const found = foundPieces(size, state.sides[side]);
        return h(
            "figure",
            { class: "reveal" },
            grid({
                size,
                squares: squares(size, state.sides[side]),
                label: creaturesOf(state, side),
                creatures: state.sides[side].pieces.map((p, i) => ({ cells: cellsOf(p), kind: p.kind, face: found[i] ? "awake" : "asleep" })),
                small: true,
            }),
            h("figcaption", {}, creaturesOf(state, side))
        );
    };

    const line = (p: 0 | 1) => {
        const { shots, hits } = stats(state, p);
        return h("li", {}, t("stats")(nameOf(state, p), shots, shots ? Math.round((hits / shots) * 100) : 0));
    };

    return h(
        "div",
        { class: "screen" },
        langSwitch(),
        h("div", { class: "end__head" }, moon("moon moon--big"), h("h1", { class: "heading heading--huge" }, title)),
        h("ul", { class: "stats" }, line(winner), line(other(winner))),
        h("div", { class: "reveals" }, reveal(0), reveal(1)),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(playAgain(state)) } }, t("playAgain")),
        h("div", { class: "links" }, h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(toSetup(state)) } }, t("changeSetup")))
    );
};
